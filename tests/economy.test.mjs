// Testes de economia, compra, granadas (lógica pura) e regras da bomba.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Actor } from '../src/combat/actor.js';
import { EconomyManager, buy, cannotBuy, botShoppingList } from '../src/combat/economy.js';
import { RoundManager } from '../src/core/round_manager.js';
import { WEAPONS, GRENADES, BUY_MENU, ECONOMY, THROW_KNIFE } from '../src/core/config.js';
import { solveThrowPitch, segPointDist } from '../src/weapons/grenades.js';
import { WeaponState } from '../src/weapons/weapon_state.js';

const mk = (team = 'atk', money = 800) => { const a = new Actor({ name: 't', team, isBot: false }); a.money = money; return a; };

test('arsenal: todas as armas do menu existem com preço, dano e som', () => {
  for (const c of BUY_MENU) for (const id of c.items) {
    if (['vest', 'vestHelmet', 'tknife', 'ammo'].includes(id) || GRENADES[id] || id.startsWith('knife:') || id.startsWith('optic:') || id.startsWith('ammo')) continue;
    const w = WEAPONS[id]; assert.ok(w, id); assert.ok(w.price > 0 && w.damage > 0 && w.rpm > 0 && (w.sound || w.silent) && w.model, id);
  }
  const cats = new Set(Object.values(WEAPONS).map((w) => w.category));
  for (const c of ['pistol', 'smg', 'shotgun', 'rifle', 'sniper', 'heavy', 'melee', 'special']) assert.ok(cats.has(c), c);
});

test('compra: desconta dinheiro, recusa sem saldo e respeita limites', () => {
  const a = mk('atk', 800);
  assert.equal(cannotBuy(a, 'k47'), 'Dinheiro insuficiente');
  assert.ok(buy(a, 'p9').ok); assert.equal(a.money, 500); assert.equal(a.inventory[2].def.id, 'p9');
  a.money = 16000;
  assert.ok(buy(a, 'k47').ok); assert.equal(a.inventory[1].def.id, 'k47'); assert.equal(a.money, 16000 - 2700);
  assert.ok(buy(a, 'flash').ok && buy(a, 'flash').ok); assert.equal(cannotBuy(a, 'flash'), 'Limite deste tipo');
  assert.ok(buy(a, 'he').ok && buy(a, 'smoke').ok); assert.equal(cannotBuy(a, 'molotov'), 'Limite de granadas');
  assert.ok(buy(a, 'vestHelmet').ok); assert.equal(a.armor, 100); assert.ok(a.helmet);
  assert.equal(cannotBuy(a, 'kit'), 'Só Contra-Terroristas');
  const ct = mk('def', 1000); assert.ok(buy(ct, 'kit').ok); assert.ok(ct.hasKit);
});

test('compra de arma no mesmo slot devolve a anterior para cair no chão', () => {
  const a = mk('atk', 16000); buy(a, 'smg_v9'); const r = buy(a, 'rifle'); assert.equal(r.dropped.def.id, 'smg_v9');
});

test('economia: recompensas por eliminação, vitória, derrota crescente e teto', () => {
  const e = new EconomyManager(), a = mk('atk', 800), b = mk('def', 800);
  assert.equal(e.killReward(a, b, 'smg_v9'), 600); assert.equal(e.killReward(a, b, 'knife'), 1500); assert.equal(e.killReward(a, b, 'sniper'), 100);
  const before = b.money; const p1 = e.roundEnd([a, b], 'atk'); assert.equal(p1[b.id], 1400); assert.equal(b.money, before + 1400);
  const p2 = e.roundEnd([a, b], 'atk'); assert.equal(p2[b.id], 1900);
  for (let i = 0; i < 6; i++) e.roundEnd([a, b], 'atk'); assert.ok(a.money <= ECONOMY.max);
  const p3 = e.roundEnd([a, b], 'def', { planted: true }); assert.equal(p3[a.id], ECONOMY.lossBase + 800);
});

test('sobreviventes mantêm armas e colete; mortos recomeçam', () => {
  const a = mk('atk', 16000); buy(a, 'k47'); buy(a, 'vest'); buy(a, 'he');
  a.resetForRound(100, 0); assert.equal(a.inventory[1].def.id, 'k47'); assert.equal(a.armor, 100); assert.deepEqual(a.grenades, ['he']);
  a.alive = false; a.resetForRound(100, 0); assert.equal(a.inventory[1], null); assert.equal(a.armor, 0); assert.equal(a.grenades.length, 0);
});

test('granadas: troca com tecla 4 e consumo', () => {
  const a = mk('atk', 16000); buy(a, 'he'); buy(a, 'flash'); buy(a, 'smoke');
  assert.ok(a.cycleGrenade()); const t1 = a.weapon.def.id; assert.ok(a.cycleGrenade()); assert.notEqual(a.weapon.def.id, t1);
  a.consumeGrenade(); assert.equal(a.grenades.length, 2);
});

test('bots compram de acordo com o dinheiro', () => {
  const b = mk('def', 800); b.pers = { prefer: 'rifle' }; b.persId = 'equilibrado';
  const rich = mk('def', 9000); rich.pers = { prefer: 'rifle' }; rich.persId = 'equilibrado';
  const l1 = botShoppingList(rich, { round: 3, teamAvgMoney: 9000 });
  assert.ok(l1.some((id) => WEAPONS[id]?.slot === 1)); assert.ok(l1.includes('vestHelmet')); assert.ok(l1.includes('kit'));
  const l2 = botShoppingList(b, { round: 1, teamAvgMoney: 800 }); assert.ok(!l2.some((id) => WEAPONS[id]?.slot === 1));
});

test('escopeta recarrega cartucho a cartucho e atirar interrompe', () => {
  const w = new WeaponState(WEAPONS.shot_s12); w.mag = 3; w.startReload(); w.update(0.51); assert.equal(w.mag, 4); assert.ok(w.reloading > 0);
  assert.ok(w.tryFire(true)); assert.equal(w.reloading, 0);
});

test('bomba: plantada para o relógio; explode, é desarmada ou CT eliminados', () => {
  const mkR = () => { const r = new RoundManager({ roundsToWin: 3, freezeTime: 0.1, roundTime: 30, bomb: true, bombTime: 40 }); const ev = []; r.on('roundEnd', (e) => ev.push(e)); r.startMatch(); r.update(0.2, { atk: 5, def: 5 }); return [r, ev]; };
  let [r, ev] = mkR(); assert.ok(r.plantBomb()); r.update(35, { atk: 0, def: 5 }); assert.equal(ev.length, 0, 'TR mortos não encerram com bomba plantada');
  r.update(6, { atk: 0, def: 5 }); assert.equal(ev[0].winner, 'atk'); assert.equal(ev[0].kind, 'explode');
  [r, ev] = mkR(); r.plantBomb(); r.defuseBomb(); assert.equal(ev[0].winner, 'def'); assert.equal(ev[0].kind, 'defuse');
  [r, ev] = mkR(); r.update(31, { atk: 5, def: 5 }); assert.equal(ev[0].winner, 'def'); assert.match(ev[0].reason, /não foi plantada/);
});

test('arremesso: ângulo resolve o alcance e fumaça bloqueia segmento', () => {
  const v = 15, th = solveThrowPitch(15, 0, v); const range = v * v * Math.sin(2 * th) / 9.8; assert.ok(Math.abs(range - 15) < 0.05);
  assert.ok(segPointDist(0, 1, 0, 10, 1, 0, 5, 1, 1) < 1.01);
});

test('facas: modelo escolhido é grátis e mantém estatísticas; arremesso compra 3 e respeita limite', () => {
  const a = mk('atk', 800);
  const r = buy(a, 'knife:karambit'); assert.ok(r.ok); assert.equal(a.money, 800); assert.equal(a.knifeSkin, 'karambit');
  assert.equal(a.inventory[3].def.skin, 'karambit'); assert.equal(a.inventory[3].def.damage, WEAPONS.knife.damage);
  assert.equal(cannotBuy(a, 'knife:karambit'), 'Equipada');
  assert.ok(buy(a, 'tknife').ok); assert.equal(a.throwKnives, 3); assert.equal(a.inventory[5].mag, 3); assert.equal(a.money, 500);
  a.money = 5000; assert.ok(buy(a, 'tknife').ok); assert.equal(a.throwKnives, 5); assert.equal(cannotBuy(a, 'tknife'), 'Limite de facas');
  assert.ok(a.inventory[5].tryFire(true)); assert.equal(a.inventory[5].mag, 4);
  a.alive = false; a.resetForRound(100, 0); assert.equal(a.knifeSkin, 'karambit', 'modelo da faca é mantido'); assert.equal(a.throwKnives, 0);
});

test('especiais: arco silencioso com puxada, besta automática, lança-granadas com raio', () => {
  const b = WEAPONS.bow, x = WEAPONS.xbow, g = WEAPONS.gl;
  assert.ok(b.projectile === 'arrow' && b.silent && b.speedMin < b.speedMax && b.draw > 0 && b.magSize === 1);
  assert.ok(x.projectile === 'bolt' && x.auto && x.magSize >= 5);
  assert.ok(g.projectile === 'gl' && g.radius > 3 && g.magSize === 6);
  assert.ok(BUY_MENU.find((c) => c.id === 'specials').items.length === 3);
});

test('munição extra enche a reserva; faca de arremesso mata com 1 acerto', async () => {
  const { Actor } = await import('../src/combat/actor.js');
  const a = new Actor({ name: 't', team: 'atk' }); a.money = 1000; a.resetForRound(100, 0, true);
  const pist = a.inventory[2]; pist.reserve = 3;
  assert.equal(buy(a, 'ammo').ok, true); assert.equal(pist.reserve, pist.def.reserve);
  assert.ok(buy(a, 'ammo').ok === false);
  assert.ok(THROW_KNIFE.damage >= 200);
});

test('miras: instala na arma principal, cobra, troca e recusa em sniper', async () => {
  const { OPTICS } = await import('../src/core/config.js');
  const a = new Actor({ name: 't', team: 'atk' }); a.money = 5000; a.resetForRound(100, 0, true);
  assert.equal(cannotBuy(a, 'optic:reddot'), 'Precisa de arma principal');
  buy(a, 'k47'); const m0 = a.money;
  assert.equal(buy(a, 'optic:acog').ok, true); assert.equal(a.inventory[1].def.optic, 'acog'); assert.equal(m0 - a.money, OPTICS.acog.price);
  assert.equal(a.inventory[1].def.id, 'k47');
  assert.equal(cannotBuy(a, 'optic:acog'), 'Já instalada');
  buy(a, 'optic:scope8'); assert.ok(a.inventory[1].def.scope && a.inventory[1].def.optic === 'scope8');
  buy(a, 'optic:reddot'); assert.ok(!a.inventory[1].def.scope && a.inventory[1].def.optic === 'reddot');
  a.money = 9000; buy(a, 'sniper'); assert.equal(cannotBuy(a, 'optic:holo'), 'Esta arma não aceita');
});

test('munição: tipos mudam dano/penetração, valem para as duas armas; red dot de pistola', async () => {
  const { AMMO } = await import('../src/core/config.js');
  const a = new Actor({ name: 't', team: 'atk' }); a.money = 9000; a.resetForRound(100, 0, true);
  buy(a, 'k47'); const base = a.inventory[1].def.damage, pen = a.inventory[1].def.armorPen;
  assert.equal(buy(a, 'ammo:hp').ok, true);
  assert.equal(a.inventory[1].def.ammo, 'hp'); assert.equal(a.inventory[2].def.ammo, 'hp');
  assert.ok(Math.abs(a.inventory[1].def.damage - base * AMMO.hp.dmg) < 1e-9 && a.inventory[1].def.armorPen < pen);
  assert.equal(cannotBuy(a, 'ammo:hp'), 'Já carregada');
  buy(a, 'ammo:ap'); assert.ok(a.inventory[1].def.armorPen > pen);
  buy(a, 'optic:holo'); assert.equal(a.inventory[1].def.optic, 'holo'); assert.equal(a.inventory[1].def.ammo, 'ap'); // mira e munição juntas
  buy(a, 'ammo:fmj'); assert.equal(a.inventory[1].def.damage, base); assert.equal(a.inventory[1].def.optic, 'holo');
  assert.equal(buy(a, 'optic:pdot').ok, true); assert.equal(a.inventory[2].def.optic, 'pdot'); assert.equal(a.slot, 2);
});
