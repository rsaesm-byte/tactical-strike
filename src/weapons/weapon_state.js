// Lógica pura de uma arma (sem render): munição, cadência, recarga, dispersão e recuo.
// Usada tanto pelo jogador quanto pelos bots — mesmas regras para todos.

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
  recoilKick() {
    const d = this.def;
    if (d.recoilPattern) {
      const p = d.recoilPattern[Math.min(this.shotsFired - 1, d.recoilPattern.length - 1)];
      return { pitch: p[0], yaw: p[1] };
    }
    return { pitch: d.recoil?.pitch ?? 0, yaw: (Math.random() * 2 - 1) * (d.recoil?.yaw ?? 0) };
  }

  startReload() {
    if (this.isMelee || this.reloading > 0 || this.equipping > 0) return false;
    if (this.mag >= this.def.magSize || this.reserve <= 0) return false;
    this.reloading = this.def.reloadTime;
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
        const need = this.def.magSize - this.mag;
        const take = Math.min(need, this.reserve);
        this.mag += take; this.reserve -= take;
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
