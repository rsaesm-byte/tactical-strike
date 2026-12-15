// Facas de arremesso: projétil girando com gravidade leve; acerta personagens (cabeça = 2,5x),
// crava em paredes/chão e pode ser recuperada passando por cima (ou com E).
import * as THREE from 'three';
import { THROW_KNIFE } from '../core/config.js';
import { buildThrowKnifeModel } from './weapon_models.js';

const G = 6.5; // gravidade reduzida: trajetória quase reta como nos jogos
const _v = new THREE.Vector3();

export class ThrowKnifeSystem {
  constructor(game) { this.game = game; this.flying = []; this.stuck = []; }

  reset() { for (const k of [...this.flying, ...this.stuck]) k.mesh.removeFromParent(); this.flying = []; this.stuck = []; }

  throw(owner, ox, oy, oz, dx, dy, dz) {
    const mesh = buildThrowKnifeModel(); mesh.position.set(ox, oy, oz); this.game.scene.add(mesh);
    const sp = THROW_KNIFE.speed;
    this.flying.push({ owner, mesh, pos: new THREE.Vector3(ox, oy, oz), vel: new THREE.Vector3(dx * sp + owner.vx * 0.3, dy * sp, dz * sp + owner.vz * 0.3), t: 0, spin: 0 });
    this.game.audio.knifeSwing?.(null, owner === this.game.player);
  }

  update(dt) {
    const g = this.game;
    for (let i = this.flying.length - 1; i >= 0; i--) {
      const k = this.flying[i]; k.t += dt;
      k.vel.y -= G * dt;
      const len = k.vel.length() * dt; _v.copy(k.vel).normalize();
      // personagens no caminho
      let victim = null, zone = null, tHit = len;
      for (const a of g.actors) {
        if (!a.alive || a === k.owner) continue;
        if (a.team === k.owner.team && !g.cfg.friendlyFire) continue;
        const h = a.rayHit(k.pos.x, k.pos.y, k.pos.z, _v.x, _v.y, _v.z, tHit);
        if (h) { tHit = h.t; victim = a; zone = h.zone; }
      }
      const wh = g.world.raycast(k.pos.x, k.pos.y, k.pos.z, _v.x, _v.y, _v.z, tHit);
      if (victim && !wh) {
        const head = zone === 'head', dmg = Math.round(THROW_KNIFE.damage * (head ? THROW_KNIFE.headMult : zone === 'legs' ? 0.75 : 1));
        const hx = k.pos.x + _v.x * tHit, hy = k.pos.y + _v.y * tHit, hz = k.pos.z + _v.z * tHit;
        g.knifeHit(k.owner, victim, dmg, head, { x: _v.x, y: _v.y, z: _v.z }, { x: hx, y: hy, z: hz });
        k.mesh.removeFromParent(); this.flying.splice(i, 1);
        // a faca cai no chão perto do alvo para ser recuperada
        this.drop(hx - _v.x * 0.3, hz - _v.z * 0.3, k.owner);
        continue;
      }
      if (wh) {
        // crava na superfície apontando na direção do voo
        k.mesh.position.set(wh.x - _v.x * 0.06, wh.y - _v.y * 0.06, wh.z - _v.z * 0.06);
        k.mesh.lookAt(wh.x + _v.x, wh.y + _v.y, wh.z + _v.z); k.mesh.rotateY(Math.PI);
        g.audio.impact(wh.material === 'wood' ? 'wood' : 'metal', wh);
        g.effects.impact?.({ ...wh }, { x: _v.x, y: _v.y, z: _v.z });
        this.flying.splice(i, 1);
        this.stuck.push({ mesh: k.mesh, x: wh.x, z: wh.z, y: wh.y, t: g.time });
        continue;
      }
      k.pos.addScaledVector(k.vel, dt); k.mesh.position.copy(k.pos);
      k.spin += dt * 22; k.mesh.lookAt(k.pos.x + k.vel.x, k.pos.y + k.vel.y, k.pos.z + k.vel.z); k.mesh.rotateY(Math.PI); k.mesh.rotateX(k.spin);
      if (k.t > 4) { k.mesh.removeFromParent(); this.flying.splice(i, 1); }
    }
    // recuperar facas: passar por cima (só se ainda cabe)
    for (let i = this.stuck.length - 1; i >= 0; i--) {
      const s = this.stuck[i]; if (g.time - s.t < 0.5) continue;
      for (const a of g.actors) {
        if (!a.alive || a.isBot || a.throwKnives >= THROW_KNIFE.max) continue;
        if (Math.hypot(a.x - s.x, a.z - s.z) < 1.1 && s.y < a.y + 2.2) {
          a.throwKnives++; a.refreshThrowKnives(); s.mesh.removeFromParent(); this.stuck.splice(i, 1);
          if (a === g.player) { g.hud.message('', `Faca recuperada (${a.throwKnives})`, 1); g.audio.reload('switch', null, true, 0.3); }
          break;
        }
      }
    }
  }

  drop(x, z, owner) {
    const mesh = buildThrowKnifeModel(); mesh.position.set(x, 0.01, z); mesh.rotation.set(Math.PI / 2, 0, Math.random() * 6); this.game.scene.add(mesh);
    this.stuck.push({ mesh, x, z, y: 0, t: this.game.time, owner });
  }
}
