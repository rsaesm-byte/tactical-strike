// EconomyManager — regras puras de dinheiro e compra (estilo competitivo). Testável em Node.
import { WEAPONS, GRENADES, ECONOMY, KNIVES, THROW_KNIFE, OPTICS, AMMO } from '../core/config.js';
import { WeaponState, attachOptic, loadAmmo } from '../weapons/weapon_state.js';

export const KIT_PRICE = 400;

export function itemInfo(id) {
  if (WEAPONS[id]) return { type: 'weapon', id, name: WEAPONS[id].name, price: WEAPONS[id].price, def: WEAPONS[id] };
  if (GRENADES[id]) return { type: 'grenade', id, name: GRENADES[id].name, price: GRENADES[id].price, def: GRENADES[id] };
  if (id === 'vest') return { type: 'armor', id, name: 'Colete', price: ECONOMY.vest };
  if (id === 'vestHelmet') return { type: 'armor', id, name: 'Colete + Capacete', price: ECONOMY.vestHelmet };
  if (id === 'kit') return { type: 'kit', id, name: 'Kit de desarme', price: KIT_PRICE };
  if (id.startsWith('ammo:') && AMMO[id.slice(5)]) { const m = AMMO[id.slice(5)]; return { type: 'ammotype', id, name: 'Munição ' + m.name, price: m.price, def: m }; }
  if (id.startsWith('optic:') && OPTICS[id.slice(6)]) { const o = OPTICS[id.slice(6)]; return { type: 'optic', id, name: o.name, price: o.price, def: o }; }
  if (id === 'ammo') return { type: 'ammo', id, name: 'Munição extra', price: 100, def: { desc: 'Enche a reserva da arma principal e da pistola' } };
  if (id === 'tknife') return { type: 'tknife', id, name: THROW_KNIFE.name, price: THROW_KNIFE.price, def: THROW_KNIFE };
  if (id.startsWith('knife:') && KNIVES[id.slice(6)]) { const k = KNIVES[id.slice(6)]; return { type: 'knifeskin', id, name: k.name, price: 0, def: k }; }
  return null;
}

export function grenadeCount(a) { return a.grenades.length; }

// Preço efetivo (capacete só custa a diferença se já tem colete cheio)
export function effectivePrice(a, id) {
  const info = itemInfo(id); if (!info) return Infinity;
  if (id === 'vestHelmet' && a.armor >= 100 && !a.helmet) return ECONOMY.helmetOnly;
  return info.price;
}

// Retorna null se pode comprar, ou o motivo
export function cannotBuy(a, id) {
  const info = itemInfo(id); if (!info) return 'Item inválido';
  if (info.type === 'kit') { if (a.team !== 'def') return 'Só Contra-Terroristas'; if (a.hasKit) return 'Já possui'; }
  if (info.type === 'knifeskin' && a.knifeSkin === info.def.id) return 'Equipada';
  if (info.type === 'ammotype') {
    const ws = [1, 2].map((k) => a.inventory[k]).filter((w) => w && w.def.category !== 'special' && w.def.category !== 'melee');
    if (!ws.length) return 'Sem arma de fogo';
    if (ws.every((w) => (w.ammoKind || 'fmj') === info.def.id)) return 'Já carregada';
  }
  if (info.type === 'optic' && info.def.pistol) {
    const w = a.inventory[2]; if (!w || w.def.category !== 'pistol') return 'Precisa de pistola';
    if (w.def.optic === 'pdot') return 'Já instalada';
  } else if (info.type === 'optic') {
    const w = a.inventory[1]; if (!w) return 'Precisa de arma principal';
    const base = w.baseDef || w.def; if (base.scope || base.category === 'special' || base.category === 'sniper') return 'Esta arma não aceita';
    if ((w.def.optic || null) === info.def.id) return 'Já instalada';
  }
  if (info.type === 'tknife' && a.throwKnives >= THROW_KNIFE.max) return 'Limite de facas';
  if (info.type === 'ammo' && ![1, 2].some((k) => a.inventory[k] && a.inventory[k].reserve < a.inventory[k].def.reserve)) return 'Reserva cheia';
  if (info.type === 'armor') {
    if (id === 'vest' && a.armor >= 100) return 'Já possui';
    if (id === 'vestHelmet' && a.armor >= 100 && a.helmet) return 'Já possui';
  }
  if (info.type === 'grenade') {
    if (a.grenades.length >= ECONOMY.maxGrenades) return 'Limite de granadas';
    if (a.grenades.filter((g) => g === id).length >= info.def.maxEach) return 'Limite deste tipo';
  }
  if (info.type === 'weapon') {
    const cur = a.inventory[info.def.slot];
    if (cur && cur.def.id === id && cur.mag === cur.def.magSize) return 'Já possui';
  }
  if (a.money < effectivePrice(a, id)) return 'Dinheiro insuficiente';
  return null;
}

// Executa a compra. Retorna {ok, reason, dropped} — dropped = arma substituída (vai para o chão).
export function buy(a, id) {
  const reason = cannotBuy(a, id); if (reason) return { ok: false, reason };
  const info = itemInfo(id), price = effectivePrice(a, id);
  a.money -= price;
  let dropped = null;
  if (info.type === 'weapon') {
    const slot = info.def.slot;
    if (a.inventory[slot]) dropped = a.inventory[slot];
    a.inventory[slot] = new WeaponState(info.def);
    a.switchTo(slot);
  } else if (info.type === 'grenade') a.grenades.push(id);
  else if (info.type === 'armor') { a.armor = 100; if (id === 'vestHelmet') a.helmet = true; }
  else if (info.type === 'kit') a.hasKit = true;
  else if (info.type === 'optic') { const k = info.def.pistol ? 2 : 1; attachOptic(a.inventory[k], info.def.id); a.switchTo(k); }
  else if (info.type === 'ammotype') { for (const k of [1, 2]) { const w = a.inventory[k]; if (w && w.def.category !== 'special') { loadAmmo(w, info.def.id); w.reserve = w.def.reserve; } } }
  else if (info.type === 'ammo') { for (const k of [1, 2]) if (a.inventory[k]) a.inventory[k].reserve = a.inventory[k].def.reserve; }
  else if (info.type === 'tknife') { a.throwKnives = Math.min(THROW_KNIFE.max, a.throwKnives + THROW_KNIFE.packSize); a.refreshThrowKnives(); }
  else if (info.type === 'knifeskin') { a.setKnifeSkin(info.def.id); return { ok: true, dropped: null, skin: true }; }
  (a.boughtThisRound ||= []).push(id);
  return { ok: true, dropped };
}

export class EconomyManager {
  constructor(opts = {}) { this.o = { ...ECONOMY, ...opts }; this.lossStreak = { atk: 0, def: 0 }; }
  clamp(a) { a.money = Math.max(0, Math.min(this.o.max, a.money)); }
  startMoney() { return this.o.infinite ? this.o.max : this.o.start; }
  killReward(killer, victim, weaponId) {
    if (killer.team === victim.team) { killer.money -= 300; this.clamp(killer); return -300; }
    const r = (WEAPONS[weaponId] || GRENADES[weaponId] || (weaponId === 'tknife' ? THROW_KNIFE : null))?.killReward ?? 300;
    killer.money += r; this.clamp(killer); return r;
  }
  // fim de round: vencedores ganham; perdedores ganham bônus crescente por derrotas seguidas
  roundEnd(actors, winner, { planted = false } = {}) {
    const loser = winner === 'atk' ? 'def' : 'atk';
    this.lossStreak[winner] = 0; this.lossStreak[loser] = Math.min(4, this.lossStreak[loser] + 1);
    const lossPay = Math.min(this.o.lossMax, this.o.lossBase + this.o.lossStep * (this.lossStreak[loser] - 1));
    const out = {};
    for (const a of actors) {
      let v = a.team === winner ? this.o.winReward : lossPay;
      if (a.team === 'atk' && planted && winner === 'def') v += 800; // bônus de plantar
      if (this.o.infinite) v = this.o.max;
      a.money += v; this.clamp(a); out[a.id] = v;
    }
    return out;
  }
  objectiveReward(a, kind) { const v = kind === 'plant' ? 300 : kind === 'defuse' ? 300 : 0; a.money += v; this.clamp(a); return v; }
}

// Decisão de compra dos bots (pura): retorna lista de ids em ordem de prioridade
export function botShoppingList(bot, { round, teamAvgMoney }) {
  const m = bot.money, prefer = bot.pers?.prefer, side = bot.team, list = [];
  const hasPrimary = !!bot.inventory[1];
  const fullBuy = m >= 3900 || (m >= 3000 && hasPrimary);
  const pistolRound = round === 1 || (round === 13);
  if (pistolRound) {
    if (Math.random() < 0.5) list.push('vest'); else list.push(Math.random() < 0.5 ? 'p9' : 'mpistol', 'flash');
    return list;
  }
  if (!hasPrimary && !fullBuy && teamAvgMoney < 3000 && m < 2500) {
    // economia: pistola melhor ou colete; às vezes força compra com SMG
    if (m >= 1700 && Math.random() < 0.35) list.push('smg_u45', 'vest');
    else if (m >= 700 && Math.random() < 0.5) list.push(Math.random() < 0.6 ? 'magnum' : 'p9');
    if (m >= 1400) list.push('vest');
    return list;
  }
  if (!hasPrimary) {
    if (prefer === 'sniper' && m >= 4750 + 650) list.push('sniper');
    else if (prefer === 'sniper' && m >= 1700) list.push('scout');
    else if (m >= 5200 + 1000 && Math.random() < 0.06) list.push('lmg');
    else if (m >= 2900 + 1000) list.push(side === 'atk' ? (Math.random() < 0.7 ? 'k47' : 'rifle') : (Math.random() < 0.6 ? 'rifle' : Math.random() < 0.5 ? 'g3' : 'k47'));
    else if (m >= 2050 + 650) list.push(Math.random() < 0.5 ? 'f2' : 'smg_k90');
    else if (m >= 1250) list.push(['smg_v9', 'smg_u45', 'shot_s12'][(Math.random() * 3) | 0]);
  }
  list.push('vestHelmet');
  if (side === 'def') list.push('kit');
  const nades = bot.persId === 'suporte' || bot.persId === 'lider' ? ['smoke', 'flash', 'he', 'molotov'] : ['flash', 'he', 'smoke', 'molotov', 'flash'];
  for (const n of nades) list.push(n);
  return list;
}
