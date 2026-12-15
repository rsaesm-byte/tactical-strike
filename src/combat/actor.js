// Actor — dados comuns a jogador e bots (vida, colete, inventário, hitboxes).
import { WEAPONS } from '../core/config.js';
import { WeaponState, GrenadeWeapon, ThrowKnifeWeapon } from '../weapons/weapon_state.js';
import { GRENADES, KNIVES, THROW_KNIFE } from '../core/config.js';
import { raySphere, rayAABB } from '../core/world.js';

let NEXT_ID = 1;

export class Actor {
  constructor({ name, team, isBot }) {
    this.id = NEXT_ID++; this.name = name; this.team = team; this.isBot = isBot;
    this.x = 0; this.y = 0; this.z = 0; this.vx = 0; this.vy = 0; this.vz = 0;
    this.yaw = 0; this.pitch = 0; this.radius = 0.36; this.standHeight = 1.8; this.height = 1.8;
    this.onGround = true; this.crouching = false;
    this.kills = 0; this.deaths = 0; this.assists = 0; this.score = 0; this.headshots = 0;
    this.damageBy = new Map();
    this.money = 800; this.grenades = []; this.grenadeIdx = 0; this.hasKit = false; this.hasBomb = false; this.throwKnives = 0; this.knifeSkin = 'tactical';
    this.inventory = null; this.alive = false;
    this.resetForRound(100, 0, true);
  }

  // Sobreviventes mantêm armas, granadas, colete e kit; quem morreu recomeça com pistola e faca.
  resetForRound(hp, armor = 0, fresh = false) {
    const keep = !fresh && this.alive && this.inventory;
    this.health = hp; this.alive = true;
    this.vx = this.vy = this.vz = 0; this.crouching = false; this.height = this.standHeight;
    this.damageBy.clear(); this.boughtThisRound = [];
    if (!keep) {
      this.inventory = { 1: null, 2: new WeaponState(WEAPONS.pistol), 3: this.makeKnife(), 4: null, 5: null };
      this.grenades = []; this.grenadeIdx = 0; this.hasKit = false; this.armor = armor; this.helmet = false; this.throwKnives = 0;
    }
    this.inventory[3] = this.makeKnife(); this.refreshThrowKnives();
    for (const k of [1, 2, 3]) if (this.inventory[k]) { this.inventory[k].reloading = 0; this.inventory[k].equipping = 0; }
    for (const k of [1, 2]) { const w = this.inventory[k]; if (w && Number.isFinite(w.def.reserve)) w.reserve = w.def.reserve; }
    if (!keep) this.streak = 0;
    this.refreshGrenadeSlot();
    this.slot = this.inventory[1] ? 1 : 2; this.lastSlot = 3;
  }

  // faca: modelo escolhido (cosmético) com as mesmas estatísticas
  makeKnife() { const k = KNIVES[this.knifeSkin] || KNIVES.tactical; return new WeaponState({ ...WEAPONS.knife, name: k.name, skin: k.id }); }
  setKnifeSkin(id) { if (!KNIVES[id]) return; this.knifeSkin = id; this.inventory[3] = this.makeKnife(); if (this.slot === 3) this.inventory[3].equip(); }

  refreshThrowKnives() {
    if (this.throwKnives > 0) { if (this.inventory[5]) this.inventory[5].mag = this.throwKnives; else this.inventory[5] = new ThrowKnifeWeapon(THROW_KNIFE, this.throwKnives); }
    else { this.inventory[5] = null; if (this.slot === 5) this.slot = this.inventory[1] ? 1 : 2; }
  }

  refreshGrenadeSlot() {
    if (this.grenadeIdx >= this.grenades.length) this.grenadeIdx = 0;
    const type = this.grenades[this.grenadeIdx];
    this.inventory[4] = type ? new GrenadeWeapon(GRENADES[type]) : null;
    if (this.slot === 4 && !this.inventory[4]) this.slot = this.inventory[1] ? 1 : 2;
  }

  // tecla 4 repetida alterna entre os tipos de granada
  cycleGrenade() {
    if (!this.grenades.length) return false;
    const types = [...new Set(this.grenades)];
    const cur = this.grenades[this.grenadeIdx];
    const next = types[(types.indexOf(cur) + (this.slot === 4 ? 1 : 0)) % types.length];
    this.grenadeIdx = this.grenades.indexOf(next); this.refreshGrenadeSlot();
    if (this.slot !== 4) this.lastSlot = this.slot;
    this.slot = 4; this.inventory[4].equip(); return true;
  }

  consumeGrenade() {
    this.grenades.splice(this.grenadeIdx, 1); this.refreshGrenadeSlot();
    if (this.inventory[4]) this.inventory[4].equip(); else this.switchTo(this.inventory[1] ? 1 : 2);
  }

  givePrimary(id) { this.inventory[1] = new WeaponState(WEAPONS[id]); this.switchTo(1); }

  get weapon() { return this.inventory[this.slot]; }

  switchTo(slot) {
    if (!this.inventory[slot] || slot === this.slot && this.weapon.equipping <= 0) return false;
    if (slot !== this.slot) this.lastSlot = this.slot;
    this.slot = slot; this.weapon.equip(); return true;
  }

  get eyeY() { return this.y + this.height - 0.12; }

  // hitboxes: cabeça (esfera) + peito/abdômen/pernas (AABB alinhadas)
  hitboxes() {
    const h = this.height, s = h / this.standHeight, r = 0.24;
    const x = this.x, y = this.y, z = this.z;
    return {
      head: { cx: x, cy: y + h - 0.15 * s, cz: z, r: 0.14 },
      chest: { minX: x - r, maxX: x + r, minY: y + 1.12 * s, maxY: y + (h - 0.28 * s), minZ: z - r, maxZ: z + r },
      stomach: { minX: x - r, maxX: x + r, minY: y + 0.82 * s, maxY: y + 1.12 * s, minZ: z - r, maxZ: z + r },
      legs: { minX: x - r * 0.85, maxX: x + r * 0.85, minY: y, maxY: y + 0.82 * s, minZ: z - r * 0.85, maxZ: z + r * 0.85 },
    };
  }

  rayHit(ox, oy, oz, dx, dy, dz, maxT) {
    // teste grosso rápido
    const cx = this.x - ox, cz = this.z - oz, along = cx * dx + cz * dz;
    if (along < -1) return null;
    const hb = this.hitboxes();
    let best = null;
    const th = raySphere(ox, oy, oz, dx, dy, dz, hb.head.cx, hb.head.cy, hb.head.cz, hb.head.r);
    if (th !== null && th < maxT) best = { t: th, zone: 'head' };
    for (const zone of ['chest', 'stomach', 'legs']) {
      const r = rayAABB(ox, oy, oz, dx, dy, dz, hb[zone], best ? best.t : maxT);
      if (r) best = { t: r.t, zone };
    }
    return best;
  }
}
