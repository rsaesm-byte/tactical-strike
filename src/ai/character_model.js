// Modelo de personagem em terceira pessoa (procedural, articulado) com animação procedural:
// caminhada, agachar, mira, recuo e queda ao ser eliminado (física simplificada estilo ragdoll).
import * as THREE from 'three';
import { buildWeaponModel } from '../weapons/weapon_models.js';

const shared = {};
function mat(key, opts) { return (shared[key] ||= new THREE.MeshStandardMaterial(opts)); }

function limb(w, h, d, m) { const r = Math.min(w, d) / 2; const g = new THREE.CapsuleGeometry(r, Math.max(0.01, h - r * 2), 4, 10); g.scale(w / (2 * r), 1, d / (2 * r)); g.translate(0, -h / 2, 0); const mesh = new THREE.Mesh(g, m); mesh.castShadow = true; return mesh; }

export class CharacterModel {
  constructor(teamId, variant = 0) {
    const atk = teamId === 'atk';
    const uniform = mat('u' + teamId + variant, { color: atk ? [0x8a7556, 0x7d6a4c, 0x957f5d][variant % 3] : [0x4a5a6e, 0x3f4f63, 0x556579][variant % 3], roughness: 0.9 });
    const vest = mat('v' + teamId, { color: atk ? 0x4b4636 : 0x2c3440, roughness: 0.8 });
    const dark = mat('dark', { color: 0x1d1d1b, roughness: 0.8 });
    const skin = mat('skin' + (variant % 3), { color: [0xb98a68, 0x8d6448, 0xd2a282][variant % 3], roughness: 0.7 });
    const band = mat('band' + teamId, { color: atk ? 0xd08a2c : 0x3f86d8, emissive: atk ? 0x3a1e00 : 0x001a3a, roughness: 0.6 });
    const helm = mat('h' + teamId, { color: atk ? 0x5f5843 : 0x2f3a46, roughness: 0.55, metalness: 0.2 });

    const root = this.root = new THREE.Group();
    const hips = this.hips = new THREE.Group(); hips.position.y = 0.92; root.add(hips);
    const torso = this.torso = new THREE.Group(); hips.add(torso);
    const chest = new THREE.Mesh(new THREE.CapsuleGeometry(0.15, 0.3, 4, 12), uniform); chest.scale.set(1.35, 1, 0.8); chest.position.y = 0.3; chest.castShadow = true; torso.add(chest);
    const vestM = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.4, 0.29), vest); vestM.position.y = 0.33; vestM.castShadow = true; torso.add(vestM);
    for (let i = -1; i <= 1; i++) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.12, 0.05), vest); p.position.set(i * 0.13, 0.22, -0.17); torso.add(p); }
    const neck = this.neck = new THREE.Group(); neck.position.y = 0.6; torso.add(neck);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.105, 16, 12), skin); head.scale.set(0.95, 1.18, 1.05); head.position.y = 0.13; head.castShadow = true; neck.add(head);
    const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.15, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), helm); helmet.position.y = 0.2; helmet.scale.set(1, 0.9, 1.08); helmet.castShadow = true; neck.add(helmet);
    const goggles = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.045, 0.03), dark); goggles.position.set(0, 0.16, -0.11); neck.add(goggles);
    const mask = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.08, 0.04), atk ? dark : mat('mask', { color: 0x30353a, roughness: 0.9 })); mask.position.set(0, 0.06, -0.105); neck.add(mask);

    const mkArm = (side) => {
      const sh = new THREE.Group(); sh.position.set(side * 0.27, 0.52, 0); torso.add(sh);
      const up = limb(0.12, 0.3, 0.12, uniform); sh.add(up);
      const bandM = new THREE.Mesh(new THREE.CylinderGeometry(0.066, 0.066, 0.05, 10), band); bandM.position.y = -0.1; sh.add(bandM);
      const el = new THREE.Group(); el.position.y = -0.3; sh.add(el);
      const fo = limb(0.1, 0.28, 0.1, uniform); el.add(fo);
      const hand = limb(0.065, 0.08, 0.07, dark); hand.position.y = -0.28; el.add(hand);
      return { sh, el };
    };
    this.armR = mkArm(1); this.armL = mkArm(-1);
    const mkLeg = (side) => {
      const hip = new THREE.Group(); hip.position.set(side * 0.12, 0, 0); hips.add(hip);
      const th = limb(0.16, 0.45, 0.17, uniform); hip.add(th);
      const knee = new THREE.Group(); knee.position.y = -0.45; hip.add(knee);
      const sh = limb(0.14, 0.42, 0.15, uniform); knee.add(sh);
      const boot = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.1, 0.26), dark); boot.position.set(0, -0.44, -0.04); boot.castShadow = true; knee.add(boot);
      const pad = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.1, 0.05), vest); pad.position.set(0, -0.02, -0.09); knee.add(pad);
      return { hip, knee };
    };
    this.legR = mkLeg(1); this.legL = mkLeg(-1);
    this.weaponHolder = new THREE.Group(); torso.add(this.weaponHolder);
    this.weaponHolder.position.set(0.1, 0.38, -0.25);
    this.currentWeapon = null;
    // otimização: peças pequenas não projetam sombra
    root.traverse((o) => { if (o.isMesh && o.geometry.boundingSphere === null) o.geometry.computeBoundingSphere(); if (o.isMesh && o.geometry.boundingSphere.radius < 0.09) o.castShadow = false; });
    this.walkPhase = Math.random() * 6; this.recoil = 0;
    this.dead = false; this.deathT = 0;
  }

  setWeapon(id) {
    if (this.currentWeapon === id) return;
    this.currentWeapon = id;
    this.weaponHolder.clear();
    const w = buildWeaponModel(id); w.group.scale.setScalar(1.15); w.group.traverse((o) => { if (o.isMesh) o.castShadow = false; });
    this.weaponHolder.add(w.group); this.muzzle = w.muzzle;
    const pistol = id === 'pistol', knife = id === 'knife';
    this.weaponHolder.position.set(pistol || knife ? 0.05 : 0.1, pistol ? 0.42 : 0.38, pistol ? -0.4 : -0.25);
  }

  // speed: m/s, aimPitch: rad, crouch: 0..1
  animate(dt, { speed, aimPitch, crouch }) {
    if (this.dead) return this.animateDeath(dt);
    this.walkPhase += dt * speed * 2.0;
    const sw = Math.sin(this.walkPhase) * Math.min(1, speed / 4) * 0.6;
    this.legR.hip.rotation.x = sw + crouch * 1.1; this.legL.hip.rotation.x = -sw + crouch * 1.1;
    this.legR.knee.rotation.x = -(Math.max(0, -Math.sin(this.walkPhase)) * 0.7 * Math.min(1, speed / 3) + crouch * 1.9);
    this.legL.knee.rotation.x = -(Math.max(0, Math.sin(this.walkPhase)) * 0.7 * Math.min(1, speed / 3) + crouch * 1.9);
    this.hips.position.y = 0.92 - crouch * 0.42 + Math.abs(Math.cos(this.walkPhase)) * 0.03 * Math.min(1, speed / 3);
    this.torso.rotation.x = -crouch * 0.25 + aimPitch * 0.5;
    this.neck.rotation.x = aimPitch * 0.5;
    this.recoil = Math.max(0, this.recoil - dt * 8);
    // braços seguram a arma apontada
    const pitch = aimPitch * 0.5 + crouch * 0.25;
    this.armR.sh.rotation.set(1.2 + pitch + this.recoil * 0.2, 0.0, -0.1); this.armR.el.rotation.set(0.45, 0, 0);
    this.armL.sh.rotation.set(1.35 + pitch + this.recoil * 0.2, 0, 0.5); this.armL.el.rotation.set(0.3, 0, 0);
    this.weaponHolder.rotation.x = 0;
    this.weaponHolder.position.z = (this.currentWeapon === 'pistol' ? -0.4 : -0.25) + this.recoil * 0.05;
  }

  kick() { this.recoil = 1; }

  die(dirX, dirZ, headshot) {
    this.dead = true; this.deathT = 0;
    this.fall = { vx: dirX * (headshot ? 2.2 : 1.4), vz: dirZ * (headshot ? 2.2 : 1.4), rot: 0, rotV: 3.2 + Math.random() * 1.5, side: (Math.random() - 0.5) * 0.8 };
    const local = new THREE.Vector3(dirX, 0, dirZ).applyAxisAngle(new THREE.Vector3(0, 1, 0), -this.root.rotation.y);
    this.fall.axisSign = local.z > 0 ? 1 : -1; // cai para trás se atingido pela frente
  }

  animateDeath(dt) {
    const f = this.fall; this.deathT += dt;
    if (this.deathT < 1.2) {
      f.rot = Math.min(Math.PI / 2, f.rot + f.rotV * dt); f.rotV += 6 * dt;
      this.root.position.x += f.vx * dt * Math.max(0, 1 - this.deathT * 1.4);
      this.root.position.z += f.vz * dt * Math.max(0, 1 - this.deathT * 1.4);
      this.hips.rotation.x = f.rot * f.axisSign * 0.95; this.hips.rotation.z = f.side * f.rot / 1.6;
      this.hips.position.y = Math.max(0.14, 0.92 - f.rot * 0.55);
      // membros relaxam
      const k = Math.min(1, this.deathT * 1.5);
      this.armR.sh.rotation.x += (-2.6 * f.axisSign - this.armR.sh.rotation.x) * k * 0.08;
      this.armL.sh.rotation.x += (-2.2 * f.axisSign - this.armL.sh.rotation.x) * k * 0.08;
      this.legR.knee.rotation.x *= 0.92; this.legL.knee.rotation.x *= 0.92; this.legR.hip.rotation.x *= 0.92; this.legL.hip.rotation.x *= 0.92;
      this.neck.rotation.x += (0.6 * f.axisSign - this.neck.rotation.x) * 0.05;
      this.weaponHolder.visible = this.deathT < 0.15;
    }
  }

  reset() {
    this.dead = false; this.hips.rotation.set(0, 0, 0); this.hips.position.y = 0.92; this.weaponHolder.visible = true; this.neck.rotation.set(0, 0, 0);
  }
}
