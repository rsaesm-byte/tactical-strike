// Lógica pura de uma arma (sem render): munição, cadência, recarga, dispersão e recuo.
// Usada tanto pelo jogador quanto pelos bots — mesmas regras para todos.

import { OPTICS, AMMO } from '../core/config.js';

// troca a mira da arma: a definição ganha "optic" (e "scope" no caso da luneta 8x); o id continua o mesmo
export function attachOptic(w, kind) { w.opticKind = kind; rebuildDef(w); }
export function loadAmmo(w, kind) { w.ammoKind = kind; rebuildDef(w); }
function rebuildDef(w) {
  const base = w.baseDef || w.def; w.baseDef = base;
  const d = { ...base }, o = OPTICS[w.opticKind], a = AMMO[w.ammoKind];
  if (o) { d.optic = w.opticKind; if (o.scope) { d.scope = o.scope; d.spreadUnscoped = Math.max(base.spreadBase * 3, 0.02); } }
  if (a && a.id !== 'fmj') {
    d.ammo = a.id; d.damage = base.damage * a.dmg;
    d.armorPen = Math.min(1, (base.armorPen ?? 0.5) * (a.penMul || 1) + (a.penAdd || 0));
  }
  w.def = d;
}

export class WeaponState {
  constructor(def) {
    this.def = def;
    this.mag = def.magSize;
    this.reserve = def.reserve;
    this.cooldown = 0;      // tempo até o próximo disparo
    this.reloading = 0;     // tempo restante de recarga (0 = não recarregando)
    this.equipping = 0;
    this.shotsFired = 0;    // disparos consecutivos (para padrão de recuo)
    this.spread = def.spreadBase ?? 0;
    this.triggerHeld = false;
    this.sinceShot = 99;
  }

  get isMelee() { return this.def.category === 'melee'; }
  get busy() { return this.reloading > 0 || this.equipping > 0; }

  equip() { this.equipping = this.def.equipTime; this.reloading = 0; this.shotsFired = 0; }

  canFire() {
    if (this.cooldown > 0 || this.busy) return false;
    if (this.isMelee) return true;
    return this.mag > 0;
  }

  // Retorna true se disparou. pressedThisFrame = clique novo (armas semiautomáticas).
  tryFire(pressedThisFrame) {
    if (!this.def.auto && !pressedThisFrame) return false;
    // escopeta: atirar interrompe a recarga cartucho a cartucho
    if (this.def.perShellReload && this.reloading > 0 && this.mag > 0) this.reloading = 0;
    if (!this.canFire()) return false;
    this.cooldown = 60 / this.def.rpm;
    if (!this.isMelee) {
      this.mag--;
      this.shotsFired++;
      this.spread = Math.min(this.def.maxSpread, this.spread + this.def.spreadPerShot);
    }
    this.sinceShot = 0;
    return true;
  }

  // Dispersão atual considerando estado de movimento
  currentSpread({ moving = 0, airborne = false, crouching = false, scoped = false } = {}) {
    const d = this.def;
    if (this.isMelee) return 0;
    let s = this.spread;
    if (d.spreadUnscoped && !scoped) s += d.spreadUnscoped;
    s += (d.spreadMove ?? 0) * moving;
    if (airborne) s += d.spreadJump ?? 0;
    if (crouching) s *= d.spreadCrouch ?? 1;
    return s;
  }

  // Recuo do próximo/último disparo (pitch, yaw) em radianos
  // (recuo geral 1,7x mais forte que antes, com tremida aleatória por tiro)
  recoilKick() {
    const d = this.def, K = 1.7, j = () => (Math.random() * 2 - 1);
    if (d.recoilPattern) {
      const p = d.recoilPattern[Math.min(this.shotsFired - 1, d.recoilPattern.length - 1)];
      return { pitch: p[0] * K * (1 + j() * 0.12), yaw: p[1] * K + j() * p[0] * 0.25 };
    }
    return { pitch: (d.recoil?.pitch ?? 0) * K * (1 + j() * 0.1), yaw: j() * (d.recoil?.yaw ?? 0) * K };
  }

  startReload() {
    if (this.isMelee || this.reloading > 0 || this.equipping > 0) return false;
    if (this.mag >= this.def.magSize || this.reserve <= 0) return false;
    this.reloadTotal = this.def.reloadTime * 0.85 / (this.rateMul || 1); this.reloading = this.reloadTotal;
    this.shotsFired = 0;
    return true;
  }

  update(dt) {
    this.sinceShot += dt;
    if (this.cooldown > 0) this.cooldown = Math.max(0, this.cooldown - dt);
    if (this.equipping > 0) this.equipping = Math.max(0, this.equipping - dt);
    if (this.reloading > 0) {
      this.reloading -= dt;
      if (this.reloading <= 0) {
        this.reloading = 0;
        if (this.def.perShellReload) { // um cartucho por vez; continua até encher
          if (this.reserve > 0 && this.mag < this.def.magSize) { this.mag++; this.reserve--; this.shellsLoaded = (this.shellsLoaded || 0) + 1; }
          if (this.reserve > 0 && this.mag < this.def.magSize) { this.reloadTotal = this.def.reloadTime * 0.85 / (this.rateMul || 1); this.reloading = this.reloadTotal; }
        } else {
          const need = this.def.magSize - this.mag;
          const take = Math.min(need, this.reserve);
          this.mag += take; this.reserve -= take;
        }
      }
    }
    // recuperação da dispersão e reset do padrão quando para de atirar
    const base = this.def.spreadBase ?? 0;
    const rec = this.def.spreadRecover ?? 0.1;
    if (this.sinceShot > 60 / (this.def.rpm || 600) * 1.2) {
      this.spread = Math.max(base, this.spread - (this.def.maxSpread ?? 0.05) * dt / Math.max(0.05, rec) * 0.5);
      if (this.sinceShot > 0.35) this.shotsFired = 0;
    }
  }
}

// Granada na mão (slot 4): mesma interface básica de WeaponState para o resto do jogo.
export class GrenadeWeapon {
  constructor(g) {
    this.def = { id: g.id, name: g.name, category: 'grenade', slot: 4, moveSpeed: 1.0, equipTime: 0.45, grenade: g, magSize: 1, reloadTime: 0, auto: false, rpm: 60 };
    this.mag = 1; this.reserve = 0; this.cooldown = 0; this.reloading = 0; this.equipping = 0; this.shotsFired = 0; this.sinceShot = 99; this.spread = 0;
    this.pinPulled = false; this.throwT = 0;
  }
  get isMelee() { return false; }
  get busy() { return this.equipping > 0 || this.throwT > 0; }
  equip() { this.equipping = this.def.equipTime; this.pinPulled = false; this.throwT = 0; }
  canFire() { return !this.busy && this.mag > 0; }
  tryFire() { return false; }
  currentSpread() { return 0; }
  recoilKick() { return { pitch: 0, yaw: 0 }; }
  startReload() { return false; }
  update(dt) { this.sinceShot += dt; if (this.equipping > 0) this.equipping = Math.max(0, this.equipping - dt); if (this.throwT > 0) this.throwT = Math.max(0, this.throwT - dt); }
}

// Facas de arremesso (slot 5): mag = quantidade que o jogador carrega.
export class ThrowKnifeWeapon {
  constructor(tk, count) {
    this.def = { id: 'tknife', name: tk.name, category: 'throwknife', slot: 5, moveSpeed: 1.0, equipTime: 0.3, magSize: tk.max, reloadTime: 0, auto: false, rpm: tk.rpm, tk, damage: tk.damage };
    this.mag = count; this.reserve = 0; this.cooldown = 0; this.reloading = 0; this.equipping = 0; this.shotsFired = 0; this.sinceShot = 99; this.spread = 0;
  }
  get isMelee() { return false; }
  get busy() { return this.equipping > 0; }
  equip() { this.equipping = this.def.equipTime; }
  canFire() { return !this.busy && this.cooldown <= 0 && this.mag > 0; }
  tryFire(pressed) { if (!pressed || !this.canFire()) return false; this.cooldown = 60 / this.def.rpm; this.mag--; this.sinceShot = 0; return true; }
  currentSpread() { return 0; }
  recoilKick() { return { pitch: 0, yaw: 0 }; }
  startReload() { return false; }
  update(dt) { this.sinceShot += dt; if (this.cooldown > 0) this.cooldown = Math.max(0, this.cooldown - dt); if (this.equipping > 0) this.equipping = Math.max(0, this.equipping - dt); }
}
