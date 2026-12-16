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
    this.master.gain.value = s.volMaster; this.baseMaster = s.volMaster;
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
    const d = local ? 0 : this.dist(pos), far = Math.min(1, d / 70);
    // som viaja a ~343 m/s: tiros distantes chegam com atraso real
    const t = this.ctx.currentTime + (local ? 0 : Math.min(0.35, d / 343));
    const out = this.out('weapons', local ? null : pos, { refDistance: 8, rolloff: 0.8, occluded, reverb: 0.3 + far * 0.45 });
    out.gain.value = local ? 0.8 : 1.5;
    const v = 0.92 + Math.random() * 0.16;
    // 1) estalo supersônico (agudo, curto) — some com a distância
    if (far < 0.9) this.noiseBurst(out, t, 0.035 * s.crack, { type: 'highpass', freq: 3000 * v, q: 0.7, gain: 1.0 * (1 - far), attack: 0.0008 });
    // 2) explosão do corpo (médio) com queda de frequência
    this.noiseBurst(out, t, 0.13 * s.body, { type: 'bandpass', freq: s.base * 1.6 * v * (1 - far * 0.55), q: 0.6, gain: 1.1, freqEnd: s.base * 0.35, attack: 0.001 });
    this.noiseBurst(out, t, 0.06, { type: 'lowpass', freq: 2200 * (1 - far * 0.6), q: 0.4, gain: 0.8, attack: 0.0008 });
    // 3) grave (soco no peito) — mais forte de perto e na sniper
    this.tone(out, t, 0.16 * s.body, { type: 'sine', freq: s.low * 1.8, freqEnd: s.low * 0.5, gain: local ? 1.1 : 0.7 * (1 - far * 0.5), attack: 0.002 });
    this.tone(out, t, 0.05, { type: 'triangle', freq: s.low * 3.2, freqEnd: s.low, gain: 0.35, attack: 0.001 });
    // 4) cauda/rolagem no ambiente + eco nas paredes (slapback)
    this.noiseBurst(out, t + 0.02, 0.45 * s.tail + far * 0.7, { type: 'lowpass', freq: 1000 - far * 550, q: 0.4, gain: 0.3 + far * 0.25, attack: 0.02 });
    const echo = 0.09 + Math.random() * 0.08 + far * 0.1;
    this.noiseBurst(out, t + echo, 0.2 * s.tail + 0.1, { type: 'bandpass', freq: s.base * 0.9, q: 0.7, gain: 0.22, attack: 0.004 });
    this.noiseBurst(out, t + echo * 2.1, 0.25 * s.tail + 0.1, { type: 'lowpass', freq: 700, q: 0.5, gain: 0.12, attack: 0.01 });
    if (weapon.category === 'sniper') this.thunder(out, t, far, local);
    if (local) { // mecânica: ferrolho/slide e mola
      this.noiseBurst(out, t + 0.03, 0.03, { type: 'bandpass', freq: 4200, q: 7, gain: 0.16 });
      this.noiseBurst(out, t + 0.06, 0.025, { type: 'bandpass', freq: 2600, q: 5, gain: 0.12 });
      if (weapon.id === 'sniper') this.boltCycle(t + 0.35);
    }
  }

  // sniper: estalo de relâmpago + boom grave que bate no peito + trovão rolando pelo mapa (2–3 s)
  thunder(out, t, far, local) {
    const near = 1 - far * 0.7;
    // estalo do raio: rachadura seca e muito alta, com "crepitar" logo em seguida
    this.noiseBurst(out, t, 0.018, { type: 'highpass', freq: 2500, q: 0.5, gain: 1.6 * near, attack: 0.0004 });
    for (let i = 0; i < 7; i++) this.noiseBurst(out, t + 0.008 + Math.random() * 0.09, 0.012 + Math.random() * 0.02, { type: 'bandpass', freq: 2500 + Math.random() * 4500, q: 2, gain: (0.5 + Math.random() * 0.5) * near, attack: 0.0005 });
    // boom grave imponente
    this.tone(out, t, 0.75, { type: 'sine', freq: 78, freqEnd: 26, gain: local ? 1.3 : 0.9 * near, attack: 0.003 });
    this.tone(out, t + 0.01, 0.35, { type: 'triangle', freq: 150, freqEnd: 45, gain: 0.45 * near, attack: 0.002 });
    this.noiseBurst(out, t + 0.005, 0.5, { type: 'lowpass', freq: 450, freqEnd: 90, q: 0.8, gain: 1.1 * near, attack: 0.004 });
    // trovão rolando: várias ondas de ruído grave que vão e voltam, sumindo devagar
    const roll = 1.8 + Math.random() * 0.8 + far * 0.8;
    for (let i = 0; i < 6; i++) {
      const st = t + 0.08 + i * (roll / 7) + Math.random() * 0.12, dur = 0.5 + Math.random() * 0.6, k = Math.pow(0.72, i);
      this.noiseBurst(out, st, dur, { type: 'lowpass', freq: 650 * k + 160, freqEnd: 110, q: 0.6, gain: (0.55 + 0.25 * far) * k, attack: 0.06 + i * 0.03 });
    }
    this.noiseBurst(out, t + 0.05, roll, { type: 'lowpass', freq: 300, freqEnd: 60, q: 0.4, gain: 0.35, attack: 0.15 });
  }

  boltCycle(t) { // ferrolho da sniper: abrir, puxar, empurrar, fechar
    const out = this.out('weapons', null, { reverb: 0.05 }); out.gain.value = 0.6;
    [[0, 1700, 0.3], [0.12, 2600, 0.35], [0.28, 2200, 0.3], [0.4, 1500, 0.4]].forEach(([dt, f, g]) => { this.noiseBurst(out, t + dt, 0.05, { type: 'bandpass', freq: f, q: 6, gain: g }); this.tone(out, t + dt, 0.04, { type: 'square', freq: f / 5, gain: g * 0.15 }); });
  }

  shellTink(pos) {
    if (!this.enabled || this.dist(pos) > 12) return;
    const t = this.ctx.currentTime, out = this.out('world', pos, { refDistance: 1, rolloff: 2, reverb: 0.1 }); out.gain.value = 0.5;
    const f = 3800 + Math.random() * 1800;
    this.tone(out, t, 0.12, { type: 'sine', freq: f, gain: 0.12 }); this.tone(out, t, 0.08, { type: 'sine', freq: f * 1.52, gain: 0.06 });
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


  // ---------- granadas, bomba e voz ----------
  explosion(pos, big = 1) {
    if (!this.enabled) return;
    const d = this.dist(pos), t = this.ctx.currentTime + Math.min(0.3, d / 343);
    const out = this.out('weapons', pos, { refDistance: 10 * big, rolloff: 0.7, reverb: 0.6 }); out.gain.value = 1.8 * big;
    this.noiseBurst(out, t, 0.06, { type: 'highpass', freq: 1800, gain: 1, attack: 0.001 });
    this.noiseBurst(out, t, 1.4 * big, { type: 'lowpass', freq: 900, freqEnd: 120, q: 0.5, gain: 1.4, attack: 0.002 });
    this.tone(out, t, 1.2 * big, { type: 'sine', freq: 70, freqEnd: 28, gain: 1.4, attack: 0.003 });
    this.noiseBurst(out, t + 0.3, 1.6, { type: 'bandpass', freq: 2600, q: 1.5, gain: 0.12, attack: 0.2 }); // detritos caindo
  }
  flashBang(pos) {
    if (!this.enabled) return;
    const t = this.ctx.currentTime, out = this.out('weapons', pos, { refDistance: 8, rolloff: 0.8, reverb: 0.5 }); out.gain.value = 1.6;
    this.noiseBurst(out, t, 0.25, { type: 'highpass', freq: 1200, gain: 1.2, attack: 0.001 }); this.tone(out, t, 0.3, { freq: 160, freqEnd: 50, gain: 0.8 });
  }
  // zumbido no ouvido: tom agudo + abafa o resto por alguns segundos
  flashRing(dur) {
    if (!this.enabled) return;
    const t = this.ctx.currentTime, out = this.out('ui', null, { reverb: 0 });
    this.tone(out, t, Math.min(4, dur), { type: 'sine', freq: 3400, gain: 0.12 * Math.min(1, dur / 3), attack: 0.02 });
    const m = this.master.gain; m.cancelScheduledValues(t); m.setValueAtTime(m.value, t); m.linearRampToValueAtTime(m.value * 0.25, t + 0.05); m.linearRampToValueAtTime(this.baseMaster ?? m.value, t + Math.min(4, dur));
  }
  smokeHiss(pos) {
    if (!this.enabled) return;
    const t = this.ctx.currentTime, out = this.out('world', pos, { refDistance: 3, rolloff: 1.2, reverb: 0.2 });
    this.noiseBurst(out, t, 2.6, { type: 'highpass', freq: 3500, freqEnd: 1500, gain: 0.35, attack: 0.05 });
  }
  molotovBreak(pos) {
    if (!this.enabled) return;
    const t = this.ctx.currentTime, out = this.out('world', pos, { refDistance: 4, rolloff: 1.2, reverb: 0.3 });
    for (let i = 0; i < 5; i++) this.tone(out, t + i * 0.02, 0.15, { type: 'triangle', freq: 2500 + Math.random() * 3000, gain: 0.12 });
    this.noiseBurst(out, t, 0.6, { type: 'lowpass', freq: 600, gain: 0.8, attack: 0.03 });
  }
  startFire(pos) {
    if (!this.enabled || this.fireSrc) return;
    const ctx = this.ctx, src = ctx.createBufferSource(); src.buffer = this.makeNoise(3); src.loop = true;
    const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 700; f.Q.value = 0.4;
    const out = this.out('world', pos, { refDistance: 4, rolloff: 1.3, reverb: 0.2 }); out.gain.value = 0.5;
    src.connect(f).connect(out); src.start(); this.fireSrc = src;
  }
  stopFire() { try { this.fireSrc?.stop(); } catch { /* */ } this.fireSrc = null; }
  grenadeBounce(pos, type) {
    if (!this.enabled || this.dist(pos) > 30) return;
    const t = this.ctx.currentTime, out = this.out('world', pos, { refDistance: 2, rolloff: 1.4, reverb: 0.15 });
    if (type === 'molotov') this.tone(out, t, 0.1, { type: 'triangle', freq: 1800, gain: 0.1 });
    else { this.tone(out, t, 0.12, { type: 'triangle', freq: 900 + Math.random() * 300, gain: 0.22 }); this.noiseBurst(out, t, 0.04, { type: 'bandpass', freq: 2500, q: 4, gain: 0.25 }); }
  }
  // corda do arco/besta: estalo seco + vibração grave curta (bem mais baixo que um tiro)
  bowShot(pos, local, occluded = false) {
    if (!this.enabled) return;
    const out = this.out('weapons', local ? null : pos, { refDistance: 3, rolloff: 1.4, occluded, reverb: 0.15 }); out.gain.value = local ? 0.7 : 0.6;
    const t = this.ctx.currentTime;
    this.noiseBurst(out, t, 0.05, { type: 'bandpass', freq: 1800, q: 1.2, gain: 0.5, attack: 0.001 });
    this.tone(out, t, 0.18, { type: 'triangle', freq: 110, gain: 0.35 });
    this.noiseBurst(out, t + 0.01, 0.22, { type: 'bandpass', freq: 900, freqEnd: 400, q: 2, gain: 0.18, attack: 0.01 });
  }
  bowDraw() { if (!this.enabled) return; const out = this.out('weapons', null, { reverb: 0 }); this.noiseBurst(out, this.ctx.currentTime, 0.5, { type: 'bandpass', freq: 500, freqEnd: 900, q: 3, gain: 0.08, attack: 0.2 }); }
  pinPull() { if (!this.enabled) return; const out = this.out('weapons', null, { reverb: 0 }); const t = this.ctx.currentTime; this.tone(out, t, 0.08, { type: 'triangle', freq: 3200, gain: 0.12 }); this.noiseBurst(out, t + 0.05, 0.05, { type: 'bandpass', freq: 4000, q: 6, gain: 0.2 }); }
  throwWhoosh() { if (!this.enabled) return; const out = this.out('weapons', null, { reverb: 0 }); this.noiseBurst(out, this.ctx.currentTime, 0.25, { type: 'bandpass', freq: 700, freqEnd: 2000, q: 1.5, gain: 0.3, attack: 0.06 }); }
  bombBeep(pos, urgent = 0) {
    if (!this.enabled) return;
    const t = this.ctx.currentTime, out = this.out('world', pos, { refDistance: 6, rolloff: 0.8, reverb: 0.2 }); out.gain.value = 0.9;
    this.tone(out, t, 0.09, { type: 'square', freq: 1650 + urgent * 300, gain: 0.18 });
  }
  keypad(i) { if (!this.enabled) return; const out = this.out('weapons', null, { reverb: 0 }); this.tone(out, this.ctx.currentTime, 0.07, { type: 'square', freq: 900 + (i % 4) * 140, gain: 0.06 }); }
  defuseClick() { if (!this.enabled) return; const out = this.out('weapons', null, { reverb: 0 }); this.noiseBurst(out, this.ctx.currentTime, 0.04, { type: 'bandpass', freq: 3000, q: 8, gain: 0.25 }); }

  // headshot: "melancia explodindo" — pancada grave, estalo da casca, esguicho molhado e respingos caindo
  melonSplat() {
    if (!this.enabled) return;
    const ctx = this.ctx, t = ctx.currentTime, out = this.out('weapons', null, { reverb: 0.25 }); out.gain.value = 1.1;
    this.tone(out, t, 0.22, { type: 'sine', freq: 120, freqEnd: 38, gain: 0.9, attack: 0.001 });            // tum grave
    this.tone(out, t, 0.08, { type: 'triangle', freq: 260, freqEnd: 90, gain: 0.35, attack: 0.001 });
    this.noiseBurst(out, t, 0.06, { type: 'highpass', freq: 2500, q: 0.7, gain: 0.7, attack: 0.0005 });      // crack da casca
    this.noiseBurst(out, t + 0.004, 0.09, { type: 'bandpass', freq: 1400, freqEnd: 600, q: 0.9, gain: 0.9, attack: 0.001 });
    this.noiseBurst(out, t + 0.015, 0.38, { type: 'lowpass', freq: 2200, freqEnd: 300, q: 1.2, gain: 0.75, attack: 0.004 }); // esguicho
    // "squish" molhado: ruído com filtro passa-faixa varrendo rápido para cima e para baixo
    for (let i = 0; i < 3; i++) this.noiseBurst(out, t + 0.03 + i * 0.05, 0.1, { type: 'bandpass', freq: 500 + i * 250, freqEnd: 1800 - i * 300, q: 5, gain: 0.45, attack: 0.002 });
    this.tone(out, t + 0.02, 0.16, { type: 'sawtooth', freq: 180, freqEnd: 70, gain: 0.08 });
    // pedaços e gotas caindo no chão
    for (let i = 0; i < 16; i++) {
      const dt = 0.12 + Math.random() * 0.75, f = 700 + Math.random() * 2600;
      this.noiseBurst(out, t + dt, 0.025 + Math.random() * 0.04, { type: 'bandpass', freq: f, freqEnd: f * 0.6, q: 6, gain: 0.12 + Math.random() * 0.22, attack: 0.001 });
      if (Math.random() < 0.4) this.tone(out, t + dt, 0.05, { type: 'sine', freq: 900 + Math.random() * 900, freqEnd: 400, gain: 0.05 });
    }
  }

  // voz cômica do headshot: síntese de fala do navegador (sem arquivos de áudio) + jingle
  headshotVoice() {
    if (!this.enabled) return;
    const t = this.ctx.currentTime, out = this.out('ui', null, { reverb: 0.1 });
    [880, 1175, 1568].forEach((f, i) => this.tone(out, t + i * 0.07, 0.18, { type: 'triangle', freq: f, gain: 0.12 }));
    try {
      const say = (txt, o) => { const u = new SpeechSynthesisUtterance(txt); Object.assign(u, o); speechSynthesis.speak(u); };
      const voices = speechSynthesis.getVoices();
      const v = voices.find((x) => /en(-|_)US/i.test(x.lang)) || voices.find((x) => /^en/i.test(x.lang)) || voices[0];
      speechSynthesis.cancel();
      const vol = Math.min(1, (this.baseMaster ?? 0.8) * 1.2);
      say('HEAD SHOT!', { voice: v, lang: v?.lang || 'en-US', pitch: 1.9, rate: 1.15, volume: vol });
      say('uhuuuuu!', { voice: v, lang: v?.lang || 'en-US', pitch: 2, rate: 0.75, volume: vol });
    } catch { // sem síntese de fala: jingle mais longo
      [1568, 1319, 1760].forEach((f, i) => this.tone(out, t + 0.25 + i * 0.12, 0.25, { type: 'sawtooth', freq: f, gain: 0.06 }));
    }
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
