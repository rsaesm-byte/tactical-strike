// BombSystem — objetivo do modo clássico: um Terrorista carrega a bomba, planta num bombsite (A/B)
// segurando a ação por 3,2 s; os Contra-Terroristas desarmam em 10 s (5 s com kit).
// Bomba cai no chão quando o portador morre e pode ser pega por outro Terrorista.
import * as THREE from 'three';

export const PLANT_TIME = 3.2, DEFUSE_TIME = 10, DEFUSE_KIT_TIME = 5;

export function inSite(sites, x, z) { return sites.find((s) => Math.hypot(s.x - x, s.z - z) <= s.r) || null; }

function buildBombModel() {
  const g = new THREE.Group();
  const body = new THREE.MeshStandardMaterial({ color: 0x5a5236, roughness: 0.8 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x1d1d1d, roughness: 0.5 });
  const b = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.08, 0.18), body); b.position.y = 0.04; g.add(b);
  for (let i = 0; i < 4; i++) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.27, 10), new THREE.MeshStandardMaterial({ color: 0x8a7a4a, roughness: 0.7 })); c.rotation.z = Math.PI / 2; c.position.set(0, 0.03, -0.06 + i * 0.04); g.add(c); }
  const pad = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.02, 0.1), dark); pad.position.set(0.04, 0.09, 0); g.add(pad);
  const screen = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.005, 0.03), new THREE.MeshBasicMaterial({ color: 0x3aff6a })); screen.position.set(0.04, 0.102, -0.03); g.add(screen);
  for (let i = 0; i < 9; i++) { const k = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.006, 0.014), new THREE.MeshStandardMaterial({ color: 0x777777 })); k.position.set(0.015 + (i % 3) * 0.024, 0.102, 0.0 + Math.floor(i / 3) * 0.02); g.add(k); }
  for (const [c, x] of [[0xc02020, -0.06], [0x2050c0, -0.08], [0xd0c020, -0.1]]) { const w = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.003, 5, 10, Math.PI), new THREE.MeshStandardMaterial({ color: c })); w.position.set(x, 0.08, 0); w.rotation.y = Math.PI / 2; g.add(w); }
  const led = new THREE.Mesh(new THREE.SphereGeometry(0.008, 8, 6), new THREE.MeshBasicMaterial({ color: 0xff2020, toneMapped: false })); led.position.set(-0.09, 0.09, 0.06); g.add(led);
  g.userData.led = led; g.userData.light = new THREE.PointLight(0xff2020, 0, 2.5, 2); g.userData.light.position.set(-0.09, 0.15, 0.06); g.add(g.userData.light);
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return g;
}

export class BombSystem {
  constructor(game, sites) {
    this.game = game; this.sites = sites; this.model = buildBombModel(); this.model.visible = false;
    game.scene?.add(this.model);
    this.reset();
  }
  reset() {
    this.carrier = null; this.dropped = null; this.planted = null; this.site = null;
    this.planting = null; this.defusing = null; this.beepT = 0; this.model.visible = false;
    this.model.userData.light.intensity = 0;
  }

  assign(actor) { this.reset(); this.carrier = actor; actor.hasBomb = true; }

  drop(actor) {
    if (this.carrier !== actor) return;
    actor.hasBomb = false; this.carrier = null; this.planting = null;
    this.dropped = { x: actor.x, z: actor.z };
    this.model.position.set(actor.x, 0, actor.z); this.model.rotation.y = Math.random() * 6; this.model.visible = true;
    this.game.onBombEvent?.('dropped', actor);
  }

  // retorna true se pegou
  tryPickup(actor) {
    if (!this.dropped || actor.team !== 'atk' || !actor.alive) return false;
    if (Math.hypot(actor.x - this.dropped.x, actor.z - this.dropped.z) > 1.3) return false;
    this.dropped = null; this.carrier = actor; actor.hasBomb = true; this.model.visible = false;
    this.game.onBombEvent?.('pickup', actor); return true;
  }

  canPlant(actor) { return this.carrier === actor && actor.alive && actor.onGround !== false && !!inSite(this.sites, actor.x, actor.z) && this.game.rounds.phase === 'live'; }
  canDefuse(actor) {
    return !!this.planted && actor.team === 'def' && actor.alive && Math.hypot(actor.x - this.planted.x, actor.z - this.planted.z) < 1.6 && this.game.rounds.phase === 'live';
  }

  // chamado a cada frame enquanto o ator segura a ação; holding=false cancela
  plantStep(actor, dt, holding) {
    if (!holding || !this.canPlant(actor)) { if (this.planting?.actor === actor) this.planting = null; return 0; }
    if (!this.planting || this.planting.actor !== actor) { this.planting = { actor, t: 0, keys: 0 }; this.game.onBombEvent?.('plantStart', actor); }
    this.planting.t += dt;
    const k = Math.floor(this.planting.t / 0.35); if (k > this.planting.keys) { this.planting.keys = k; if (actor === this.game.player) this.game.audio.keypad(k); }
    if (this.planting.t >= PLANT_TIME) { this.plant(actor); return 1; }
    return this.planting.t / PLANT_TIME;
  }

  plant(actor) {
    const site = inSite(this.sites, actor.x, actor.z);
    this.planted = { x: actor.x, z: actor.z, by: actor }; this.site = site; this.planting = null;
    actor.hasBomb = false; this.carrier = null;
    this.model.position.set(actor.x, 0, actor.z); this.model.rotation.y = actor.yaw; this.model.visible = true;
    this.game.rounds.plantBomb();
    this.game.onBombEvent?.('planted', actor, site);
  }

  defuseStep(actor, dt, holding) {
    if (!holding || !this.canDefuse(actor)) { if (this.defusing?.actor === actor) { this.defusing = null; } return 0; }
    if (!this.defusing || this.defusing.actor !== actor) { this.defusing = { actor, t: 0, need: actor.hasKit ? DEFUSE_KIT_TIME : DEFUSE_TIME }; this.game.onBombEvent?.('defuseStart', actor); }
    this.defusing.t += dt;
    if (actor === this.game.player && Math.random() < dt * 3) this.game.audio.defuseClick();
    if (this.defusing.t >= this.defusing.need) { this.defusing = null; this.game.onBombEvent?.('defused', actor); this.game.rounds.defuseBomb(); return 1; }
    return this.defusing.t / this.defusing.need;
  }

  update(dt) {
    if (!this.planted || this.game.rounds.phase !== 'live') { this.model.userData.light.intensity = 0; return; }
    const left = this.game.rounds.bombTimer, total = this.game.rounds.o.bombTime;
    // bipes aceleram conforme o tempo acaba
    const interval = Math.max(0.12, 1.0 * (left / total) + 0.08);
    this.beepT -= dt;
    if (this.beepT <= 0) {
      this.beepT = interval; const p = { x: this.planted.x, y: 0.1, z: this.planted.z };
      this.game.audio.bombBeep(p, left < 10 ? 1 : 0); this.model.userData.light.intensity = 2; this.model.userData.led.visible = true;
      this.game.emitSound({ x: p.x, z: p.z, team: 'atk' }, 14, 'bomb');
    } else if (this.beepT < interval - 0.08) { this.model.userData.light.intensity = 0; }
  }

  explode() {
    if (!this.planted) return;
    const { x, z } = this.planted, g = this.game;
    g.effects.explosion(x, 0.3, z, 2.6); g.audio.explosion({ x, y: 1, z }, 2.2);
    for (const a of g.actors) {
      if (!a.alive) continue;
      const d = Math.hypot(a.x - x, a.z - z); if (d > 18) continue;
      const dmg = d < 6 ? 500 : 500 * Math.pow(1 - (d - 6) / 12, 2);
      g.applyAreaDamage(this.planted.by, a, dmg, 'bomb', { x: a.x - x, y: 0.5, z: a.z - z }, true);
    }
    if (g.player) g.player.shake += 3;
    this.model.visible = false;
  }
}
