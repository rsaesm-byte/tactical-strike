// Projéteis reais das armas especiais: flecha (arco), virote (besta de repetição) e granada 40 mm.
// Têm gravidade e tempo de voo; flechas e virotes cravam onde batem, a granada explode no impacto.
import * as THREE from 'three';
import { buildProjectileModel } from './weapon_models.js';

const GRAV = { arrow: 9.8, bolt: 9.8, gl: 9.8 };
const _d = new THREE.Vector3();
const ARM_DIST = 3; // granada 40 mm só arma após 3 m (como as reais); antes disso só quica sem explodir

export class ProjectileSystem {
  constructor(game) { this.game = game; this.flying = []; this.stuck = []; }

  reset() { for (const p of [...this.flying, ...this.stuck]) p.mesh.removeFromParent(); this.flying = []; this.stuck = []; }

  fire(owner, def, ox, oy, oz, dx, dy, dz, speed) {
    const mesh = buildProjectileModel(def.projectile); mesh.position.set(ox, oy, oz); this.game.scene.add(mesh);
    this.flying.push({ owner, def, kind: def.projectile, mesh, pos: new THREE.Vector3(ox, oy, oz), start: new THREE.Vector3(ox, oy, oz), vel: new THREE.Vector3(dx * speed, dy * speed, dz * speed), t: 0 });
  }

  update(dt) {
    const g = this.game;
    for (let i = this.flying.length - 1; i >= 0; i--) {
      const p = this.flying[i]; p.t += dt;
      p.vel.y -= GRAV[p.kind] * dt;
      const len = p.vel.length() * dt; _d.copy(p.vel).normalize();
      let victim = null, zone = null, tHit = len;
      for (const a of g.actors) {
        if (!a.alive || a === p.owner) continue;
        if (a.team === p.owner.team && !g.cfg.friendlyFire) continue;
        const h = a.rayHit(p.pos.x, p.pos.y, p.pos.z, _d.x, _d.y, _d.z, tHit);
        if (h) { tHit = h.t; victim = a; zone = h.zone; }
      }
      const wh = g.world.raycast(p.pos.x, p.pos.y, p.pos.z, _d.x, _d.y, _d.z, victim ? tHit : len);
      const hit = victim && !wh ? { x: p.pos.x + _d.x * tHit, y: p.pos.y + _d.y * tHit, z: p.pos.z + _d.z * tHit } : wh;
      const groundT = p.vel.y < 0 && p.pos.y + p.vel.y * dt <= 0.01 ? (p.pos.y - 0.01) / -p.vel.y : Infinity;
      if (!hit && groundT <= dt) { // chão
        const gp = { x: p.pos.x + p.vel.x * groundT, y: 0.01, z: p.pos.z + p.vel.z * groundT, material: 'sand', nx: 0, ny: 1, nz: 0, t: 0 };
        this.impact(p, i, null, null, gp); continue;
      }
      if (hit) { this.impact(p, i, wh ? null : victim, zone, hit); continue; }
      p.pos.addScaledVector(p.vel, dt); p.mesh.position.copy(p.pos);
      p.mesh.lookAt(p.pos.x + p.vel.x, p.pos.y + p.vel.y, p.pos.z + p.vel.z); p.mesh.rotateY(Math.PI);
      if (p.kind === 'gl' && Math.random() < 0.6) g.effects.muzzleSmoke?.(p.pos, { x: -_d.x * 0.2, y: 0.05, z: -_d.z * 0.2 });
      if (p.t > 8 || p.pos.y < -5) { p.mesh.removeFromParent(); this.flying.splice(i, 1); }
    }
  }

  impact(p, i, victim, zone, hit) {
    const g = this.game, dir = { x: _d.x, y: _d.y, z: _d.z };
    this.flying.splice(i, 1);
    if (p.kind === 'gl') {
      const armed = p.start.distanceTo(new THREE.Vector3(hit.x, hit.y, hit.z)) >= ARM_DIST;
      if (!armed) { // não armou: acerto direto machuca pouco, granada some
        if (victim) g.projectileHit(p.owner, victim, 25, false, dir, hit, p.def);
        g.audio.impact('metal', hit); p.mesh.removeFromParent(); return;
      }
      p.mesh.removeFromParent();
      const x = hit.x - dir.x * 0.15, y = Math.max(0.15, hit.y - dir.y * 0.15), z = hit.z - dir.z * 0.15;
      g.effects.explosion?.(x, y, z); g.audio.explosion?.({ x, y, z });
      g.emitSound({ x, z, team: p.owner.team }, 60, 'explosion');
      for (const a of g.actors) {
        if (!a.alive) continue;
        const d = Math.hypot(a.x - x, a.y + 1 - y, a.z - z); if (d > p.def.radius) continue;
        if (!g.world.lineOfSight(x, y + 0.2, z, a.x, a.y + a.height * 0.6, a.z) && !g.world.lineOfSight(x, y + 0.2, z, a.x, a.y + 0.3, a.z)) continue;
        const k = 1 - d / p.def.radius;
        g.applyAreaDamage(p.owner, a, p.def.damage * Math.pow(k, 1.1), 'gl', { x: a.x - x, y: 0.2, z: a.z - z });
      }
      const pd = Math.hypot(g.camera.position.x - x, g.camera.position.z - z);
      if (pd < 20 && g.player?.alive) g.player.shake += (1 - pd / 20) * 2.5;
      return;
    }
    if (victim) {
      const head = zone === 'head', mult = head ? p.def.headMult : zone === 'legs' ? 0.7 : 1;
      g.projectileHit(p.owner, victim, Math.round(p.def.damage * mult * (p.power ?? 1)), head, dir, hit, p.def);
      p.mesh.removeFromParent(); return;
    }
    // crava na superfície
    p.mesh.position.set(hit.x - dir.x * 0.12, hit.y - dir.y * 0.12, hit.z - dir.z * 0.12);
    p.mesh.lookAt(hit.x + dir.x, hit.y + dir.y, hit.z + dir.z); p.mesh.rotateY(Math.PI);
    g.audio.impact(hit.material === 'metal' ? 'metal' : 'wood', hit);
    g.effects.impact?.({ ...hit }, dir);
    this.stuck.push({ mesh: p.mesh, t: g.time });
    if (this.stuck.length > 40) this.stuck.shift().mesh.removeFromParent();
  }
}
