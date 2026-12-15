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
    for (const a of game.actors) {
      if (!a.alive) continue;
      const ally = a.team === me.team;
      if (!ally) { const r = bb.reports.get(a); if (!r || game.time - r.t > 1.5) continue; }
      const [x, z] = P(a.x, a.z);
      ctx.fillStyle = a === me ? '#fff' : ally ? (a.team === 'atk' ? '#e9a24c' : '#66a6ee') : '#ff4b3a';
      if (a === me) {
        ctx.save(); ctx.translate(x, z); ctx.rotate(-a.yaw); ctx.beginPath(); ctx.moveTo(0, -6); ctx.lineTo(4, 4); ctx.lineTo(-4, 4); ctx.closePath(); ctx.fill(); ctx.restore();
      } else { ctx.beginPath(); ctx.arc(x, z, 3, 0, 7); ctx.fill(); }
    }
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

  showBuy(v, current) {
    $('buy-menu').style.display = v ? 'block' : 'none';
    document.querySelectorAll('[data-buy]').forEach((b) => b.classList.toggle('on', b.dataset.buy === current));
  }

  scoreboard(game, show) {
    const sb = $('scoreboard'); sb.style.display = show ? 'block' : 'none'; if (!show) return;
    const rows = (team) => game.actors.filter((a) => a.team === team).sort((a, b) => b.score - a.score).map((a) =>
      `<tr class="${a === game.player ? 'me' : ''} ${a.alive ? '' : 'dead'}"><td>${esc(a.name)}${a.isBot ? ` <small style="color:#777">BOT ${a.diff.level}·${a.pers.label}</small>` : ''}</td><td>${a.kills}</td><td>${a.deaths}</td><td>${a.assists}</td><td>${a.score}</td><td>${a.alive ? (a.isBot ? '' : '') + a.health + ' HP' : 'eliminado'}</td></tr>`).join('');
    const tbl = (team, name) => `<div class="${team}"><h4>${name} — ${game.rounds.score[team]}</h4><table><tr><th>Jogador</th><th>E</th><th>M</th><th>A</th><th>Pts</th><th>Status</th></tr>${rows(team)}</table></div>`;
    sb.innerHTML = tbl('atk', 'Atacantes') + tbl('def', 'Defensores');
  }

  update(game, dt) {
    const p = game.player, w = p.weapon, s = game.settings.data, r = game.rounds;
    $('hp').textContent = p.health; $('hp').classList.toggle('low', p.health <= 25);
    $('armor').textContent = p.armor;
    $('weapon-name').textContent = w.def.name;
    const melee = w.isMelee;
    $('ammo-mag').textContent = melee ? '—' : w.mag; $('ammo-mag').classList.toggle('low', !melee && w.mag <= w.def.magSize * 0.2);
    $('ammo-res').textContent = melee ? '—' : w.reserve;
    $('inv-slots').innerHTML = [1, 2, 3].map((k) => p.inventory[k] ? `<span class="${p.slot === k ? 'on' : ''}">${k} ${p.inventory[k].def.category === 'melee' ? 'FACA' : p.inventory[k].def.name.split(' ')[0]}</span>` : '').join('');
    $('score-atk').textContent = r.score.atk; $('score-def').textContent = r.score.def;
    const alive = game.aliveCount();
    $('alive-atk').textContent = '●'.repeat(alive.atk); $('alive-def').textContent = '●'.repeat(alive.def);
    const t = Math.max(0, Math.ceil(r.timer)), tm = `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
    $('round-timer').textContent = r.phase === 'freeze' ? `0:${String(t).padStart(2, '0')}` : r.phase === 'live' ? tm : '—';
    $('round-timer').classList.toggle('low', r.phase === 'live' && t <= 10);
    $('round-label').textContent = r.phase === 'freeze' ? `ROUND ${r.round} · PREPARAR` : `ROUND ${r.round}`;
    // recarga
    const rb = $('reload-bar');
    if (w.reloading > 0) { rb.style.display = 'block'; rb.firstElementChild.style.width = (1 - w.reloading / w.def.reloadTime) * 100 + '%'; } else rb.style.display = 'none';
    // mensagens
    if (this.msgT > 0) { this.msgT -= dt; if (this.msgT <= 0) { $('center-msg').textContent = ''; $('sub-msg').textContent = ''; } }
    if (this.hitT > 0) { this.hitT -= dt; if (this.hitT <= 0) $('hitmarker').style.opacity = 0; }
    this.vignette = Math.max(0, this.vignette - dt * 0.8); $('damage-vignette').style.opacity = this.vignette;
    $('flash-overlay').style.opacity = Math.max(0, Math.min(1, game.playerBlind || 0));
    // mira / luneta
    const scoped = p.scoped && p.scopeT > 0.7;
    $('scope').style.display = scoped ? 'block' : 'none';
    $('crosshair').style.display = scoped || !p.alive || (w.def.category === 'sniper') ? 'none' : 'block';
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
