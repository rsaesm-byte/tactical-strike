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
  headshotToon(team) {
    const cv = $('toon'), ctx = cv.getContext('2d'); cv.style.display = 'block';
    const t0 = performance.now(), dur = 1900, drops = Array.from({ length: 26 }, () => ({ a: -Math.PI * (0.1 + Math.random() * 0.8), v: 2 + Math.random() * 5, r: 3 + Math.random() * 6 }));
    cancelAnimationFrame(this.toonRaf);
    const ct = team === 'def';
    const draw = (now) => {
      const t = (now - t0) / dur; if (t >= 1) { cv.style.display = 'none'; return; }
      const W = 300, H = 300; ctx.clearRect(0, 0, W, H);
      const pop = Math.min(1, t * 6), wob = Math.sin(t * 40) * (1 - Math.min(1, t * 3)) * 0.25;
      const alpha = t > 0.8 ? (1 - t) / 0.2 : 1; ctx.globalAlpha = alpha;
      ctx.save(); ctx.translate(150, 175); ctx.scale(pop, pop); ctx.rotate(wob - Math.min(0.5, t * 2) * 0.6);
      // corpo
      ctx.fillStyle = ct ? '#3e5a80' : '#9b8156'; ctx.beginPath(); ctx.ellipse(0, 70, 55, 40, 0, Math.PI, 0); ctx.fill();
      ctx.fillStyle = ct ? '#2a3442' : '#5a4f37'; ctx.fillRect(-35, 40, 70, 34);
      // cabeça
      ctx.fillStyle = '#e2b48c'; ctx.beginPath(); ctx.arc(0, 0, 45, 0, 7); ctx.fill(); ctx.lineWidth = 4; ctx.strokeStyle = '#2a1a10'; ctx.stroke();
      if (ct) { ctx.fillStyle = '#2b3646'; ctx.beginPath(); ctx.arc(0, -8, 47, Math.PI * 1.05, Math.PI * 1.95); ctx.fill(); ctx.fillStyle = '#111'; ctx.fillRect(-30, -12, 60, 12); }
      else { ctx.fillStyle = '#3b3b33'; ctx.beginPath(); ctx.arc(0, 0, 46, Math.PI * 0.05, Math.PI * 0.95, true); ctx.fill(); ctx.fillStyle = '#e2b48c'; ctx.fillRect(-28, -14, 56, 16); }
      // olhos em X e boca aberta
      ctx.strokeStyle = '#111'; ctx.lineWidth = 4;
      for (const ex of [-15, 15]) { ctx.beginPath(); ctx.moveTo(ex - 6, -12); ctx.lineTo(ex + 6, -2); ctx.moveTo(ex + 6, -12); ctx.lineTo(ex - 6, -2); ctx.stroke(); }
      ctx.fillStyle = '#5a0a0a'; ctx.beginPath(); ctx.ellipse(0, 20, 10, 12 * (0.6 + Math.sin(t * 30) * 0.3), 0, 0, 7); ctx.fill();
      // capacete/boné voando
      ctx.save(); ctx.translate(40 + t * 180, -50 - t * 140 + t * t * 260); ctx.rotate(t * 12);
      ctx.fillStyle = ct ? '#2b3646' : '#6b5d42'; ctx.beginPath(); ctx.arc(0, 0, 26, Math.PI, 0); ctx.fill(); ctx.restore();
      // furo e sangue
      ctx.fillStyle = '#300'; ctx.beginPath(); ctx.arc(-18, -26, 6, 0, 7); ctx.fill();
      for (const d of drops) { const k = t * 60; const x = -18 + Math.cos(d.a) * d.v * k, y = -26 + Math.sin(d.a) * d.v * k + 0.06 * k * k;
        ctx.fillStyle = '#c4141a'; ctx.beginPath(); ctx.ellipse(x, y, d.r, d.r * 1.3, d.a, 0, 7); ctx.fill(); }
      ctx.restore();
      // texto
      ctx.save(); ctx.translate(150, 60); ctx.rotate(-0.12); const s = 1 + Math.sin(t * 20) * 0.06; ctx.scale(s, s);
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
    $('weapon-name').textContent = w.def.name;
    const melee = w.isMelee;
    const nade = w.def.category === 'grenade';
    $('ammo-mag').textContent = melee ? '—' : nade ? p.grenades.length : w.mag; $('ammo-mag').classList.toggle('low', !melee && w.mag <= w.def.magSize * 0.2);
    $('ammo-res').textContent = melee ? '—' : nade ? 4 : w.reserve;
    const nadeShort = { he: 'HE', flash: 'FLASH', smoke: 'SMOKE', molotov: 'MOLOT', decoy: 'DECOY' };
    $('inv-slots').innerHTML = [1, 2, 3].map((k) => p.inventory[k] ? `<span class="${p.slot === k ? 'on' : ''}">${k} ${p.inventory[k].def.category === 'melee' ? 'FACA' : p.inventory[k].def.name.split(' ')[0]}</span>` : '').join('') +
      (p.grenades.length ? `<span class="${p.slot === 4 ? 'on' : ''}">4 ${p.grenades.map((g) => nadeShort[g]).join(' ')}</span>` : '');
    $('bomb-icon').style.display = p.hasBomb && p.alive ? 'block' : 'none';
    $('money').textContent = `$ ${p.money}`;
    $('score-atk').textContent = r.score.atk; $('score-def').textContent = r.score.def;
    const alive = game.aliveCount();
    $('alive-atk').textContent = '●'.repeat(alive.atk); $('alive-def').textContent = '●'.repeat(alive.def);
    const t = Math.max(0, Math.ceil(r.timer)), tm = `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
    const bt = Math.max(0, Math.ceil(r.bombTimer));
    $('round-timer').textContent = r.phase === 'freeze' ? `0:${String(t).padStart(2, '0')}` : r.phase === 'live' ? (r.bombPlanted ? `💣 ${bt}` : tm) : '—';
    $('round-timer').classList.toggle('low', r.phase === 'live' && (r.bombPlanted || t <= 10));
    $('round-label').textContent = r.phase === 'freeze' ? `ROUND ${r.round} · PREPARAR` : `ROUND ${r.round}`;
    // recarga
    const rb = $('reload-bar');
    if (w.reloading > 0) { rb.style.display = 'block'; rb.firstElementChild.style.width = (1 - w.reloading / w.def.reloadTime) * 100 + '%'; } else rb.style.display = 'none';
    // mensagens
    if (this.msgT > 0) { this.msgT -= dt; if (this.msgT <= 0) { $('center-msg').textContent = ''; $('sub-msg').textContent = ''; } }
    if (this.hitT > 0) { this.hitT -= dt; if (this.hitT <= 0) $('hitmarker').style.opacity = 0; }
    this.vignette = Math.max(0, this.vignette - dt * 0.8); $('damage-vignette').style.opacity = this.vignette;
    $('flash-overlay').style.opacity = Math.max(0, Math.min(1, (game.playerBlind || 0) / 1.6));
    // mira / luneta
    const scoped = p.scoped && p.scopeT > 0.7;
    $('scope').style.display = scoped ? 'block' : 'none'; $('scope').classList.toggle('dot', scoped && w.def.scope?.overlay === 'dot');
    $('crosshair').style.display = scoped || !p.alive || (w.def.category === 'sniper') || (game.buyMenu?.isOpen) ? 'none' : 'block';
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
