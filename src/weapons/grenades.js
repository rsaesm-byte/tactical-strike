// GrenadeSystem — projéteis com física (quique em paredes/chão) e efeitos de cada granada:
// HE (dano em área com linha de visão), flash (cegueira por ângulo e distância — jogador e bots),
// fumaça (bloqueia visão por raio que cresce e se dissipa; apaga fogo), incendiária (área de fogo
// com dano contínuo; bots evitam), chamariz (tiros falsos que atraem bots).
import * as THREE from 'three';
import { GRENADES } from '../core/config.js';
import { buildGrenadeModel } from './weapon_models.js';

const G = 9.8;

// Ângulo de lançamento para acertar (d horizontal, h altura) com velocidade v (raiz mais baixa)
export function solveThrowPitch(d, h, v = 14) {
  const v2 = v * v, disc = v2 * v2 - G * (G * d * d + 2 * h * v2);
  if (disc < 0) return Math.PI / 4;
  return Math.atan((v2 - Math.sqrt(disc)) / (G * Math.max(0.1, d)));
}

// distância mínima entre segmento AB e ponto P
export function segPointDist(ax, ay, az, bx, by, bz, px, py, pz) {
  const dx = bx - ax, dy = by - ay, dz = bz - az, l2 = dx * dx + dy * dy + dz * dz;
  let t = l2 > 0 ? ((px - ax) * dx + (py - ay) * dy + (pz - az) * dz) / l2 : 0; t = Math.max(0, Math.min(1, t));
  return Math.hypot(ax + dx * t - px, ay + dy * t - py, az + dz * t - pz);
}

export class GrenadeSystem {
  constructor(game) {
    this.game = game; this.projectiles = []; this.smokes = []; this.fires = []; this.decoys = [];
    this.models = {};
  }

  reset() {
    for (const p of this.projectiles) p.mesh?.removeFromParent();
    for (const f of this.fires) { f.light?.removeFromParent(); }
    this.projectiles = []; this.smokes = []; this.fires = []; this.decoys = [];
    this.game.audio.stopFire?.();
  }

  throw(owner, type, ox, oy, oz, dx, dy, dz, speed) {
    const def = GRENADES[type];
    const mesh = buildGrenadeModel(type); mesh.position.set(ox, oy, oz);
    if (this.game.scene) this.game.scene.add(mesh);
    const p = { type, def, owner, team: owner.team, pos: new THREE.Vector3(ox, oy, oz), vel: new THREE.Vector3(dx * speed + owner.vx * 0.5, dy * speed + owner.vy * 0.3, dz * speed + owner.vz * 0.5),
      fuse: def.fuse, mesh, spin: new THREE.Vector3(Math.random() * 12, Math.random() * 12, Math.random() * 12), rest: 0, bounces: 0 };
    this.projectiles.push(p);
    this.game.emitSound?.({ x: ox, z: oz, team: owner.team }, 8, 'throw');
    return p;
  }

  update(dt) {
    const world = this.game.world;
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.fuse -= dt;
      // física: gravidade + varredura do movimento contra colisores
      p.vel.y -= G * dt;
      const step = p.vel.length() * dt;
      if (step > 1e-5) {
        const dir = p.vel.clone().normalize();
        const hit = world.raycast(p.pos.x, p.pos.y, p.pos.z, dir.x, dir.y, dir.z, step + 0.04);
        if (hit) {
          p.pos.set(hit.x + hit.nx * 0.04, Math.max(0.04, hit.y + hit.ny * 0.04), hit.z + hit.nz * 0.04);
          const n = new THREE.Vector3(hit.nx, hit.ny, hit.nz), vn = p.vel.dot(n);
          p.vel.addScaledVector(n, -vn * 1.42); // restituição 0,42
          if (hit.ny > 0.7) { p.vel.x *= 0.55; p.vel.z *= 0.55; } else p.vel.multiplyScalar(0.7); // atrito no chão / parede
          if (Math.abs(vn) > 1.2) { this.game.audio.grenadeBounce?.(p.pos, p.type); p.bounces++; }
          if (p.type === 'molotov' && hit.ny > 0.7) { this.detonate(p); this.projectiles.splice(i, 1); continue; }
        } else p.pos.addScaledVector(p.vel, dt);
      }
      if (p.pos.y <= 0.04 && p.vel.y < 0) p.pos.y = 0.04;
      const resting = p.vel.length() < 0.35 && p.pos.y < 0.2;
      if (resting) { p.vel.set(0, 0, 0); p.rest += dt; }
      p.mesh.position.copy(p.pos);
      if (!resting) { p.mesh.rotation.x += p.spin.x * dt; p.mesh.rotation.y += p.spin.y * dt; p.mesh.rotation.z += p.spin.z * dt; }
      const ready = p.fuse <= 0 && (p.type === 'he' || p.type === 'flash' || p.type === 'molotov' || resting || p.fuse < -3);
      if (ready) { this.detonate(p); if (p.type !== 'decoy' && p.type !== 'smoke') p.mesh.removeFromParent(); this.projectiles.splice(i, 1); }
    }
    this.updateSmokes(dt); this.updateFires(dt); this.updateDecoys(dt);
  }

  detonate(p) {
    const g = this.game, { x, y, z } = p.pos;
    if (p.type === 'he') {
      g.effects.explosion?.(x, y, z);
      g.audio.explosion?.({ x, y, z });
      g.emitSound({ x, z, team: p.team }, 60, 'explosion');
      for (const a of g.actors) {
        if (!a.alive) continue;
        const d = Math.hypot(a.x - x, a.y + 1 - y, a.z - z); if (d > p.def.radius) continue;
        if (!g.world.lineOfSight(x, y + 0.3, z, a.x, a.y + a.height * 0.6, a.z) && !g.world.lineOfSight(x, y + 0.3, z, a.x, a.y + 0.3, a.z)) continue;
        const k = 1 - d / p.def.radius, dmg = p.def.damage * Math.pow(k, 1.2);
        g.applyAreaDamage(p.owner, a, dmg, 'he', { x: a.x - x, y: 0.2, z: a.z - z });
      }
      const pd = Math.hypot(g.camera.position.x - x, g.camera.position.z - z);
      if (pd < 20 && g.player?.alive) g.player.shake += (1 - pd / 20) * 2.5;
    } else if (p.type === 'flash') {
      g.effects.flashBurst?.(x, y, z); g.audio.flashBang?.({ x, y, z });
      for (const a of g.actors) {
        if (!a.alive) continue;
        const ex = a.x, ey = a.eyeY, ez = a.z, d = Math.hypot(ex - x, ey - y, ez - z);
        if (d > p.def.radius || !g.world.lineOfSight(x, y + 0.1, z, ex, ey, ez)) continue;
        if (this.smokeBlocks(x, y, z, ex, ey, ez)) continue;
        const fx = -Math.sin(a.yaw) * Math.cos(a.pitch), fy = Math.sin(a.pitch), fz = -Math.cos(a.yaw) * Math.cos(a.pitch);
        const dot = (fx * (x - ex) + fy * (y - ey) + fz * (z - ez)) / Math.max(0.01, d);
        const facing = dot > 0.5 ? 1 : dot > 0 ? 0.55 : 0.18;
        const dist = Math.max(0, 1 - d / p.def.radius);
        const dur = 0.4 + 4.6 * facing * (0.35 + 0.65 * dist);
        if (a === g.player) { g.playerBlind = Math.max(g.playerBlind, dur); g.playerBlindMax = Math.max(g.playerBlindMax || 0, dur); g.audio.flashRing?.(dur); }
        else a.blindT = Math.max(a.blindT || 0, dur);
      }
    } else if (p.type === 'smoke') {
      this.smokes.push({ x, y: 0, z, t: 0, dur: p.def.duration, R: p.def.radius, mesh: p.mesh, puff: 0 });
      g.audio.smokeHiss?.({ x, y, z });
      // fumaça apaga fogo
      for (const f of this.fires) if (Math.hypot(f.x - x, f.z - z) < p.def.radius + f.r) f.t = f.dur;
    } else if (p.type === 'molotov') {
      // fumaça impede o fogo de acender
      if (this.smokes.some((s) => Math.hypot(s.x - x, s.z - z) < s.R)) { g.audio.impact('metal', { x, y, z }); g.effects.muzzleSmoke({ x, y: 0.2, z }); return; }
      const light = new THREE.PointLight(0xff7a20, 6, 10, 1.6); light.position.set(x, 0.8, z); g.scene.add(light);
      this.fires.push({ x, z, r: p.def.radius, t: 0, dur: p.def.duration, dps: p.def.dps, owner: p.owner, tick: 0, light });
      g.nav.setCostCircle(x, z, p.def.radius + 0.8, 25);
      g.audio.molotovBreak?.({ x, y, z }); g.audio.startFire?.({ x, y: 0.5, z });
      g.emitSound({ x, z, team: p.team }, 25, 'fire');
    } else if (p.type === 'decoy') {
      this.decoys.push({ x, y: Math.max(0.1, y), z, t: 0, dur: p.def.duration, next: 0.3, team: p.team, mesh: p.mesh });
    }
  }

  updateSmokes(dt) {
    const fx = this.game.effects;
    for (let i = this.smokes.length - 1; i >= 0; i--) {
      const s = this.smokes[i]; s.t += dt;
      const grow = Math.min(1, s.t / 2.2), fade = s.t > s.dur - 3 ? Math.max(0, (s.dur - s.t) / 3) : 1;
      s.r = s.R * grow * (0.6 + 0.4 * fade);
      // emissão: nuvem volumétrica com muitas partículas grandes que ficam paradas
      s.puff -= dt;
      if (s.t < s.dur - 3 && s.puff <= 0) {
        s.puff = s.t < 2.5 ? 0.025 : 0.25;
        const n = s.t < 2.5 ? 3 : 2;
        for (let k = 0; k < n; k++) {
          const a = Math.random() * 6.283, rr = Math.sqrt(Math.random()) * s.R * grow * 0.85, h = 0.3 + Math.random() * 2.4;
          fx.smoke.spawn(s.x + Math.cos(a) * rr * 0.4, 0.3, s.z + Math.sin(a) * rr * 0.4, Math.cos(a) * rr * 1.2, h * 0.8, Math.sin(a) * rr * 1.2,
            { life: Math.min(9, s.dur - s.t + 1), size: 1.4, sizeEnd: 4.0 + Math.random() * 1.4, gravity: 0, drag: 1.6, color: [0.8, 0.81, 0.82], alpha: 1, ground: false, spin: 0.2, hold: true });
        }
      }
      if (s.t >= s.dur) { s.mesh?.removeFromParent(); this.smokes.splice(i, 1); }
    }
  }

  // fumaça bloqueia a linha de visão (bots e checagens de flash)
  smokeBlocks(ax, ay, az, bx, by, bz) {
    for (const s of this.smokes) {
      if (!s.r || s.r < 0.8) continue;
      const cy = Math.min(2.2, s.r * 0.6);
      if (segPointDist(ax, ay, az, bx, by, bz, s.x, cy, s.z) < s.r * 0.92) return true;
    }
    return false;
  }

  insideSmoke(x, y, z) { return this.smokes.some((s) => s.r && Math.hypot(s.x - x, s.z - z) < s.r * 0.9 && y < s.r * 1.3); }

  updateFires(dt) {
    const g = this.game, fx = g.effects;
    for (let i = this.fires.length - 1; i >= 0; i--) {
      const f = this.fires[i]; f.t += dt;
      const life = Math.min(1, f.t / 0.4) * (f.t > f.dur - 1 ? Math.max(0, f.dur - f.t) : 1);
      f.light.intensity = (5 + Math.random() * 3) * life;
      for (let k = 0; k < Math.round(5 * fx.q * life); k++) {
        const a = Math.random() * 6.283, rr = Math.sqrt(Math.random()) * f.r;
        fx.add.spawn(f.x + Math.cos(a) * rr, 0.05, f.z + Math.sin(a) * rr, (Math.random() - 0.5) * 0.3, 1.2 + Math.random() * 1.5, (Math.random() - 0.5) * 0.3,
          { life: 0.35 + Math.random() * 0.4, size: 0.45 + Math.random() * 0.35, sizeEnd: 0.05, gravity: -1.5, color: [1, 0.45 + Math.random() * 0.25, 0.12], ground: false });
      }
      if (Math.random() < 0.3 * fx.q) fx.smoke.spawn(f.x + (Math.random() - 0.5) * f.r, 1.2, f.z + (Math.random() - 0.5) * f.r, 0, 1.2, 0, { life: 2.5, size: 0.6, sizeEnd: 2.4, gravity: -0.3, drag: 0.6, color: [0.2, 0.19, 0.18], alpha: 0.5, ground: false, spin: 0.5 });
      // dano contínuo (em pé dentro da área)
      f.tick -= dt;
      if (f.tick <= 0) {
        f.tick = 0.25;
        for (const a of g.actors) if (a.alive && a.y < 0.6 && Math.hypot(a.x - f.x, a.z - f.z) < f.r) g.applyAreaDamage(f.owner, a, f.dps * 0.25, 'molotov', null);
      }
      if (f.t >= f.dur) {
        f.light.removeFromParent(); g.nav.setCostCircle(f.x, f.z, f.r + 0.8, 1); this.fires.splice(i, 1);
        if (!this.fires.length) g.audio.stopFire?.();
      }
    }
  }

  inFire(x, z, margin = 0) { return this.fires.some((f) => Math.hypot(f.x - x, f.z - z) < f.r + margin); }

  updateDecoys(dt) {
    const g = this.game;
    for (let i = this.decoys.length - 1; i >= 0; i--) {
      const d = this.decoys[i]; d.t += dt; d.next -= dt;
      if (d.next <= 0) {
        const burst = Math.random() < 0.4 ? 3 : 1;
        d.next = 0.35 + Math.random() * 1.1;
        for (let k = 0; k < burst; k++) setTimeout(() => g.audio.gunshot(g.WEAPONS.pistol, d, { occluded: !g.world.lineOfSight(g.camera.position.x, g.camera.position.y, g.camera.position.z, d.x, d.y + 0.2, d.z) }), k * 110);
        g.emitSound({ x: d.x, z: d.z, team: d.team }, 55, 'shot');
        g.pingMinimap?.(d.x, d.z, d.team);
      }
      if (d.t >= d.dur) { d.mesh?.removeFromParent(); this.decoys.splice(i, 1); }
    }
  }
}
