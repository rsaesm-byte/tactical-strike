// Testes headless (Node) dos sistemas puros: colisão, raycast, armas, dano, navegação, rounds, persistência.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { World, AABB } from '../src/core/world.js';
import { WeaponState } from '../src/weapons/weapon_state.js';
import { WEAPONS, DIFFICULTIES, PERSONALITIES } from '../src/core/config.js';
import { computeDamage, applyDamage } from '../src/combat/damage.js';
import { NavGrid } from '../src/ai/navgrid.js';
import { RoundManager } from '../src/core/round_manager.js';
import { SettingsManager, StatisticsManager, DEFAULT_SETTINGS } from '../src/settings/settings.js';
import { defineDesertCompound } from '../src/maps/desert_compound.js';
import { Actor } from '../src/combat/actor.js';

const memStore = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), m }; };
function mapWorld() {
  const def = defineDesertCompound(), w = new World();
  w.bounds = { ...def.bounds }; for (const b of def.solids) w.add(b); return { def, w };
}

test('colisão: corpo não atravessa parede', () => {
  const w = new World(); w.add(new AABB(2, 0, -5, 3, 3, 5));
  const body = { x: 0, y: 0, z: 0, vx: 10, vy: 0, vz: 0, radius: 0.36, height: 1.8, onGround: true };
  for (let i = 0; i < 120; i++) w.moveBody(body, 1 / 60);
  assert.ok(body.x < 2 - 0.35, `x=${body.x}`);
});

test('colisão: sobe degrau baixo e é bloqueado por caixa alta', () => {
  const w = new World(); w.add(new AABB(1, 0, -1, 2, 0.3, 1)); w.add(new AABB(4, 0, -1, 5, 1.1, 1));
  const body = { x: 0, y: 0, z: 0, vx: 4, vy: 0, vz: 0, radius: 0.36, height: 1.8, onGround: true };
  for (let i = 0; i < 40; i++) { body.vy -= 16 / 60; w.moveBody(body, 1 / 60, 0.42); body.vx = 4; }
  assert.ok(body.x > 1.5, 'passou pelo degrau');
  for (let i = 0; i < 120; i++) { body.vy -= 16 / 60; w.moveBody(body, 1 / 60, 0.42); body.vx = 4; }
  assert.ok(body.x < 4 - 0.35, 'parou na caixa alta');
});

test('gravidade e chão: corpo pousa em y=0 e sobre caixa', () => {
  const w = new World(); w.add(new AABB(-1, 0, -1, 1, 1, 1));
  const b = { x: 0, y: 3, z: 0, vx: 0, vy: 0, vz: 0, radius: 0.3, height: 1.8, onGround: false };
  for (let i = 0; i < 120; i++) { b.vy -= 16 / 60; w.moveBody(b, 1 / 60); }
  assert.ok(Math.abs(b.y - 1) < 0.01 && b.onGround, `y=${b.y}`);
});

test('raycast: acerta a face certa com normal correta', () => {
  const w = new World(); w.add(new AABB(5, 0, -1, 6, 2, 1, 'metal'));
  const h = w.raycast(0, 1, 0, 1, 0, 0, 50);
  assert.equal(h.material, 'metal'); assert.ok(Math.abs(h.t - 5) < 1e-6); assert.equal(h.nx, -1);
  assert.equal(w.lineOfSight(0, 1, 0, 10, 1, 0), false);
  assert.equal(w.lineOfSight(0, 1, 3, 10, 1, 3), true);
  const g = w.raycast(0, 2, 0, 0, -1, 0, 10); assert.equal(g.material, 'sand'); assert.ok(Math.abs(g.t - 2) < 1e-6);
});

test('arma: cadência, munição, recarga e reserva', () => {
  const w = new WeaponState(WEAPONS.rifle);
  assert.equal(w.mag, 30);
  assert.ok(w.tryFire(true)); assert.equal(w.mag, 29);
  assert.ok(!w.tryFire(false), 'cooldown impede disparo imediato');
  w.update(0.11); assert.ok(w.tryFire(false), 'automática dispara segurando');
  for (let i = 0; i < 100; i++) { w.update(0.1); w.tryFire(false); }
  assert.equal(w.mag, 0); assert.ok(!w.tryFire(true));
  assert.ok(w.startReload());
  w.update(WEAPONS.rifle.reloadTime + 0.01);
  assert.equal(w.mag, 30); assert.equal(w.reserve, 60);
});

test('arma: semiautomática exige novo clique; recarga não ultrapassa reserva', () => {
  const w = new WeaponState(WEAPONS.pistol);
  assert.ok(w.tryFire(true)); w.update(1); assert.ok(!w.tryFire(false)); assert.ok(w.tryFire(true));
  w.reserve = 3; w.mag = 0; w.startReload(); w.update(5); assert.equal(w.mag, 3); assert.equal(w.reserve, 0);
  assert.ok(!w.startReload(), 'sem reserva não recarrega');
});

test('arma: dispersão aumenta com disparos e movimento, e recupera', () => {
  const w = new WeaponState(WEAPONS.rifle);
  const s0 = w.currentSpread();
  for (let i = 0; i < 5; i++) { w.tryFire(true); w.update(0.1); }
  assert.ok(w.currentSpread() > s0);
  assert.ok(w.currentSpread({ moving: 1 }) > w.currentSpread());
  for (let i = 0; i < 50; i++) w.update(0.1);
  assert.ok(Math.abs(w.currentSpread() - s0) < 1e-6);
  const sn = new WeaponState(WEAPONS.sniper);
  assert.ok(sn.currentSpread({ scoped: true }) < sn.currentSpread({ scoped: false }) / 10, 'luneta é muito mais precisa');
});

test('dano: cabeça > peito > pernas, colete reduz, queda por distância', () => {
  const t = () => ({ health: 100, armor: 0, helmet: false, alive: true });
  const r = WEAPONS.rifle;
  const head = computeDamage(r, 'head', 10, t()).health, chest = computeDamage(r, 'chest', 10, t()).health, legs = computeDamage(r, 'legs', 10, t()).health;
  assert.ok(head > chest && chest > legs);
  const armored = computeDamage(r, 'chest', 10, { ...t(), armor: 100 });
  assert.ok(armored.health < chest && armored.armor > 0);
  assert.ok(computeDamage(WEAPONS.pistol, 'chest', 50, t()).health < computeDamage(WEAPONS.pistol, 'chest', 5, t()).health);
  const target = t(); const k = applyDamage(target, { health: 150, armor: 0 });
  assert.ok(k.killed && !target.alive && target.health === 0 && k.dealt === 100);
  assert.equal(applyDamage(target, { health: 10, armor: 0 }).dealt, 0, 'morto não recebe dano');
});

test('sniper elimina com um tiro no peito sem colete; fuzil precisa de vários', () => {
  const t = { health: 100, armor: 0, helmet: false, alive: true };
  assert.ok(computeDamage(WEAPONS.sniper, 'chest', 30, t).health >= 100);
  assert.ok(computeDamage(WEAPONS.rifle, 'chest', 30, t).health < 50);
});

test('hitbox: raio na altura da cabeça acerta zona head', () => {
  const a = new Actor({ name: 'x', team: 'def', isBot: true }); a.x = 10; a.z = 0;
  const h = a.rayHit(0, a.y + a.height - 0.15, 0, 1, 0, 0, 100); assert.equal(h.zone, 'head');
  const c = a.rayHit(0, 1.3, 0, 1, 0, 0, 100); assert.equal(c.zone, 'chest');
  const l = a.rayHit(0, 0.4, 0, 1, 0, 0, 100); assert.equal(l.zone, 'legs');
  assert.equal(a.rayHit(0, 1.3, 2, 1, 0, 0, 100), null);
});

test('navegação: existe caminho entre os spawns e por todos os pontos estratégicos', () => {
  const { def, w } = mapWorld(); const nav = new NavGrid(w);
  for (const [ax, az] of def.spawns.atk.slice(0, 3)) for (const [bx, bz] of def.spawns.def.slice(0, 3)) assert.ok(nav.findPath(ax, az, bx, bz), `sem caminho ${ax},${az} -> ${bx},${bz}`);
  for (const wp of def.waypoints) assert.ok(nav.findPath(-40, 0, wp.x, wp.z), `waypoint inalcançável: ${wp.name}`);
  for (const [x, z] of [...def.spawns.atk, ...def.spawns.def]) assert.ok(nav.walkableWorld(x, z), `spawn bloqueado ${x},${z}`);
});

test('navegação: caminho não atravessa obstáculos (verificado com colisão)', () => {
  const { w } = mapWorld(); const nav = new NavGrid(w);
  const path = nav.findPath(-40, 0, 40, 0);
  let prev = [-40, 0];
  for (const p of path) {
    const steps = Math.ceil(Math.hypot(p[0] - prev[0], p[1] - prev[1]) / 0.2);
    for (let i = 0; i <= steps; i++) {
      const x = prev[0] + (p[0] - prev[0]) * i / steps, z = prev[1] + (p[1] - prev[1]) * i / steps;
      assert.ok(w.fits(x, 0, z, 0.3, 1.8), `ponto do caminho dentro de obstáculo: ${x.toFixed(2)},${z.toFixed(2)}`);
    }
    prev = p;
  }
});

test('mapa: spawns livres e dentro dos limites', () => {
  const { def, w } = mapWorld();
  for (const [x, z] of [...def.spawns.atk, ...def.spawns.def]) {
    assert.ok(w.fits(x, 0, z, 0.36, 1.8)); assert.ok(x > def.bounds.minX && x < def.bounds.maxX);
  }
});

test('rounds: eliminação, tempo esgotado e fim da partida', () => {
  const r = new RoundManager({ roundsToWin: 2, freezeTime: 1, roundTime: 10, roundEndDelay: 1 });
  const ev = []; r.on('roundEnd', (e) => ev.push(e)); let over = null; r.on('matchOver', (e) => { over = e; });
  r.startMatch(); assert.equal(r.phase, 'freeze');
  r.update(1.01, { atk: 5, def: 5 }); assert.equal(r.phase, 'live');
  r.update(0.1, { atk: 3, def: 0 }); assert.equal(ev[0].winner, 'atk');
  r.update(1.01, { atk: 5, def: 5 }); assert.equal(r.round, 2);
  r.update(1.01, { atk: 5, def: 5 }); r.update(10.1, { atk: 5, def: 5 }); assert.equal(ev[1].winner, 'def'); assert.equal(ev[1].reason, 'Tempo esgotado');
  r.update(1.01, { atk: 5, def: 5 }); r.update(1.01, { atk: 5, def: 5 }); r.update(0.1, { atk: 0, def: 2 });
  r.update(1.01, { atk: 0, def: 2 }); assert.equal(r.phase, 'over'); assert.equal(over.winner, 'def'); assert.deepEqual(over.score, { atk: 1, def: 2 });
});

test('dificuldades: 7 níveis monotônicos', () => {
  assert.equal(DIFFICULTIES.length, 7);
  for (let i = 1; i < 7; i++) {
    assert.ok(DIFFICULTIES[i].reaction < DIFFICULTIES[i - 1].reaction);
    assert.ok(DIFFICULTIES[i].aimError < DIFFICULTIES[i - 1].aimError);
    assert.ok(DIFFICULTIES[i].mistakes < DIFFICULTIES[i - 1].mistakes);
  }
  assert.ok(Object.keys(PERSONALITIES).length >= 7);
});

test('configurações: salvam, recarregam e mesclam com padrões novos', () => {
  const st = memStore(); const s = new SettingsManager(st);
  s.set('sensitivity', 2.5); s.set('crosshair.color', '#ff0000'); s.set('bindings.reload', 'KeyT');
  const s2 = new SettingsManager(st);
  assert.equal(s2.data.sensitivity, 2.5); assert.equal(s2.data.crosshair.color, '#ff0000'); assert.equal(s2.data.bindings.reload, 'KeyT');
  assert.equal(s2.data.crosshair.size, DEFAULT_SETTINGS.crosshair.size);
  st.setItem('ts_settings_v1', '{corrompido'); const s3 = new SettingsManager(st); assert.equal(s3.data.sensitivity, DEFAULT_SETTINGS.sensitivity);
});

test('estatísticas: persistem e calculam sequência de vitórias', () => {
  const st = memStore(); const s = new StatisticsManager(st);
  s.recordShot('rifle'); s.recordHit('rifle', true); s.recordKill('rifle');
  s.recordMatch({ won: true, kills: 5, deaths: 2, assists: 1, difficulty: 3, rounds: 6, roundsWon: 5, time: 300, score: '5-1' });
  s.recordMatch({ won: true, kills: 9, deaths: 2, assists: 0, difficulty: 3, rounds: 6, roundsWon: 5, time: 300, score: '5-1' });
  const s2 = new StatisticsManager(st);
  assert.equal(s2.data.matches, 2); assert.equal(s2.data.bestWinStreak, 2); assert.equal(s2.data.bestKillsInMatch, 9);
  assert.equal(s2.data.weapons.rifle.headshots, 1); assert.equal(s2.data.history.length, 2);
});
