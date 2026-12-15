// AudioManager — áudio 100% sintetizado (WebAudio), espacial 3D com HRTF, barramentos e reverberação.
// Cada arma tem perfil próprio (config.sound). Passos variam por material.

export class AudioManager {
  constructor() { this.ctx = null; this.enabled = false; this.listenerPos = { x: 0, y: 0, z: 0 }; }

  init(settings) {
    if (this.ctx) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ctx = this.ctx = new AC();
    this.master = ctx.createGain();
    this.comp = ctx.createDynamicsCompressor(); this.comp.threshold.value = -14; this.comp.ratio.value = 4;
    this.master.connect(this.comp).connect(ctx.destination);
    this.bus = {};
    for (const b of ['weapons', 'ambient', 'ui', 'world']) { this.bus[b] = ctx.createGain(); this.bus[b].connect(this.master); }
    // reverberação (resposta ao impulso gerada)
    this.reverb = ctx.createConvolver(); this.reverb.buffer = this.makeImpulse(1.6, 2.6);
    this.reverbGain = ctx.createGain(); this.reverbGain.gain.value = 0.22;
    this.reverb.connect(this.reverbGain).connect(this.master);
    this.noiseBuf = this.makeNoise(2);
    this.enabled = true;
    this.applyVolumes(settings);
    this.startAmbient();
  }

  resume() { if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume(); }

  applyVolumes(s) {
    if (!this.ctx) return;
    this.master.gain.value = s.volMaster;
    this.bus.weapons.gain.value = s.volWeapons; this.bus.world.gain.value = s.volWeapons * 0.9;
    this.bus.ambient.gain.value = s.volAmbient; this.bus.ui.gain.value = s.volUi;
  }

  makeNoise(sec) {
    const b = this.ctx.createBuffer(1, this.ctx.sampleRate * sec, this.ctx.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return b;
  }
  makeImpulse(sec, decay) {
    const len = this.ctx.sampleRate * sec, b = this.ctx.createBuffer(2, len, this.ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay); }
    return b;
  }

  setListener(pos, forward, up) {
    if (!this.ctx) return;
    const l = this.ctx.listener, t = this.ctx.currentTime;
    this.listenerPos = pos;
    if (l.positionX) {
      l.positionX.setValueAtTime(pos.x, t); l.positionY.setValueAtTime(pos.y, t); l.positionZ.setValueAtTime(pos.z, t);
      l.forwardX.setValueAtTime(forward.x, t); l.forwardY.setValueAtTime(forward.y, t); l.forwardZ.setValueAtTime(forward.z, t);
      l.upX.setValueAtTime(up.x, t); l.upY.setValueAtTime(up.y, t); l.upZ.setValueAtTime(up.z, t);
    } else { l.setPosition(pos.x, pos.y, pos.z); l.setOrientation(forward.x, forward.y, forward.z, up.x, up.y, up.z); }
  }

  // nó de saída: espacial (panner) ou direto. occluded => abafa com lowpass
  out(bus, pos, { refDistance = 3, rolloff = 1.2, occluded = false, reverb = 0.25 } = {}) {
    const ctx = this.ctx, g = ctx.createGain();
    let node = g;
    if (pos) {
      const p = ctx.createPanner(); p.panningModel = 'HRTF'; p.distanceModel = 'inverse';
      p.refDistance = refDistance; p.rolloffFactor = rolloff; p.maxDistance = 300;
      if (p.positionX) { p.positionX.value = pos.x; p.positionY.value = pos.y; p.positionZ.value = pos.z; } else p.setPosition(pos.x, pos.y, pos.z);
      g.connect(p); node = p;
    }
    if (occluded) { const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 700; node.connect(lp); node = lp; }
    node.connect(this.bus[bus]);
    if (reverb > 0) { const rs = ctx.createGain(); rs.gain.value = reverb; node.connect(rs); rs.connect(this.reverb); }
    return g;
  }

  noiseBurst(dest, t, dur, { type = 'bandpass', freq = 1000, q = 1, gain = 1, attack = 0.002, freqEnd } = {}) {
    const ctx = this.ctx, src = ctx.createBufferSource(); src.buffer = this.noiseBuf;
    src.playbackRate.value = 0.8 + Math.random() * 0.4;
    const f = ctx.createBiquadFilter(); f.type = type; f.frequency.setValueAtTime(freq, t); f.Q.value = q;
    if (freqEnd) f.frequency.exponentialRampToValueAtTime(freqEnd, t + dur);
    const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(g).connect(dest); src.start(t, Math.random() * 1.5); src.stop(t + dur + 0.05);
  }

  tone(dest, t, dur, { type = 'sine', freq = 100, freqEnd, gain = 1, attack = 0.003 } = {}) {
    const ctx = this.ctx, o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(freq, t);
    if (freqEnd) o.frequency.exponentialRampToValueAtTime(freqEnd, t + dur);
    const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(dest); o.start(t); o.stop(t + dur + 0.05);
  }

  dist(pos) { const l = this.listenerPos; return Math.hypot(pos.x - l.x, pos.y - l.y, pos.z - l.z); }

  // Disparo: camadas crack (alta), corpo (média), grave (sub) e cauda. Distância muda o timbre.
  gunshot(weapon, pos, { local = false, occluded = false } = {}) {
    if (!this.enabled) return;
    const s = weapon.sound; if (!s) return this.knifeSwing(pos, local);
    const t = this.ctx.currentTime, d = local ? 0 : this.dist(pos), far = Math.min(1, d / 60);
    const out = this.out('weapons', local ? null : pos, { refDistance: 6, rolloff: 0.9, occluded, reverb: 0.35 + far * 0.4 });
    out.gain.value = local ? 0.75 : 1.4;
    const v = 0.9 + Math.random() * 0.2;
    if (far < 0.85) this.noiseBurst(out, t, 0.06 * s.crack, { type: 'highpass', freq: 2400 * v, q: 0.7, gain: 0.9 * (1 - far) });
    this.noiseBurst(out, t, 0.16 * s.body, { type: 'bandpass', freq: s.base * v * (1 - far * 0.5), q: 0.8, gain: 1.0, freqEnd: s.base * 0.4 });
    this.tone(out, t, 0.18 * s.body, { type: 'sine', freq: s.low * 1.6, freqEnd: s.low * 0.6, gain: 0.9 });
    this.noiseBurst(out, t + 0.02, 0.5 * s.tail + far * 0.6, { type: 'lowpass', freq: 900 - far * 500, q: 0.5, gain: 0.25 + far * 0.2 });
    if (local) { // mecânica do ferrolho
      this.noiseBurst(out, t + 0.05, 0.04, { type: 'bandpass', freq: 3800, q: 6, gain: 0.12 });
    }
  }

  knifeSwing(pos, local) {
    const t = this.ctx.currentTime, out = this.out('weapons', local ? null : pos, { reverb: 0.1 });
    this.noiseBurst(out, t, 0.18, { type: 'bandpass', freq: 900, freqEnd: 3500, q: 2, gain: 0.35, attack: 0.04 });
  }

  // eventos da recarga: tirar carregador, inserir, puxar ferrolho
  reload(weaponId, pos, local, dur) {
    if (!this.enabled) return;
    const t = this.ctx.currentTime, out = this.out('weapons', local ? null : pos, { refDistance: 1.5, rolloff: 2, reverb: 0.1 });
    out.gain.value = local ? 0.5 : 0.8;
    const click = (at, f, g = 0.4) => { this.noiseBurst(out, t + at, 0.05, { type: 'bandpass', freq: f, q: 8, gain: g }); this.tone(out, t + at, 0.04, { type: 'square', freq: f / 4, gain: g * 0.2 }); };
    click(dur * 0.18, 2200); click(dur * 0.22, 1400, 0.25);
    click(dur * 0.62, 2600, 0.5); click(dur * 0.66, 1800, 0.3);
    if (weaponId !== 'pistol') { click(dur * 0.85, 3200, 0.45); click(dur * 0.9, 2400, 0.4); }
    else click(dur * 0.86, 3000, 0.35);
  }

  dryFire() { if (!this.enabled) return; const out = this.out('weapons', null, { reverb: 0 }); this.noiseBurst(out, this.ctx.currentTime, 0.04, { type: 'bandpass', freq: 3000, q: 10, gain: 0.3 }); }

  // passos por material
  footstep(material, pos, local, loud = 1) {
    if (!this.enabled) return;
    const P = { sand: [500, 1.0, 0.09], plaster: [1400, 2, 0.06], concrete: [1600, 2.2, 0.06], stone: [1700, 2.4, 0.06], sandstone: [1300, 2, 0.07], wood: [700, 3, 0.08], metal: [2600, 6, 0.1] }[material] || [900, 2, 0.07];
    const t = this.ctx.currentTime, out = this.out('world', local ? null : pos, { refDistance: 2, rolloff: 1.6, reverb: 0.15 });
    out.gain.value = (local ? 0.22 : 0.7) * loud;
    this.noiseBurst(out, t, P[2], { type: 'bandpass', freq: P[0] * (0.85 + Math.random() * 0.3), q: P[1], gain: 1 });
    this.tone(out, t, 0.05, { freq: 90, freqEnd: 50, gain: 0.5 });
    if (material === 'metal') this.tone(out, t, 0.25, { type: 'triangle', freq: 820 + Math.random() * 90, gain: 0.08 });
  }

  land(material) { this.footstep(material, null, true, 2.2); }

  impact(material, pos) {
    if (!this.enabled || this.dist(pos) > 45) return;
    const t = this.ctx.currentTime, out = this.out('world', pos, { refDistance: 2, rolloff: 1.5, reverb: 0.2 });
    const f = { metal: 3400, wood: 900, sand: 600, flesh: 400 }[material] || 1800;
    this.noiseBurst(out, t, material === 'metal' ? 0.12 : 0.07, { type: 'bandpass', freq: f, q: material === 'metal' ? 9 : 1.5, gain: 0.6 });
    if (material === 'metal') this.tone(out, t, 0.3, { type: 'triangle', freq: 1700 + Math.random() * 600, gain: 0.08 });
  }

  bulletFlyby(pos) {
    if (!this.enabled) return;
    const t = this.ctx.currentTime, out = this.out('world', pos, { refDistance: 1, rolloff: 2, reverb: 0 });
    this.noiseBurst(out, t, 0.12, { type: 'bandpass', freq: 3500, freqEnd: 1200, q: 3, gain: 0.35, attack: 0.03 });
  }

  hitConfirm(head) {
    if (!this.enabled) return;
    const t = this.ctx.currentTime, out = this.out('ui', null, { reverb: 0 });
    if (head) { this.tone(out, t, 0.12, { type: 'triangle', freq: 1900, gain: 0.25 }); this.noiseBurst(out, t, 0.08, { type: 'highpass', freq: 5000, gain: 0.2 }); }
    else this.noiseBurst(out, t, 0.05, { type: 'bandpass', freq: 1500, q: 2, gain: 0.25 });
  }

  hurt() { if (!this.enabled) return; const out = this.out('ui', null, { reverb: 0 }); this.tone(out, this.ctx.currentTime, 0.25, { freq: 120, freqEnd: 60, gain: 0.45 }); }

  ui(kind = 'click') {
    if (!this.enabled) return;
    const t = this.ctx.currentTime, out = this.out('ui', null, { reverb: 0 });
    if (kind === 'click') this.tone(out, t, 0.06, { type: 'triangle', freq: 1250, gain: 0.15 });
    if (kind === 'hover') this.tone(out, t, 0.03, { type: 'sine', freq: 1800, gain: 0.05 });
    if (kind === 'roundStart') { this.tone(out, t, 0.18, { type: 'square', freq: 660, gain: 0.1 }); this.tone(out, t + 0.2, 0.3, { type: 'square', freq: 880, gain: 0.1 }); }
    if (kind === 'win') [523, 659, 784, 1046].forEach((f, i) => this.tone(out, t + i * 0.12, 0.35, { type: 'triangle', freq: f, gain: 0.16 }));
    if (kind === 'lose') [440, 349, 294].forEach((f, i) => this.tone(out, t + i * 0.18, 0.45, { type: 'sawtooth', freq: f, gain: 0.07 }));
    if (kind === 'kill') this.tone(out, t, 0.1, { type: 'triangle', freq: 2200, gain: 0.12 });
  }

  startAmbient() {
    // vento: ruído filtrado com modulação lenta
    const ctx = this.ctx, src = ctx.createBufferSource(); src.buffer = this.makeNoise(4); src.loop = true;
    const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 420; f.Q.value = 0.6;
    const g = ctx.createGain(); g.gain.value = 0.12;
    const lfo = ctx.createOscillator(); lfo.frequency.value = 0.07; const lg = ctx.createGain(); lg.gain.value = 180; lfo.connect(lg).connect(f.frequency);
    const lfo2 = ctx.createOscillator(); lfo2.frequency.value = 0.11; const lg2 = ctx.createGain(); lg2.gain.value = 0.05; lfo2.connect(lg2).connect(g.gain);
    src.connect(f).connect(g).connect(this.bus.ambient); src.start(); lfo.start(); lfo2.start();
    this.ambientTimer = setInterval(() => { // pássaros/cigarras distantes ocasionais
      if (!this.enabled || Math.random() > 0.35) return;
      const t = ctx.currentTime, out = this.bus.ambient, base = 2600 + Math.random() * 1500;
      for (let i = 0; i < 3 + Math.random() * 4; i++) this.tone(out, t + i * 0.09, 0.07, { type: 'sine', freq: base, freqEnd: base * 1.3, gain: 0.015 });
    }, 3500);
  }
}
