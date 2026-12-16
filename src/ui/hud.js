// UIManager (HUD): vida, colete, munição, placar, cronômetro, kill feed, minimapa, mira dinâmica,
// indicadores de dano, hitmarker, placar TAB e menu de escolha de arma.
import { WEAPONS } from '../core/config.js';

const $ = (id) => document.getElementById(id);

export class Hud {
  constructor() {
    this.el = $('hud');
    this.cross = $('cross-canvas').getContext('2d');
    this.mini = $('minimap'); this.miniCtx = this.mini.getContext('2d');
    this.msgT = 0; this.hitT = 0; this.vignette = 0; this.flashT = 0;
    this.fpsAcc = 0; this.fpsN = 0; this.fpsShown = 0;
    this.lastRadio = 0;
    // barras de atributos do menu de escolha
    document.querySelectorAll('.bars').forEach((b) => {
      const w = WEAPONS[b.dataset.w];
      const rows = [['Dano', w.damage / 115], ['Cadência', w.rpm / 700], ['Precisão', 1 - (w.spreadBase + (w.spreadUnscoped || 0) * 0.3) / 0.03], ['Mobilidade', (w.moveSpeed - 0.7) / 0.3]];
      b.innerHTML = rows.map(([n, v]) => `${n}<i><em style="width:${Math.max(5, Math.min(100, v * 100))}%"></em></i>`).join('');
    });
  }

  show(v) { this.el.classList.toggle('hidden', !v); }

  buildMinimap(def) {
    const c = document.createElement('canvas'); c.width = this.mini.width; c.height = this.mini.height;
    const x = c.getContext('2d'), B = def.bounds;
    const sx = c.width / (B.maxX - B.minX + 4), sz = c.height / (B.maxZ - B.minZ + 4);
    this.miniMap = { c, B, sx, sz };
    x.fillStyle = 'rgba(200,180,140,0.12)'; x.fillRect(0, 0, c.width, c.height);
    x.fillStyle = 'rgba(230,215,185,0.55)';
    for (const b of def.solids) {
      if (b.maxY < 0.8 || b.minY > 2) continue;
      x.fillRect((b.minX - B.minX + 2) * sx, (b.minZ - B.minZ + 2) * sz, Math.max(1, (b.maxX - b.minX) * sx), Math.max(1, (b.maxZ - b.minZ) * sz));
    }
  }

  drawMinimap(game) {
    const m = this.miniMap; if (!m) return;
    const ctx = this.miniCtx, W = this.mini.width, H = this.mini.height;
    ctx.clearRect(0, 0, W, H); ctx.drawImage(m.c, 0, 0, W, H);
    const kx = W / m.c.width, kz = H / m.c.height;
    const P = (x, z) => [(x - m.B.minX + 2) * m.sx * kx, (z - m.B.minZ + 2) * m.sz * kz];
    const me = game.player, bb = game.blackboard[me.team];
    // letras dos bombsites
    ctx.font = 'bold 11px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (const st of game.mapDef.sites || []) { const [x, z] = P(st.x, st.z); ctx.fillStyle = 'rgba(220,60,40,0.35)'; ctx.beginPath(); ctx.arc(x, z, st.r * m.sx * kx, 0, 7); ctx.fill(); ctx.fillStyle = '#ff6a50'; ctx.fillText(st.name, x, z); }
    // pings de disparo: inimigo aparece por 2 s quando atira
    for (const pg of game.minimapPings || []) {
      const age = game.time - pg.t; if (age > 2) continue;
      const [x, z] = P(pg.x, pg.z); ctx.strokeStyle = `rgba(255,70,50,${1 - age / 2})`; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(x, z, 3 + age * 5, 0, 7); ctx.stroke();
    }
    for (const a of game.actors) {
      if (!a.alive) continue;
      const ally = a.team === me.team;
      if (!ally) { const r = bb.reports.get(a), shot = game.lastShotAt?.get(a); if ((!r || game.time - r.t > 1.5) && (!shot || game.time - shot > 2)) continue; }
      const [x, z] = P(a.x, a.z);
      ctx.fillStyle = a === me ? '#fff' : ally ? (a.team === 'atk' ? '#e9a24c' : '#66a6ee') : '#ff4b3a';
      if (a === me) { ctx.save(); ctx.translate(x, z); ctx.rotate(-a.yaw); ctx.beginPath(); ctx.moveTo(0, -6); ctx.lineTo(4, 4); ctx.lineTo(-4, 4); ctx.closePath(); ctx.fill(); ctx.restore(); }
      else { ctx.beginPath(); ctx.arc(x, z, 3, 0, 7); ctx.fill(); }
      if (a.hasBomb && me.team === 'atk') { ctx.fillStyle = '#ff3020'; ctx.fillRect(x + 3, z - 6, 4, 4); }
    }
    const bomb = game.bomb;
    if (bomb && (bomb.planted || (bomb.dropped && me.team === 'atk'))) {
      const b = bomb.planted || bomb.dropped, [x, z] = P(b.x, b.z), blink = bomb.planted ? (Math.sin(game.time * 10) > 0) : true;
      if (blink) { ctx.fillStyle = '#ff2a1a'; ctx.fillRect(x - 3.5, z - 3.5, 7, 7); ctx.strokeStyle = '#fff'; ctx.lineWidth = 1; ctx.strokeRect(x - 3.5, z - 3.5, 7, 7); }
    }
  }

  // dinheiro com variação (+$300)
  money(v, delta) {
    $('money').textContent = `$ ${v}`;
    if (delta) { const d = $('money-delta'); d.textContent = (delta > 0 ? '+' : '') + `$${delta}`; d.className = delta < 0 ? 'neg' : ''; d.style.opacity = 1; clearTimeout(this.mdT); this.mdT = setTimeout(() => { d.style.opacity = 0; }, 1800); }
  }

  progress(label, k) {
    const el = $('progress');
    if (k === null || k === undefined) { el.style.display = 'none'; return; }
    el.style.display = 'block'; $('progress-label').textContent = label; el.querySelector('i').style.width = (k * 100) + '%';
  }

  // cartoon do headshot: soldadinho do time da vítima levando o tiro, sangue voando, texto
  // boneco cartoon do canto: leva o tiro e a CABEÇA EXPLODE (pedaços, olho, dentes, osso e sangue voando)
  headshotToon(team) {
    const cv = $('toon'), ctx = cv.getContext('2d'); cv.style.display = 'block';
    const t0 = performance.now(), dur = 2300, ct = team === 'def', BOOM = 0.16;
    const skin = '#e2b48c', R = Math.random;
    const chunks = Array.from({ length: 34 }, (_, i) => ({ a: -Math.PI * (0.05 + R() * 0.9), v: 3 + R() * 6, r: 5 + R() * 10, rot: R() * 6, spin: (R() - 0.5) * 30,
      kind: i === 0 ? 'eye' : i === 1 ? 'teeth' : i < 5 ? 'bone' : i < 9 ? 'helm' : i < 14 ? 'skull' : i < 23 ? 'brain' : i < 28 ? 'skin' : 'meat', pts: Array.from({ length: 6 }, () => 0.6 + R() * 0.5) }));
    const drops = Array.from({ length: 70 }, () => ({ a: -Math.PI * (0.02 + R() * 0.96), v: 2 + R() * 9, r: 2 + R() * 6 }));
    const fountain = Array.from({ length: 40 }, (_, i) => ({ d: i / 40 * 0.8, a: -Math.PI / 2 + (R() - 0.5) * 0.7, v: 4 + R() * 4, r: 2 + R() * 4 }));
    cancelAnimationFrame(this.toonRaf);
    const blob = (r, pts) => { ctx.beginPath(); pts.forEach((k, i) => { const a = i / pts.length * Math.PI * 2; ctx[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r * k, Math.sin(a) * r * k); }); ctx.closePath(); ctx.fill(); };
    const draw = (now) => {
      const t = (now - t0) / dur; if (t >= 1) { cv.style.display = 'none'; return; }
      const W = 300, H = 300; ctx.clearRect(0, 0, W, H);
      const pop = Math.min(1, t * 8), alpha = t > 0.82 ? (1 - t) / 0.18 : 1; ctx.globalAlpha = alpha;
      const boomed = t >= BOOM, k = Math.max(0, t - BOOM) * 55; // tempo desde a explosão
      const shake = boomed && k < 8 ? (R() - 0.5) * (8 - k) : 0;
      ctx.save(); ctx.translate(150 + shake, 185 + shake); ctx.scale(pop, pop); ctx.rotate(boomed ? -Math.min(0.35, k * 0.03) : 0);
      // corpo (cai para trás depois da explosão)
      ctx.fillStyle = ct ? '#3e5a80' : '#9b8156'; ctx.beginPath(); ctx.ellipse(0, 70, 55, 40, 0, Math.PI, 0); ctx.fill();
      ctx.fillStyle = ct ? '#2a3442' : '#5a4f37'; ctx.fillRect(-35, 40, 70, 34);
      if (!boomed) {
        // cabeça antes do tiro: inchando de susto
        const sw = 1 + (t / BOOM) * 0.15 + Math.sin(t * 90) * 0.03;
        ctx.save(); ctx.scale(sw, sw);
        ctx.fillStyle = skin; ctx.beginPath(); ctx.arc(0, 0, 45, 0, 7); ctx.fill(); ctx.lineWidth = 4; ctx.strokeStyle = '#2a1a10'; ctx.stroke();
        if (ct) { ctx.fillStyle = '#2b3646'; ctx.beginPath(); ctx.arc(0, -8, 47, Math.PI * 1.05, Math.PI * 1.95); ctx.fill(); }
        else { ctx.fillStyle = '#3b3b33'; ctx.beginPath(); ctx.arc(0, 0, 46, Math.PI * 1.05, Math.PI * 1.95); ctx.fill(); }
        ctx.fillStyle = '#fff'; for (const ex of [-15, 15]) { ctx.beginPath(); ctx.arc(ex, -4, 9, 0, 7); ctx.fill(); }
        ctx.fillStyle = '#111'; for (const ex of [-15, 15]) { ctx.beginPath(); ctx.arc(ex, -4, 3, 0, 7); ctx.fill(); }
        ctx.fillStyle = '#5a0a0a'; ctx.beginPath(); ctx.ellipse(0, 22, 8, 10, 0, 0, 7); ctx.fill();
        // bala chegando
        const bx = -150 + (t / BOOM) * 135; ctx.fillStyle = '#ffd36b'; ctx.fillRect(bx, -20, 18, 5);
        ctx.restore();
      } else {
        // pescoço vazio jorrando sangue
        ctx.fillStyle = skin; ctx.fillRect(-14, 18, 28, 26); ctx.fillStyle = '#7a0a0c'; ctx.beginPath(); ctx.ellipse(0, 18, 14, 6, 0, 0, 7); ctx.fill();
        ctx.fillStyle = '#e8e0cc'; ctx.beginPath(); ctx.ellipse(0, 17, 4, 2.5, 0, 0, 7); ctx.fill();
        for (const f of fountain) { const kk = k - f.d * 55; if (kk <= 0 || kk > 45) continue;
          const x = Math.cos(f.a) * f.v * kk * 0.9, y = 16 + Math.sin(f.a) * f.v * kk + 0.09 * kk * kk;
          ctx.fillStyle = '#b3101a'; ctx.beginPath(); ctx.arc(x, y, f.r, 0, 7); ctx.fill(); }
        // flash e nuvem vermelha da explosão
        if (k < 6) { ctx.fillStyle = `rgba(255,240,200,${1 - k / 6})`; ctx.beginPath(); ctx.arc(0, 0, 40 + k * 12, 0, 7); ctx.fill(); }
        if (k < 30) { ctx.fillStyle = `rgba(150,8,12,${0.7 * (1 - k / 30)})`; ctx.beginPath(); ctx.arc(0, -5, 30 + k * 3.5, 0, 7); ctx.fill(); }
        // gotas
        for (const d of drops) { const x = Math.cos(d.a) * d.v * k, y = Math.sin(d.a) * d.v * k + 0.08 * k * k;
          ctx.fillStyle = '#c4141a'; ctx.beginPath(); ctx.ellipse(x, y, d.r, d.r * 1.4, d.a, 0, 7); ctx.fill(); }
        // pedaços voando e girando
        for (const c of chunks) {
          const x = Math.cos(c.a) * c.v * k, y = Math.sin(c.a) * c.v * k + 0.09 * k * k;
          ctx.save(); ctx.translate(x, y); ctx.rotate(c.rot + c.spin * k * 0.05);
          if (c.kind === 'eye') { ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(0, 0, 9, 0, 7); ctx.fill(); ctx.fillStyle = '#2a6fb0'; ctx.beginPath(); ctx.arc(3, 0, 4.5, 0, 7); ctx.fill(); ctx.fillStyle = '#111'; ctx.beginPath(); ctx.arc(4, 0, 2, 0, 7); ctx.fill(); ctx.strokeStyle = '#b3101a'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-9, 0); ctx.lineTo(-18, 4); ctx.stroke(); }
          else if (c.kind === 'teeth') { ctx.fillStyle = '#c87a7a'; ctx.fillRect(-14, -5, 28, 10); ctx.fillStyle = '#fffbe8'; for (let i = 0; i < 5; i++) ctx.fillRect(-13 + i * 5.4, -4, 4.4, 7); }
          else if (c.kind === 'bone') { ctx.fillStyle = '#efe6d2'; ctx.fillRect(-c.r, -2.5, c.r * 2, 5); for (const sx of [-1, 1]) { ctx.beginPath(); ctx.arc(sx * c.r, -2.5, 3.2, 0, 7); ctx.arc(sx * c.r, 2.5, 3.2, 0, 7); ctx.fill(); } }
          else if (c.kind === 'helm') { ctx.fillStyle = ct ? '#2b3646' : '#3b3b33'; ctx.beginPath(); ctx.arc(0, 0, c.r + 4, Math.PI, Math.PI * 1.7); ctx.lineTo(0, 0); ctx.fill(); }
          else if (c.kind === 'skull') { // lasca curva do crânio: osso por fora, vermelho por dentro
            ctx.lineCap = 'round'; ctx.strokeStyle = '#7a0d12'; ctx.lineWidth = 7; ctx.beginPath(); ctx.arc(0, 6, c.r + 6, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke();
            ctx.strokeStyle = '#f2eadb'; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(0, 3, c.r + 6, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke(); }
          else if (c.kind === 'brain') { // miolo rosado com sulcos
            ctx.fillStyle = '#e29aa2'; blob(c.r + 3, c.pts); ctx.strokeStyle = '#a24c58'; ctx.lineWidth = 1.8;
            for (let j = -1; j <= 1; j++) { ctx.beginPath(); ctx.moveTo(-c.r, j * 4); ctx.bezierCurveTo(-c.r / 3, j * 4 - 5, c.r / 3, j * 4 + 5, c.r, j * 4); ctx.stroke(); } }
          else { ctx.fillStyle = c.kind === 'skin' ? skin : '#8c1016'; blob(c.r, c.pts); if (c.kind === 'skin') { ctx.fillStyle = '#9c1018'; blob(c.r * 0.55, c.pts); } }
          ctx.restore();
        }
      }
      ctx.restore();
      // texto
      ctx.save(); ctx.translate(150, 50); ctx.rotate(-0.12); const s = (boomed ? 1.05 : 0.6) + Math.sin(t * 20) * 0.06; ctx.scale(s, s);
      ctx.font = '900 44px Impact, Arial Black, sans-serif'; ctx.textAlign = 'center'; ctx.lineWidth = 8; ctx.strokeStyle = '#000'; ctx.strokeText('HEADSHOT!', 0, 0);
      ctx.fillStyle = '#ffd21a'; ctx.fillText('HEADSHOT!', 0, 0); ctx.restore(); ctx.globalAlpha = 1;
      this.toonRaf = requestAnimationFrame(draw);
    };
    this.toonRaf = requestAnimationFrame(draw);
  }

  drawCrosshair(s, spreadPx) {
    const c = this.cross, cs = s.crosshair; c.clearRect(0, 0, 120, 120);
    const g = cs.gap + (cs.dynamic ? spreadPx : 0), L = cs.size, T = cs.thickness, cx = 60, cy = 60;
    const bars = [[cx - g - L, cy - T / 2, L, T], [cx + g, cy - T / 2, L, T], [cx - T / 2, cy - g - L, T, L], [cx - T / 2, cy + g, T, L]];
    if (cs.dot) bars.push([cx - T / 2, cy - T / 2, T, T]);
    if (cs.outline) { c.fillStyle = 'rgba(0,0,0,0.85)'; for (const [x, y, w, h] of bars) c.fillRect(x - 1, y - 1, w + 2, h + 2); }
    c.fillStyle = cs.color; for (const [x, y, w, h] of bars) c.fillRect(x, y, w, h);
  }

  hitmarker(head) {
    const h = $('hitmarker'); h.classList.toggle('head', !!head); h.style.opacity = 1; this.hitT = 0.18;
  }

  // sangue na tela: respingos e gotas escorrendo, proporcional ao dano; some aos poucos
  bloodScreen(dmg, blood) {
    this.hurtBlur = Math.min(4, (this.hurtBlur || 0) + 0.8 + dmg / 25);
    const cv = $('blood-screen'); if (!cv) return;
    if (cv.width !== innerWidth) { cv.width = innerWidth; cv.height = innerHeight; }
    const ctx = cv.getContext('2d'), W = cv.width, H = cv.height, n = Math.round(2 + dmg / 8);
    this.drips ||= [];
    for (let i = 0; i < n; i++) {
      // respingos concentrados nas bordas
      const edge = Math.random(), x = edge < 0.5 ? (Math.random() < 0.5 ? Math.random() * W * 0.25 : W - Math.random() * W * 0.25) : Math.random() * W, y = edge < 0.5 ? Math.random() * H : (Math.random() < 0.6 ? Math.random() * H * 0.25 : H - Math.random() * H * 0.2);
      const r = (12 + Math.random() * 40) * (0.6 + dmg / 60) * (blood > 0 ? 1 : 0.6);
      const gr = ctx.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(120,0,4,0.85)'); gr.addColorStop(0.6, 'rgba(150,6,10,0.55)'); gr.addColorStop(1, 'rgba(150,6,10,0)');
      ctx.fillStyle = gr; ctx.beginPath(); for (let k = 0; k <= 14; k++) { const a = k / 14 * Math.PI * 2, rr = r * (0.7 + Math.random() * 0.5); ctx[k ? 'lineTo' : 'moveTo'](x + Math.cos(a) * rr, y + Math.sin(a) * rr); } ctx.fill();
      for (let k = 0; k < 5; k++) { const a = Math.random() * 6.28, d = r * (1 + Math.random() * 1.2); ctx.fillStyle = 'rgba(130,0,6,0.7)'; ctx.beginPath(); ctx.arc(x + Math.cos(a) * d, y + Math.sin(a) * d, 1.5 + Math.random() * 4, 0, 7); ctx.fill(); }
      if (blood > 0 && Math.random() < 0.6) this.drips.push({ x: x + (Math.random() - 0.5) * r, y, v: 15 + Math.random() * 40, w: 2 + Math.random() * 4, life: 1.2 + Math.random() * 1.5 });
    }
    this.bloodA = Math.min(1, (this.bloodA || 0) + 0.4 + dmg / 80);
  }
  updateBloodScreen(dt, low) {
    const cv = $('blood-screen'); if (!cv) return;
    const ctx = cv.getContext('2d');
    for (const d of this.drips || []) { d.life -= dt; const y0 = d.y; d.y += d.v * dt; d.v *= 0.995; ctx.strokeStyle = 'rgba(115,0,5,0.6)'; ctx.lineWidth = d.w; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(d.x, y0); ctx.lineTo(d.x, d.y); ctx.stroke(); }
    this.drips = (this.drips || []).filter((d) => d.life > 0);
    this.bloodA = Math.max(low * 0.55, (this.bloodA || 0) - dt * 0.28);
    cv.style.opacity = this.bloodA.toFixed(3);
    if (this.bloodA <= 0.01 && !this.drips.length) ctx.clearRect(0, 0, cv.width, cv.height);
  }

  damage(amount, angle) {
    this.vignette = Math.min(1, this.vignette + amount / 50);
    const d = document.createElement('div'); d.className = 'dd'; d.style.transform = `rotate(${angle}rad)`;
    $('dmg-dirs').appendChild(d); requestAnimationFrame(() => { d.style.opacity = 0; }); setTimeout(() => d.remove(), 1000);
  }

  killfeed({ killer, victim, weapon, head, mine }) {
    const kf = $('killfeed'), d = document.createElement('div');
    d.className = 'kf' + (mine ? ' me' : '');
    d.innerHTML = `${killer ? `<span class="${killer.team}">${esc(killer.name)}</span>` : ''}<span class="w">${esc(weapon)}</span>${head ? '<span class="hs">◉</span>' : ''}<span class="${victim.team}">${esc(victim.name)}</span>`;
    kf.prepend(d); while (kf.children.length > 6) kf.lastChild.remove();
    setTimeout(() => d.remove(), 7000);
  }

  radio(name, text, team) {
    const kf = $('killfeed'), d = document.createElement('div'); d.className = 'kf';
    d.innerHTML = `<span class="${team}">${esc(name)}</span><span class="w" style="text-transform:none">📻 ${esc(text)}</span>`;
    kf.prepend(d); while (kf.children.length > 6) kf.lastChild.remove(); setTimeout(() => d.remove(), 4000);
  }

  // efeito Matrix: tela esverdeada, chuva de código nas bordas e "fantasma" de onde o inimigo vai estar
  matrix(k, ghosts) {
    const cv = $('matrix-fx'); if (!cv) return;
    if (!k) { if (cv.style.display !== 'none') { cv.style.display = 'none'; $('matrix-tag').style.display = 'none'; } return; }
    cv.style.display = 'block'; const tag = $('matrix-tag'); tag.style.display = 'block';
    const pct = Math.round(k * 100); if (tag.dataset.p !== String(pct)) { tag.dataset.p = pct; tag.textContent = `MATRIX · inimigos ${pct}% mais lentos`; }
    const W = innerWidth, H = innerHeight; if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; this.mxCols = null; }
    const c = cv.getContext('2d'); c.clearRect(0, 0, W, H);
    const g = c.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.25, W / 2, H / 2, Math.max(W, H) * 0.75);
    g.addColorStop(0, `rgba(0,255,90,${0.03 * k * 2})`); g.addColorStop(1, `rgba(0,60,20,${0.55 * k * 2})`);
    c.fillStyle = g; c.fillRect(0, 0, W, H);
    // chuva de caracteres só nas bordas (não atrapalha a mira)
    const fs = 14, n = Math.ceil(W / fs); this.mxCols ||= Array.from({ length: n }, () => Math.random() * H);
    c.font = `${fs}px monospace`; const band = W * 0.16;
    for (let i = 0; i < n; i++) { const x = i * fs; if (x > band && x < W - band) continue;
      const y = this.mxCols[i]; c.fillStyle = `rgba(120,255,150,${0.55 * k * 2})`; c.fillText(String.fromCharCode(0x30a0 + ((Math.random() * 96) | 0)), x, y);
      c.fillStyle = `rgba(0,200,80,${0.25 * k * 2})`; c.fillText(String.fromCharCode(0x30a0 + ((Math.random() * 96) | 0)), x, y - fs * 2);
      this.mxCols[i] = y > H + Math.random() * 400 ? 0 : y + fs * (0.35 + (i % 3) * 0.15); }
    // previsão de movimento: linha do inimigo até onde ele vai estar + anel no ponto previsto
    for (const q of ghosts || []) {
      const x0 = (q.x0 + 1) / 2 * W, y0 = (1 - q.y0) / 2 * H, x = (q.x + 1) / 2 * W, y = (1 - q.y) / 2 * H, r = Math.max(6, Math.min(22, 260 / q.d));
      c.strokeStyle = `rgba(80,255,130,${0.9 * Math.min(1, k * 3)})`; c.lineWidth = 2; c.setLineDash([4, 4]);
      c.beginPath(); c.moveTo(x0, y0); c.lineTo(x, y); c.stroke(); c.setLineDash([]);
      c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.stroke();
      c.beginPath(); c.moveTo(x - r * 0.5, y); c.lineTo(x + r * 0.5, y); c.moveTo(x, y - r * 0.5); c.lineTo(x, y + r * 0.5); c.stroke();
    }
  }

  // modo treino: placar de desempenho no topo
  training(text) { const el = $('train-info'); if (!el) return; el.style.display = text ? 'block' : 'none'; if (text && el.textContent !== text) el.textContent = text; }

  // sequência de kills: mostra o bônus atual
  streak(n) {
    const el = $('streak'); el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop');
    this.message('', `SEQUÊNCIA x${n}: mais rápido e mais preciso`, 1.4);
  }
  message(text, sub = '', dur = 2.5) { $('center-msg').textContent = text; $('sub-msg').textContent = sub; this.msgT = dur; }

  scoreboard(game, show) {
    const sb = $('scoreboard'); sb.style.display = show ? 'block' : 'none'; if (!show) return;
    const rows = (team) => game.actors.filter((a) => a.team === team).sort((a, b) => b.score - a.score).map((a) =>
      `<tr class="${a === game.player ? 'me' : ''} ${a.alive ? '' : 'dead'}"><td>${esc(a.name)}${a.isBot ? ` <small style="color:#777">BOT ${a.diff.level}·${a.pers.label}</small>` : ''}</td><td>${a.kills}</td><td>${a.deaths}</td><td>${a.assists}</td><td>${a.score}</td><td>${a.alive ? a.health + ' HP' : 'eliminado'}</td><td>${a.team === game.player.team ? '$' + a.money : ''}${a.hasBomb && a.team === game.player.team ? ' 💣' : ''}${a.hasKit && a.team === game.player.team ? ' 🔧' : ''}</td></tr>`).join('');
    const tbl = (team, name) => `<div class="${team}"><h4>${name} — ${game.rounds.score[team]}</h4><table><tr><th>Jogador</th><th>E</th><th>M</th><th>A</th><th>Pts</th><th>Status</th><th>$</th></tr>${rows(team)}</table></div>`;
    sb.innerHTML = tbl('atk', 'Terroristas') + tbl('def', 'Contra-Terroristas');
  }

  update(game, dt) {
    const p = game.player, w = p.weapon, s = game.settings.data, r = game.rounds;
    $('hp').textContent = p.health; $('hp').classList.toggle('low', p.health <= 25);
    $('armor').textContent = p.armor;
    $('weapon-name').textContent = w.def.name + (w.def.ammo ? ' · ' + ({ tracer: 'TRAÇANTE', ap: 'PERFURANTE', hp: 'EXPANSIVA', inc: 'INCENDIÁRIA' })[w.def.ammo] : '');
    const melee = w.isMelee;
    const nade = w.def.category === 'grenade';
    $('ammo-mag').textContent = melee ? '—' : nade ? p.grenades.length : w.mag; $('ammo-mag').classList.toggle('low', !melee && w.mag <= w.def.magSize * 0.2);
    $('ammo-res').textContent = melee ? '—' : nade ? 4 : w.reserve;
    const nadeShort = { he: 'HE', flash: 'FLASH', smoke: 'SMOKE', molotov: 'MOLOT', decoy: 'DECOY' };
    // tecla mostrada = tecla real: 1 pistola, 2 principal, 3 faca, 4 granadas, 5 facas de arremesso
    $('inv-slots').innerHTML = [[2, 1], [1, 2], [3, 3]].map(([k, key]) => p.inventory[k] ? `<span class="${p.slot === k ? 'on' : ''}">${key} ${p.inventory[k].def.category === 'melee' ? 'FACA ' + (p.inventory[k].def.short || '') : p.inventory[k].def.name.split(' ')[0]}</span>` : '').join('') +
      (p.grenades.length ? `<span class="${p.slot === 4 ? 'on' : ''}">4 ${p.grenades.map((g) => nadeShort[g]).join(' ')}</span>` : '') +
      (p.throwKnives > 0 ? `<span class="${p.slot === 5 ? 'on' : ''}">5 ✦×${p.throwKnives}</span>` : '');
    const sk = p.alive ? p.streakLevel || 0 : 0, se = $('streak');
    se.style.display = sk ? 'block' : 'none';
    if (sk) se.textContent = (p.furyT > 0 ? `🔪 FÚRIA ${p.furyT.toFixed(1)}s  ` : `🔥 x${sk}  `) + `recarga +${sk * 16}%  recuo −${sk * 17}%  precisão +${sk * 12}%  velocidade +${sk * 7}%`;
    se.classList.toggle('fury', p.furyT > 0);
    // visão embaçada e sangue na tela depois de tomar tiro (e com pouca vida)
    const low = p.alive && p.health < 35 ? (35 - p.health) / 35 : 0;
    this.hurtBlur = Math.max(0, (this.hurtBlur || 0) - dt * 2.2);
    const blur = Math.min(4, this.hurtBlur + low * 1.2);
    const cv = $('game'); const f = blur > 0.05 ? `blur(${blur.toFixed(2)}px) saturate(${(1 - Math.min(0.6, blur * 0.12 + low * 0.3)).toFixed(2)})` : '';
    if (cv.style.filter !== f) cv.style.filter = f;
    this.updateBloodScreen(dt, low);
    $('bomb-icon').style.display = p.hasBomb && p.alive ? 'block' : 'none';
    $('money').textContent = `$ ${p.money}`;
    $('score-atk').textContent = r.score.atk; $('score-def').textContent = r.score.def;
    const alive = game.aliveCount();
    $('alive-atk').textContent = '●'.repeat(alive.atk); $('alive-def').textContent = '●'.repeat(alive.def);
    const t = Math.max(0, Math.ceil(r.timer)), tm = `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
    const bt = Math.max(0, Math.ceil(r.bombTimer));
    $('round-timer').textContent = r.phase === 'freeze' ? `0:${String(t).padStart(2, '0')}` : r.phase === 'live' ? (r.bombPlanted ? `💣 ${bt}` : tm) : '—';
    $('round-timer').classList.toggle('low', r.phase === 'live' && (r.bombPlanted || t <= 10));
    if (game.cfg.mode === 'train') { $('round-timer').textContent = 'TREINO'; $('round-timer').classList.remove('low'); }
    $('round-label').textContent = r.phase === 'freeze' ? `ROUND ${r.round} · PREPARAR` : `ROUND ${r.round}`;
    // recarga
    const rb = $('reload-bar');
    if (w.reloading > 0) { rb.style.display = 'block'; rb.firstElementChild.style.width = (1 - w.reloading / (w.reloadTotal || w.def.reloadTime)) * 100 + '%'; } else rb.style.display = 'none';
    // mensagens
    if (this.msgT > 0) { this.msgT -= dt; if (this.msgT <= 0) { $('center-msg').textContent = ''; $('sub-msg').textContent = ''; } }
    if (this.hitT > 0) { this.hitT -= dt; if (this.hitT <= 0) $('hitmarker').style.opacity = 0; }
    this.vignette = Math.max(0, this.vignette - dt * 0.8); $('damage-vignette').style.opacity = this.vignette;
    $('flash-overlay').style.opacity = Math.max(0, Math.min(1, (game.playerBlind || 0) / 1.6));
    // mira / luneta
    const scoped = p.scoped && p.scopeT > 0.7;
    $('scope').style.display = scoped ? 'block' : 'none'; $('scope').classList.toggle('dot', scoped && w.def.scope?.overlay === 'dot');
    $('crosshair').classList.toggle('locked', !!game.autoAim);
    $('crosshair').classList.toggle('tracking', !!game.trackTarget && !game.autoAim);
    $('crosshair').style.display = scoped || (p.adsT || 0) > 0.4 || !p.alive || (w.def.category === 'sniper') || (game.buyMenu?.isOpen) ? 'none' : 'block';
    const spread = w.currentSpread({ moving: Math.min(1, Math.hypot(p.vx, p.vz) / 5.4), airborne: !p.onGround, crouching: p.crouching, scoped: p.scoped });
    const pxPerRad = innerHeight / 2 / Math.tan(game.camera.fov * Math.PI / 360);
    this.drawCrosshair(s, Math.min(40, spread * pxPerRad));
    // FPS
    this.fpsAcc += dt; this.fpsN++;
    if (this.fpsAcc > 0.5) { this.fpsShown = Math.round(this.fpsN / this.fpsAcc); this.fpsAcc = 0; this.fpsN = 0; }
    $('fps').textContent = s.showFps ? `${this.fpsShown} FPS · ${(1000 / Math.max(1, this.fpsShown)).toFixed(1)} ms` : '';
    this.drawMinimap(game);
    // espectador
    $('spectate').textContent = !p.alive && game.spectating ? `Observando ${game.spectating.name} (${game.spectating.health} HP) · clique para trocar` : '';
  }
}

function esc(s) { return String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }
