// Actor — dados comuns a jogador e bots (vida, colete, inventário, hitboxes).
import { WEAPONS } from '../core/config.js';
import { WeaponState } from '../weapons/weapon_state.js';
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
    this.resetForRound(100, 100);
  }

  resetForRound(hp, armor) {
    this.health = hp; this.armor = armor; this.helmet = armor > 0; this.alive = true;
    this.vx = this.vy = this.vz = 0; this.crouching = false; this.height = this.standHeight;
    this.damageBy.clear();
    this.inventory = { 1: null, 2: new WeaponState(WEAPONS.pistol), 3: new WeaponState(WEAPONS.knife) };
    this.slot = 2; this.lastSlot = 3;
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
