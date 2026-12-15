// Personagem em 3ª pessoa v0.2 — uniforme camuflado procedural, equipamento tático (colete com placas,
// porta-carregadores, rádio, capacete com montagem de visão noturna, fone, joelheiras), mãos presas à
// arma por IK de dois ossos, pés no chão por IK, recarga, reação a tiros e queda em duas fases.
import * as THREE from 'three';
import { buildWeaponModel, buildHand } from '../weapons/weapon_models.js';
import { flattenMerge, mergeDirectChildren } from '../core/merge.js';
import { WEAPONS } from '../core/config.js';

const cache = {};
function camo(team) {
  if (cache['camo' + team]) return cache['camo' + team];
  const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d');
  const pal = team === 'atk' ? ['#a8936c', '#8a744f', '#c2ad86', '#6e5f45', '#9b8a63'] : ['#56657a', '#46546a', '#6d7b8e', '#353f4f', '#5f6e80'];
  x.fillStyle = pal[0]; x.fillRect(0, 0, 256, 256);
  let s = team === 'atk' ? 3 : 9; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let layer = 1; layer < pal.length; layer++) {
    x.fillStyle = pal[layer];
    for (let i = 0; i < 26; i++) {
      const cx = r() * 256, cy = r() * 256; x.beginPath();
      for (let k = 0; k <= 10; k++) { const a = k / 10 * 6.283, rr = (10 + r() * 16) * (0.6 + Math.sin(a * 3 + cx) * 0.3); x[k ? 'lineTo' : 'moveTo'](cx + Math.cos(a) * rr * 1.6, cy + Math.sin(a) * rr); }
      x.fill();
      for (const [ox, oy] of [[-256, 0], [256, 0], [0, -256], [0, 256]]) { x.save(); x.translate(ox, oy); x.fill(); x.restore(); }
    }
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(2, 2);
  return (cache['camo' + team] = t);
}
function mat(key, opts) { return (cache[key] ||= new THREE.MeshStandardMaterial(opts)); }

// cápsula entre dois pontos de um membro (pivô no topo, cresce para -Y)
function limb(r, len, m, rBottom) {
  const g = new THREE.CapsuleGeometry(r, Math.max(0.01, len - r * 2), 5, 12); g.translate(0, -len / 2, 0);
  if (rBottom) { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const t = Math.min(1, Math.max(0, -p.getY(i) / len)); const k = 1 + (rBottom / r - 1) * t; p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); } g.computeVertexNormals(); }
  const mesh = new THREE.Mesh(g, m); mesh.castShadow = true; return mesh;
}
const put = (parent, mesh, x = 0, y = 0, z = 0) => { mesh.position.set(x, y, z); parent.add(mesh); mesh.castShadow = true; return mesh; };
const rbox = (w, h, d, m) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d, 1, 1, 1), m);

const UP = new THREE.Vector3(0, 1, 0), DOWN = new THREE.Vector3(0, -1, 0);
const _d = new THREE.Vector3(), _n = new THREE.Vector3(), _u = new THREE.Vector3(), _e = new THREE.Vector3(), _f = new THREE.Vector3(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion();

// IK de dois ossos no espaço do pai do "ombro". Ossos apontam para -Y em repouso.
function solveIK(j, target, pole) {
  _d.copy(target).sub(j.root.position);
  const L = Math.min(j.l1 + j.l2 - 0.001, Math.max(0.05, _d.length())); _d.normalize();
  const cosA = (j.l1 * j.l1 + L * L - j.l2 * j.l2) / (2 * j.l1 * L), A = Math.acos(Math.max(-1, Math.min(1, cosA)));
  _n.crossVectors(_d, pole); if (_n.lengthSq() < 1e-6) _n.set(1, 0, 0); _n.normalize();
  _u.copy(_d).applyAxisAngle(_n, A);
  _e.copy(j.root.position).addScaledVector(_u, j.l1);
  _f.copy(_d).multiplyScalar(L).add(j.root.position).sub(_e).normalize();
  j.root.quaternion.setFromUnitVectors(DOWN, _u);
  _q.setFromUnitVectors(DOWN, _f); _q2.copy(j.root.quaternion).invert(); j.mid.quaternion.copy(_q2.multiply(_q));
}

export class CharacterModel {
  constructor(teamId, variant = 0) {
    const atk = teamId === 'atk'; this.team = teamId;
    const uni = mat('uni' + teamId, { map: camo(teamId), roughness: 0.92 });
    const gear = mat('gear' + teamId, { color: atk ? 0x6b5d42 : 0x2d3542, roughness: 0.85 });
    const gear2 = mat('gear2' + teamId, { color: atk ? 0x51472f : 0x222831, roughness: 0.8 });
    const dark = mat('dark', { color: 0x1b1b19, roughness: 0.75 });
    const boot = mat('boot' + teamId, { color: atk ? 0x6d5a40 : 0x1e1e1e, roughness: 0.7 });
    const skin = mat('skin' + (variant % 4), { color: [0xc4956f, 0x8d6448, 0xdcae8c, 0x6e4c35][variant % 4], roughness: 0.62 });
    const helm = mat('helm' + teamId, { color: atk ? 0x7a6c4e : 0x30394a, roughness: 0.55, metalness: 0.1 });
    const band = mat('band' + teamId, { color: atk ? 0xd8892a : 0x3b88e0, emissive: atk ? 0x3a1d00 : 0x001b3d, roughness: 0.6 });
    const shemagh = mat('shem' + variant % 2, { color: variant % 2 ? 0x9c8a6c : 0x5d5a4c, roughness: 0.95 });

    const root = this.root = new THREE.Group();
    const hips = this.hips = new THREE.Group(); hips.position.y = 0.9; root.add(hips);
    // pelve + cinto
    const pelvis = put(hips, new THREE.Mesh(new THREE.CapsuleGeometry(0.13, 0.08, 4, 12), uni), 0, 0.0, 0); pelvis.rotation.z = Math.PI / 2; pelvis.scale.set(1, 1.15, 0.85);
    put(hips, rbox(0.34, 0.06, 0.22, gear2), 0, 0.07, 0);
    put(hips, rbox(0.08, 0.1, 0.06, gear), 0.16, 0.0, -0.02); put(hips, rbox(0.07, 0.12, 0.05, gear), -0.15, -0.01, 0.05); // bolsas do cinto
    // tronco
    const spine = this.spine = new THREE.Group(); spine.position.y = 0.06; hips.add(spine);
    const chest = put(spine, new THREE.Mesh(new THREE.CapsuleGeometry(0.15, 0.26, 5, 14), uni), 0, 0.3, 0); chest.scale.set(1.25, 1, 0.78);
    // colete porta-placas: frente, costas, laterais, alças
    put(spine, rbox(0.33, 0.34, 0.05, gear), 0, 0.33, -0.12); put(spine, rbox(0.33, 0.34, 0.05, gear), 0, 0.33, 0.12);
    put(spine, rbox(0.05, 0.22, 0.22, gear), 0.17, 0.28, 0); put(spine, rbox(0.05, 0.22, 0.22, gear), -0.17, 0.28, 0);
    for (const sx of [-1, 1]) put(spine, rbox(0.07, 0.03, 0.27, gear), sx * 0.12, 0.505, 0);
    // porta-carregadores com abas e fita (variações)
    for (let i = -1; i <= 1; i++) { put(spine, rbox(0.085, 0.13, 0.05, gear2), i * 0.095, 0.24, -0.16); put(spine, rbox(0.087, 0.03, 0.055, gear), i * 0.095, 0.31, -0.162); }
    put(spine, rbox(0.2, 0.07, 0.04, gear2), 0, 0.42, -0.155); // bolsa administrativa
    if (!atk || variant % 3 === 0) { // rádio + antena
      put(spine, rbox(0.07, 0.12, 0.05, dark), -0.12, 0.42, 0.16);
      const ant = put(spine, new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.38, 5), dark), -0.14, 0.66, 0.17); ant.rotation.z = 0.15;
    }
    if (variant % 2 === 0) put(spine, rbox(0.22, 0.3, 0.06, gear2), 0, 0.31, 0.17); // mochila de hidratação
    // pescoço e cabeça
    const neck = this.neck = new THREE.Group(); neck.position.y = 0.53; spine.add(neck);
    put(neck, new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 0.1, 10), skin), 0, 0.03, 0);
    const head = this.head = new THREE.Group(); head.position.y = 0.09; neck.add(head);
    // toco do pescoço (só aparece quando a cabeça explode num headshot)
    const stump = this.stump = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.06, 0.03, 10), new THREE.MeshStandardMaterial({ color: 0x5a0608, roughness: 0.35 })); stump.position.y = 0.08; stump.visible = false; neck.add(stump);
    const skull = put(head, new THREE.Mesh(new THREE.SphereGeometry(0.1, 18, 14), skin), 0, 0.09, 0); skull.scale.set(0.92, 1.12, 1.02);
    put(head, rbox(0.12, 0.06, 0.1, skin), 0, 0.02, -0.02); // mandíbula
    const nose = put(head, rbox(0.025, 0.045, 0.03, skin), 0, 0.08, -0.1); nose.rotation.x = -0.25;
    for (const sx of [-1, 1]) { const ear = put(head, new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 6), skin), sx * 0.092, 0.08, 0.0); ear.scale.set(0.5, 1, 0.8); }
    const eyeM = mat('eye', { color: 0x111111, roughness: 0.2 });
    for (const sx of [-1, 1]) put(head, new THREE.Mesh(new THREE.SphereGeometry(0.011, 8, 6), eyeM), sx * 0.035, 0.105, -0.088);
    if (atk) {
      // shemagh cobrindo rosto inferior + boné ou capacete leve
      const wrap = put(head, new THREE.Mesh(new THREE.CylinderGeometry(0.098, 0.088, 0.09, 16, 1, true), shemagh), 0, 0.035, -0.005); wrap.material.side = THREE.DoubleSide;
      put(head, new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.1, 0.07, 14), shemagh), 0, -0.03, 0.0);
      if (variant % 2) { const cap = put(head, new THREE.Mesh(new THREE.SphereGeometry(0.106, 16, 10, 0, 6.283, 0, 1.45), helm), 0, 0.105, 0.005); cap.scale.set(0.95, 0.95, 1.05); put(head, rbox(0.14, 0.012, 0.08, helm), 0, 0.12, -0.11); }
      else this.addHelmet(head, helm, dark, false);
      put(head, rbox(0.15, 0.035, 0.02, dark), 0, 0.115, -0.095).visible = variant % 2 === 0; // óculos
    } else {
      this.addHelmet(head, helm, dark, true);
      put(head, rbox(0.16, 0.035, 0.022, dark), 0, 0.11, -0.095); // óculos balísticos
      const bala = put(head, new THREE.Mesh(new THREE.CylinderGeometry(0.097, 0.09, 0.085, 16, 1, true), mat('bala', { color: 0x222428, roughness: 0.95, side: THREE.DoubleSide })), 0, 0.035, -0.003); void bala;
    }
    // braços (IK) — ombro, cotovelo, mão
    const mkArm = (side) => {
      const sh = new THREE.Group(); sh.position.set(side * 0.215, 0.47, 0.0); spine.add(sh);
      put(sh, new THREE.Mesh(new THREE.SphereGeometry(0.065, 10, 8), uni), 0, -0.01, 0);
      sh.add(limb(0.058, 0.31, uni, 0.05));
      const bandM = put(sh, new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.04, 12), band), 0, -0.1, 0);
      void bandM;
      const el = new THREE.Group(); el.position.y = -0.3; sh.add(el);
      if (!atk) put(el, new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), gear2), 0, 0, 0.02);
      el.add(limb(0.048, 0.29, atk ? skin : uni, 0.038));
      if (atk) put(el, new THREE.Mesh(new THREE.CylinderGeometry(0.054, 0.05, 0.06, 12), uni), 0, -0.03, 0); // manga dobrada
      const hand = buildHand(side, 0.9, 1.0); hand.position.y = -0.285; el.add(hand);
      hand.traverse((o) => { if (o.isMesh) o.castShadow = false; });
      return { root: sh, mid: el, l1: 0.3, l2: 0.29, hand };
    };
    this.armR = mkArm(1); this.armL = mkArm(-1);
    // pernas (IK) — quadril, joelho, bota
    const mkLeg = (side) => {
      const hip = new THREE.Group(); hip.position.set(side * 0.1, -0.03, 0); hips.add(hip);
      hip.add(limb(0.078, 0.43, uni, 0.06));
      put(hip, rbox(0.06, 0.1, 0.04, gear), side * 0.07, -0.18, 0); // bolso cargo
      const knee = new THREE.Group(); knee.position.y = -0.42; hip.add(knee);
      put(knee, new THREE.Mesh(new THREE.SphereGeometry(0.058, 10, 8, 0, 6.283, 0, 1.8), gear2), 0, 0.0, -0.035).rotation.x = -Math.PI / 2;
      knee.add(limb(0.056, 0.41, uni, 0.045));
      const footG = new THREE.Group(); footG.position.y = -0.41; knee.add(footG);
      put(footG, rbox(0.11, 0.1, 0.13, boot), 0, 0.0, 0.0);
      put(footG, rbox(0.105, 0.075, 0.14, boot), 0, -0.02, -0.11);
      put(footG, rbox(0.12, 0.025, 0.29, dark), 0, -0.065, -0.05);
      return { root: hip, mid: knee, l1: 0.42, l2: 0.41, foot: footG, side };
    };
    this.legR = mkLeg(1); this.legL = mkLeg(-1);
    // bomba nas costas (visível só no portador)
    this.bombPack = new THREE.Group(); this.bombPack.position.set(0.02, 0.36, 0.21); spine.add(this.bombPack);
    put(this.bombPack, rbox(0.24, 0.1, 0.07, mat('c4', { color: 0x5a5236, roughness: 0.8 })), 0, 0, 0);
    put(this.bombPack, rbox(0.1, 0.04, 0.02, mat('c4pad', { color: 0x1d1d1d, roughness: 0.5 })), 0.04, 0.01, 0.04);
    this.bombPack.visible = false;
    // arma
    this.weaponHolder = new THREE.Group(); spine.add(this.weaponHolder);
    this.blade = 0; this.currentWeapon = null; this.walkPhase = Math.random() * 6; this.recoil = 0; this.flinch = new THREE.Vector2(); this.breath = Math.random() * 6;
    this.dead = false; this.deathT = 0; this.dropped = null;
    this.tmpT = new THREE.Vector3(); this.tmpM = new THREE.Matrix4(); this.pole = { r: new THREE.Vector3(0.9, -1, 0.4).normalize(), l: new THREE.Vector3(-0.9, -1, 0.1).normalize(), knee: new THREE.Vector3(0, 0, -1) };
    root.traverse((o) => { if (o.isMesh) { o.geometry.computeBoundingSphere(); if (o.geometry.boundingSphere.radius < 0.05) o.castShadow = false; } });
    // otimização: junta peças estáticas de cada osso (de ~120 para ~35 malhas por personagem)
    flattenMerge(this.head); flattenMerge(this.armR.hand); flattenMerge(this.armL.hand);
    for (const g of [hips, spine, neck, this.armR.root, this.armR.mid, this.armL.root, this.armL.mid, this.legR.root, this.legR.mid, this.legR.foot, this.legL.root, this.legL.mid, this.legL.foot]) mergeDirectChildren(g);
  }

  addHelmet(head, helm, dark, nvg) {
    const shell = put(head, new THREE.Mesh(new THREE.SphereGeometry(0.122, 18, 12, 0, 6.283, 0, 1.6), helm), 0, 0.1, 0.008); shell.scale.set(0.98, 0.92, 1.06);
    const rim = put(head, new THREE.Mesh(new THREE.TorusGeometry(0.118, 0.008, 6, 22), helm), 0, 0.095, 0.01); rim.rotation.x = Math.PI / 2; rim.scale.set(0.98, 1.06, 1);
    for (const sx of [-1, 1]) { put(head, rbox(0.012, 0.05, 0.09, dark), sx * 0.118, 0.13, 0.0); put(head, new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.03, 12), dark), sx * 0.112, 0.075, 0).rotation.z = Math.PI / 2; } // trilhos + fone
    put(head, rbox(0.05, 0.035, 0.03, dark), 0, 0.17, -0.118); // montagem NVG
    if (nvg) { const n = put(head, new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.02, 0.07, 10), dark), 0, 0.215, -0.11); n.rotation.x = 0.4; }
  }

  setWeapon(id, skin) {
    if (this.currentWeapon === id && this.currentSkin === skin) return;
    this.currentWeapon = id; this.currentSkin = skin;
    this.weaponHolder.clear();
    const w = buildWeaponModel(id, { skin }); flattenMerge(w.group, new Set([w.mag].filter(Boolean))); w.group.traverse((o) => { if (o.isMesh) o.castShadow = false; });
    this.weaponHolder.add(w.group); this.weapon = w; this.muzzle = w.muzzle;
    const cat = WEAPONS[id]?.category || 'rifle';
    this.holdPos = { rifle: [0.1, 0.43, -0.24], sniper: [0.1, 0.43, -0.2], smg: [0.08, 0.42, -0.3], shotgun: [0.1, 0.43, -0.24], heavy: [0.12, 0.38, -0.22], pistol: [0.02, 0.44, -0.44], melee: [0.2, 0.22, -0.3] }[cat] || [0.1, 0.43, -0.24];
    this.blade = cat === 'pistol' || cat === 'melee' ? 0 : 0.4; // corpo de lado (postura de tiro com arma longa)
  }

  // pose da arma + IK das mãos; reload = progresso 0..1 ou -1
  poseArms(aimPitch, reload) {
    const wh = this.weaponHolder, hp = this.holdPos;
    let rz = 0, ry = 0, dy = 0;
    if (reload >= 0) { const s = Math.sin(Math.min(1, reload * 1.1) * Math.PI); rz = s * 0.5; dy = -s * 0.08; ry = s * 0.2; }
    wh.position.set(hp[0], hp[1] + dy - this.recoil * 0.01, hp[2] + this.recoil * 0.05);
    wh.rotation.set(aimPitch * 0.5 + this.recoil * 0.08, ry + this.blade, rz);
    if (this.weapon?.mag) this.weapon.mag.visible = !(reload > 0.35 && reload < 0.6);
    wh.updateMatrix(); this.weapon.group.updateMatrix();
    const toSpine = (obj, out) => { out.set(0, 0, 0); obj.updateMatrix(); out.applyMatrix4(obj.matrix).applyMatrix4(this.weapon.group.matrix).applyMatrix4(wh.matrix); return out; };
    if (this.weapon.gripR) solveIK(this.armR, toSpine(this.weapon.gripR, this.tmpT), this.pole.r);
    if (this.weapon.gripL && this.currentWeapon !== 'knife') {
      const t = toSpine(this.weapon.gripL, new THREE.Vector3());
      if (reload > 0.15 && reload < 0.75) { const k = Math.sin((reload - 0.15) / 0.6 * Math.PI); t.y -= k * 0.25; t.z += k * 0.08; } // mão vai buscar o carregador
      solveIK(this.armL, t, this.pole.l);
    } else solveIK(this.armL, new THREE.Vector3(-0.24, 0.08, -0.02), this.pole.l);
  }

  // passos com IK: pés plantados no chão, joelhos para a frente
  poseLegs(speed, crouch, dt) {
    this.walkPhase += dt * Math.min(9, speed * 2.1);
    const moving = Math.min(1, speed / 3), stride = 0.28 * moving;
    const hipY = 0.9 - crouch * 0.38 + Math.abs(Math.sin(this.walkPhase)) * 0.025 * moving;
    this.hips.position.y = hipY;
    for (const leg of [this.legR, this.legL]) {
      const ph = this.walkPhase + (leg.side > 0 ? 0 : Math.PI);
      const fz = -Math.sin(ph) * stride - crouch * 0.12 * leg.side * 0.5 - crouch * 0.05;
      const fy = Math.max(0, Math.cos(ph)) * 0.12 * moving;
      // alvo do tornozelo no espaço dos quadris
      const target = this.tmpT.set(leg.side * 0.11, -hipY + 0.1 + fy, fz); // tornozelo no espaço dos quadris
      solveIK(leg, target, this.pole.knee);
      // bota fica nivelada com o chão
      leg.foot.quaternion.copy(leg.root.quaternion).multiply(leg.mid.quaternion).invert();
    }
  }

  animate(dt, { speed = 0, aimPitch = 0, crouch = 0, reload = -1 } = {}) {
    if (this.dead) return this.animateDeath(dt);
    this.recoil = Math.max(0, this.recoil - dt * 9);
    this.flinch.multiplyScalar(Math.exp(-dt * 8));
    this.breath += dt * 1.6;
    this.poseLegs(speed, crouch, dt);
    const moving = Math.min(1, speed / 3);
    this.spine.rotation.set(-crouch * 0.2 + aimPitch * 0.5 + this.flinch.x + Math.sin(this.breath) * 0.01, -this.blade + Math.sin(this.walkPhase) * 0.05 * moving, this.flinch.y);
    this.neck.rotation.set(aimPitch * 0.4, 0, 0);
    this.poseArms(aimPitch, reload);
  }

  kick() { this.recoil = 1; }

  // headshot: o capacete/boné sai voando (física simples) e fica no chão
  popHelmet(dirX, dirZ) {
    const scene = this.root.parent; if (!scene || this.helmetFlying) return;
    const helmMesh = this.head.children.find((o) => o.isMesh && /^helm/.test(Object.keys(cache).find((k) => cache[k] === o.material) || ''));
    if (!helmMesh) return;
    helmMesh.updateWorldMatrix(true, false);
    const p = new THREE.Vector3(), q = new THREE.Quaternion(), sc = new THREE.Vector3(); helmMesh.matrixWorld.decompose(p, q, sc);
    helmMesh.removeFromParent(); helmMesh.position.copy(p); helmMesh.quaternion.copy(q); scene.add(helmMesh);
    this.helmetFlying = { m: helmMesh, v: new THREE.Vector3(dirX * 4 + (Math.random() - 0.5), 3.5 + Math.random() * 1.5, dirZ * 4 + (Math.random() - 0.5)), spin: new THREE.Vector3(8 + Math.random() * 8, Math.random() * 6, 6 + Math.random() * 8), rest: false };
  }

  // headshot fatal com sangue ligado: a cabeça explode (some, sobra o toco jorrando sangue)
  explodeHead(dirX, dirZ) {
    this.popHelmet(dirX, dirZ);
    this.head.visible = false; this.stump.visible = true; this.gushT = 1.4;
  }
  neckWorld(v) { this.stump.updateWorldMatrix(true, false); return v.setFromMatrixPosition(this.stump.matrixWorld); }

  updateProps(dt) {
    const h = this.helmetFlying; if (!h || h.rest) return;
    h.v.y -= 9.8 * dt; h.m.position.addScaledVector(h.v, dt);
    h.m.rotation.x += h.spin.x * dt; h.m.rotation.y += h.spin.y * dt; h.m.rotation.z += h.spin.z * dt;
    if (h.m.position.y < 0.05) { h.m.position.y = 0.05; h.v.y *= -0.35; h.v.x *= 0.6; h.v.z *= 0.6; h.spin.multiplyScalar(0.5); if (Math.abs(h.v.y) < 0.4) { h.rest = true; h.m.rotation.x = Math.PI; h.m.rotation.z = 0; } }
  }
  hit(dirX, dirZ) {
    const local = new THREE.Vector3(dirX, 0, dirZ).applyAxisAngle(UP, -this.root.rotation.y);
    this.flinch.x += local.z * 0.35; this.flinch.y += -local.x * 0.35;
  }

  // queda em duas fases: joelhos cedem, depois o corpo tomba na direção do impacto; arma cai no chão
  die(dirX, dirZ, headshot) {
    this.dead = true; this.deathT = 0;
    const local = new THREE.Vector3(dirX, 0, dirZ).applyAxisAngle(UP, -this.root.rotation.y);
    this.fall = { vx: dirX * (headshot ? 1.6 : 1.0), vz: dirZ * (headshot ? 1.6 : 1.0), sign: local.z > 0 ? 1 : -1, side: (local.x > 0 ? 1 : -1) * (0.2 + Math.random() * 0.5), rot: 0, twist: (Math.random() - 0.5) * 0.8 };
    // arma solta
    const scene = this.root.parent;
    if (scene && this.currentWeapon) {
      const w = buildWeaponModel(this.currentWeapon, { skin: this.currentSkin }); flattenMerge(w.group); this.root.updateMatrixWorld(true);
      this.weapon.group.getWorldPosition(w.group.position); w.group.position.y = Math.max(0.6, w.group.position.y);
      w.group.rotation.set(0, this.root.rotation.y + (Math.random() - 0.5), 0); scene.add(w.group);
      this.dropped = { g: w.group, vy: 0, rz: (Math.random() < 0.5 ? 1 : -1) * Math.PI / 2, spin: (Math.random() - 0.5) * 3 };
    }
    this.weaponHolder.visible = false;
  }

  animateDeath(dt) {
    const f = this.fall; this.deathT += dt; const t = this.deathT;
    if (this.dropped) { const d = this.dropped; if (d.g.position.y > 0.03) { d.vy -= 9.8 * dt; d.g.position.y = Math.max(0.03, d.g.position.y + d.vy * dt); d.g.rotation.z += (d.rz - d.g.rotation.z) * Math.min(1, dt * 8); d.g.rotation.y += d.spin * dt; } }
    if (t > 1.6) return;
    // fase 1 (0–0.3 s): joelhos cedem e tronco desmorona
    const k1 = Math.min(1, t / 0.3);
    this.hips.position.y = 0.9 - k1 * 0.36;
    // joelhos dobram na queda e depois as pernas relaxam esticadas no chão
    const relax = t > 0.45 ? Math.min(1, (t - 0.45) / 0.5) : 0;
    for (const leg of [this.legR, this.legL]) {
      const bend = k1 * (1 - relax * 0.8);
      leg.root.rotation.set(bend * 1.1 * (leg.side > 0 ? 1 : 0.8) + relax * 0.15 * leg.side, 0, leg.side * (0.12 + relax * 0.15));
      leg.mid.rotation.set(-bend * 1.6, 0, 0);
    }
    this.spine.rotation.x = -k1 * 0.4 * f.sign;
    // fase 2: tomba
    if (t > 0.18) {
      const k2 = Math.min(1, (t - 0.18) / 0.55), e = k2 * k2 * (3 - 2 * k2);
      this.hips.rotation.set(e * 1.45 * f.sign, f.twist * e, f.side * e);
      this.hips.position.y = 0.54 - e * 0.4;
      this.root.position.x += f.vx * dt * (1 - k2); this.root.position.z += f.vz * dt * (1 - k2);
      // braços largados
      for (const [arm, s] of [[this.armR, 1], [this.armL, -1]]) {
        _q.setFromEuler(new THREE.Euler(0.3 - 0.9 * f.sign * e, 0, s * (0.2 + e * 0.3))); arm.root.quaternion.slerp(_q, Math.min(1, dt * 6));
        _q.setFromEuler(new THREE.Euler(-0.3 * e, 0, 0)); arm.mid.quaternion.slerp(_q, Math.min(1, dt * 6));
      }
      this.neck.rotation.x += (0.7 * f.sign - this.neck.rotation.x) * Math.min(1, dt * 4); this.neck.rotation.z = f.side * 0.6 * e;
    }
  }

  reset() {
    this.dead = false; this.hips.rotation.set(0, 0, 0); this.hips.position.y = 0.9; this.weaponHolder.visible = true;
    this.neck.rotation.set(0, 0, 0); this.spine.rotation.set(0, 0, 0); this.flinch.set(0, 0);
    for (const leg of [this.legR, this.legL]) leg.root.rotation.set(0, 0, 0);
    if (this.dropped) { this.dropped.g.removeFromParent(); this.dropped = null; }
    this.head.visible = true; this.stump.visible = false; this.gushT = 0; this.arteryT = 0; this.cutThroat = false;
    if (this.helmetFlying) { const m = this.helmetFlying.m; m.removeFromParent(); m.position.set(0, 0, 0); m.rotation.set(0, 0, 0); m.quaternion.identity(); this.head.add(m); this.helmetFlying = null; }
  }
}
