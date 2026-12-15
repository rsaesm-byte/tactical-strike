// EffectsManager v0.2 — partículas texturizadas com rotação (fumaça, poeira, névoa de sangue),
// faíscas aditivas, detritos 3D com física (InstancedMesh), traçantes que viajam, clarões 3D,
// decals e cápsulas. Tudo em pools com limites configuráveis.
import * as THREE from 'three';

const VERT = `
attribute float aSize; attribute float aAlpha; attribute vec3 aColor; attribute float aRot;
varying float vAlpha; varying vec3 vColor; varying float vRot;
uniform float uScale;
void main(){ vAlpha=aAlpha; vColor=aColor; vRot=aRot; vec4 mv=modelViewMatrix*vec4(position,1.0);
  gl_PointSize = aSize * uScale / max(0.1,-mv.z); gl_Position=projectionMatrix*mv; }`;
const FRAG = `
varying float vAlpha; varying vec3 vColor; varying float vRot; uniform sampler2D uTex; uniform float uUseTex;
void main(){ vec2 c=gl_PointCoord-0.5;
  if (uUseTex > 0.5) { float s=sin(vRot), co=cos(vRot); vec2 r=vec2(c.x*co-c.y*s, c.x*s+c.y*co)+0.5;
    vec4 t=texture2D(uTex, r); gl_FragColor=vec4(vColor*t.rgb, t.a*vAlpha); if (gl_FragColor.a<0.01) discard; }
  else { float d=length(c); if(d>0.5) discard; gl_FragColor=vec4(vColor, vAlpha*smoothstep(0.5,0.0,d)); } }`;

function canvasTex(size, draw) {
  const c = document.createElement('canvas'); c.width = c.height = size; draw(c.getContext('2d'), size);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
// fumaça: vários lóbulos suaves com ruído (não é um círculo liso)
function smokeTexture() {
  return canvasTex(128, (x, S) => {
    for (let i = 0; i < 26; i++) {
      const a = Math.random() * 6.28, r = Math.random() * 30, px = 64 + Math.cos(a) * r, py = 64 + Math.sin(a) * r, rad = 18 + Math.random() * 26;
      const g = x.createRadialGradient(px, py, 0, px, py, rad); const v = 200 + Math.random() * 55;
      g.addColorStop(0, `rgba(${v},${v},${v},0.22)`); g.addColorStop(1, `rgba(${v},${v},${v},0)`); x.fillStyle = g; x.fillRect(0, 0, S, S);
    }
    const img = x.getImageData(0, 0, S, S);
    for (let i = 0; i < S * S; i++) { const dx = (i % S) - 64, dy = ((i / S) | 0) - 64, f = Math.max(0, 1 - Math.hypot(dx, dy) / 64); img.data[i * 4 + 3] *= f * (0.75 + Math.random() * 0.25); }
    x.putImageData(img, 0, 0);
  });
}
function decalTexture(kind) {
  return canvasTex(128, (x) => {
    if (kind === 'hole') {
      const g = x.createRadialGradient(64, 64, 2, 64, 64, 60);
      g.addColorStop(0, 'rgba(8,6,5,1)'); g.addColorStop(0.14, 'rgba(18,14,10,0.98)'); g.addColorStop(0.22, 'rgba(60,52,44,0.75)'); g.addColorStop(0.45, 'rgba(90,80,68,0.3)'); g.addColorStop(1, 'rgba(90,80,68,0)');
      x.fillStyle = g; x.beginPath(); x.arc(64, 64, 60, 0, 7); x.fill();
      x.strokeStyle = 'rgba(25,20,15,0.6)';
      for (let i = 0; i < 9; i++) { x.lineWidth = 0.6 + Math.random() * 1.4; const a = Math.random() * 7, r = 14 + Math.random() * 34; x.beginPath(); x.moveTo(64 + Math.cos(a) * 7, 64 + Math.sin(a) * 7); x.lineTo(64 + Math.cos(a + 0.2) * r * 0.6, 64 + Math.sin(a + 0.2) * r * 0.6); x.lineTo(64 + Math.cos(a) * r, 64 + Math.sin(a) * r); x.stroke(); }
      x.fillStyle = 'rgba(200,190,170,0.35)'; for (let i = 0; i < 10; i++) { const a = Math.random() * 7, r = 10 + Math.random() * 14; x.fillRect(64 + Math.cos(a) * r, 64 + Math.sin(a) * r, 2, 2); }
    } else if (kind === 'blood') {
      for (let i = 0; i < 34; i++) {
        const big = i < 3, r = big ? 18 + Math.random() * 12 : 2 + Math.random() * 9, a = Math.random() * 7, d = big ? Math.random() * 10 : 14 + Math.random() * 44;
        const cx = 64 + Math.cos(a) * d, cy = 64 + Math.sin(a) * d;
        const g = x.createRadialGradient(cx, cy, 0, cx, cy, r);
        g.addColorStop(0, 'rgba(70,4,4,0.95)'); g.addColorStop(0.75, 'rgba(95,8,6,0.9)'); g.addColorStop(1, 'rgba(60,3,3,0)');
        x.fillStyle = g; x.beginPath(); x.arc(cx, cy, r, 0, 7); x.fill();
        if (!big && Math.random() < 0.4) { x.strokeStyle = 'rgba(80,5,5,0.7)'; x.lineWidth = r * 0.5; x.beginPath(); x.moveTo(64 + Math.cos(a) * 12, 64 + Math.sin(a) * 12); x.lineTo(cx, cy); x.stroke(); }
      }
    } else if (kind === 'flash') { // estrela frontal
      const g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
      g.addColorStop(0, 'rgba(255,252,235,1)'); g.addColorStop(0.18, 'rgba(255,215,120,0.95)'); g.addColorStop(0.5, 'rgba(255,130,40,0.35)'); g.addColorStop(1, 'rgba(255,80,0,0)');
      x.fillStyle = g; x.fillRect(0, 0, 128, 128);
      for (let i = 0; i < 7; i++) { x.save(); x.translate(64, 64); x.rotate(i / 7 * 6.283 + Math.random() * 0.3); const L = 40 + Math.random() * 22;
        const gg = x.createLinearGradient(0, 0, 0, L); gg.addColorStop(0, 'rgba(255,240,190,0.95)'); gg.addColorStop(1, 'rgba(255,140,40,0)');
        x.fillStyle = gg; x.beginPath(); x.moveTo(-5, 0); x.lineTo(0, L); x.lineTo(5, 0); x.fill(); x.restore(); }
    } else if (kind === 'flashSide') { // chama lateral alongada (vista de lado)
      const g = x.createLinearGradient(0, 64, 128, 64); g.addColorStop(0, 'rgba(255,250,220,1)'); g.addColorStop(0.35, 'rgba(255,190,80,0.85)'); g.addColorStop(1, 'rgba(255,90,10,0)');
      x.fillStyle = g; x.beginPath(); x.moveTo(0, 50); x.quadraticCurveTo(70, 30, 128, 64); x.quadraticCurveTo(70, 98, 0, 78); x.fill();
      for (let i = 0; i < 5; i++) { x.fillStyle = 'rgba(255,230,160,0.5)'; x.beginPath(); const y0 = 40 + Math.random() * 48; x.moveTo(10, 64); x.lineTo(70 + Math.random() * 50, y0); x.lineTo(14, 68); x.fill(); }
    } else if (kind === 'scorch') {
      for (let i = 0; i < 40; i++) { const a = Math.random() * 6.283, d = Math.random() * 40, r = 10 + Math.random() * 24; const g = x.createRadialGradient(64 + Math.cos(a) * d, 64 + Math.sin(a) * d, 0, 64 + Math.cos(a) * d, 64 + Math.sin(a) * d, r);
        g.addColorStop(0, 'rgba(15,12,10,0.35)'); g.addColorStop(1, 'rgba(15,12,10,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); }
    } else if (kind === 'spark') {
      const g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,255,230,1)'); g.addColorStop(0.3, 'rgba(255,200,100,0.8)'); g.addColorStop(1, 'rgba(255,120,20,0)');
      x.fillStyle = g; x.fillRect(0, 0, 128, 128);
    }
  });
}

class ParticlePool {
  constructor(scene, cap, { additive = false, texture = null } = {}) {
    this.cap = cap; this.n = 0;
    this.p = new Float32Array(cap * 3); this.v = new Float32Array(cap * 3);
    this.life = new Float32Array(cap); this.max = new Float32Array(cap);
    this.size0 = new Float32Array(cap); this.size1 = new Float32Array(cap);
    this.grav = new Float32Array(cap); this.drag = new Float32Array(cap); this.a0 = new Float32Array(cap);
    this.col = new Float32Array(cap * 3); this.ground = new Uint8Array(cap); this.rot = new Float32Array(cap); this.rotV = new Float32Array(cap); this.hold = new Uint8Array(cap);
    const g = new THREE.BufferGeometry();
    const attr = (n) => new THREE.BufferAttribute(new Float32Array(cap * n), n).setUsage(THREE.DynamicDrawUsage);
    this.posAttr = attr(3); this.sizeAttr = attr(1); this.alphaAttr = attr(1); this.colAttr = attr(3); this.rotAttr = attr(1);
    g.setAttribute('position', this.posAttr); g.setAttribute('aSize', this.sizeAttr); g.setAttribute('aAlpha', this.alphaAttr); g.setAttribute('aColor', this.colAttr); g.setAttribute('aRot', this.rotAttr);
    this.mat = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      uniforms: { uScale: { value: 400 }, uTex: { value: texture }, uUseTex: { value: texture ? 1 : 0 } } });
    this.points = new THREE.Points(g, this.mat); this.points.frustumCulled = false; this.points.renderOrder = 5;
    scene.add(this.points);
  }
  spawn(x, y, z, vx, vy, vz, { life = 1, size = 0.1, sizeEnd, gravity = 9.8, drag = 0, color = [1, 1, 1], alpha = 1, ground = true, spin = 0, hold = false } = {}) {
    if (this.n >= this.cap) return;
    const i = this.n++;
    this.p[i * 3] = x; this.p[i * 3 + 1] = y; this.p[i * 3 + 2] = z; this.v[i * 3] = vx; this.v[i * 3 + 1] = vy; this.v[i * 3 + 2] = vz;
    this.life[i] = life; this.max[i] = life; this.size0[i] = size; this.size1[i] = sizeEnd ?? size;
    this.grav[i] = gravity; this.drag[i] = drag; this.col[i * 3] = color[0]; this.col[i * 3 + 1] = color[1]; this.col[i * 3 + 2] = color[2];
    this.a0[i] = alpha; this.ground[i] = ground ? 1 : 0; this.rot[i] = Math.random() * 6.28; this.rotV[i] = (Math.random() - 0.5) * spin; this.hold[i] = hold ? 1 : 0;
  }
  update(dt) {
    for (let i = 0; i < this.n; i++) {
      this.life[i] -= dt;
      if (this.life[i] <= 0) { this.copy(--this.n, i); i--; continue; }
      const k = i * 3, dr = Math.max(0, 1 - this.drag[i] * dt);
      this.v[k] *= dr; this.v[k + 1] = this.v[k + 1] * dr - this.grav[i] * dt; this.v[k + 2] *= dr;
      this.p[k] += this.v[k] * dt; this.p[k + 1] += this.v[k + 1] * dt; this.p[k + 2] += this.v[k + 2] * dt;
      this.rot[i] += this.rotV[i] * dt;
      if (this.ground[i] && this.p[k + 1] < 0.02) { this.p[k + 1] = 0.02; this.v[k + 1] *= -0.2; this.v[k] *= 0.5; this.v[k + 2] *= 0.5; }
    }
    const P = this.posAttr.array, S = this.sizeAttr.array, A = this.alphaAttr.array, C = this.colAttr.array, R = this.rotAttr.array;
    for (let i = 0; i < this.n; i++) {
      const t = 1 - this.life[i] / this.max[i];
      P[i * 3] = this.p[i * 3]; P[i * 3 + 1] = this.p[i * 3 + 1]; P[i * 3 + 2] = this.p[i * 3 + 2];
      if (this.hold[i]) { const g = Math.min(1, t * 6); S[i] = this.size0[i] + (this.size1[i] - this.size0[i]) * (1 - (1 - g) * (1 - g)); A[i] = this.a0[i] * (t < 0.05 ? t / 0.05 : t > 0.75 ? Math.max(0, 1 - (t - 0.75) / 0.25) : 1); }
      else { S[i] = this.size0[i] + (this.size1[i] - this.size0[i]) * (1 - (1 - t) * (1 - t)); A[i] = this.a0[i] * (t < 0.08 ? t / 0.08 : 1 - (t - 0.08) / 0.92); }
      C[i * 3] = this.col[i * 3]; C[i * 3 + 1] = this.col[i * 3 + 1]; C[i * 3 + 2] = this.col[i * 3 + 2]; R[i] = this.rot[i];
    }
    this.points.geometry.setDrawRange(0, this.n);
    this.posAttr.needsUpdate = this.sizeAttr.needsUpdate = this.alphaAttr.needsUpdate = this.colAttr.needsUpdate = this.rotAttr.needsUpdate = true;
  }
  copy(from, to) {
    if (from === to) return;
    for (const arr of [this.p, this.v, this.col]) { arr[to * 3] = arr[from * 3]; arr[to * 3 + 1] = arr[from * 3 + 1]; arr[to * 3 + 2] = arr[from * 3 + 2]; }
    for (const arr of [this.life, this.max, this.size0, this.size1, this.grav, this.drag, this.a0, this.ground, this.rot, this.rotV, this.hold]) arr[to] = arr[from];
  }
  clear() { this.n = 0; this.points.geometry.setDrawRange(0, 0); }
}

// Clarão 3D: estrela frontal + 2 chamas laterais cruzadas + luz. Usado no viewmodel e nos bots.
export function makeMuzzleFlash(tex, scale = 1) {
  const g = new THREE.Group();
  const mat = (map) => new THREE.MeshBasicMaterial({ map, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
  const front = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.16), mat(tex.flash)); g.add(front);
  const sideGeo = new THREE.PlaneGeometry(0.26, 0.09); sideGeo.translate(0.13, 0, 0); sideGeo.rotateY(Math.PI / 2); // estende para -Z
  for (let i = 0; i < 2; i++) { const s = new THREE.Mesh(sideGeo, mat(tex.flashSide)); s.rotation.z = i * Math.PI / 2; g.add(s); }
  g.scale.setScalar(scale); g.visible = false;
  g.userData.fire = () => { g.visible = true; front.rotation.z = Math.random() * 6.28; g.rotation.z = Math.random() * 6.28; const s = 0.75 + Math.random() * 0.5; g.scale.set(scale * s, scale * s, scale * (0.7 + Math.random() * 0.7)); };
  return g;
}

export class EffectsManager {
  constructor(scene, preset, bloodLevel) {
    this.scene = scene; this.setQuality(preset, bloodLevel);
    this.tex = { hole: decalTexture('hole'), blood: decalTexture('blood'), flash: decalTexture('flash'), flashSide: decalTexture('flashSide'), spark: decalTexture('spark'), smoke: smokeTexture() };
    this.normal = new ParticlePool(scene, 1500, {});                          // gotas e fragmentos (circulares)
    this.smoke = new ParticlePool(scene, 1400, { texture: this.tex.smoke });   // fumaça, poeira, névoa de sangue
    this.add = new ParticlePool(scene, 900, { additive: true, texture: this.tex.spark }); // faíscas e brasas
    this.decals = []; this.decalIdx = 0;
    this.decalGeo = new THREE.PlaneGeometry(1, 1);
    const dmat = (map, rough) => new THREE.MeshStandardMaterial({ map, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, roughness: rough });
    this.holeMat = dmat(this.tex.hole, 1); this.bloodMat = dmat(this.tex.blood, 0.3); this.scorchMat = dmat(decalTexture('scorch'), 1);
    // detritos 3D (lascas de concreto, madeira, metal) com física
    this.debrisCap = 260; this.debris = []; this.debrisIdx = 0;
    const dg = new THREE.DodecahedronGeometry(0.024, 0); dg.scale(1, 0.6, 0.8);
    this.debrisMesh = new THREE.InstancedMesh(dg, new THREE.MeshStandardMaterial({ roughness: 0.9 }), this.debrisCap);
    this.debrisMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.debrisMesh.frustumCulled = false; this.debrisMesh.castShadow = false;
    const hide = new THREE.Matrix4().makeScale(0, 0, 0);
    for (let i = 0; i < this.debrisCap; i++) { this.debrisMesh.setMatrixAt(i, hide); this.debrisMesh.setColorAt(i, new THREE.Color(1, 1, 1)); this.debris.push({ p: new THREE.Vector3(), v: new THREE.Vector3(), r: new THREE.Euler(), rv: new THREE.Vector3(), life: 0, s: 1 }); }
    scene.add(this.debrisMesh); this.tmpM = new THREE.Matrix4(); this.tmpQ = new THREE.Quaternion(); this.tmpS = new THREE.Vector3();
    // traçantes: riscos brilhantes que viajam do cano ao alvo (não uma linha estática)
    this.tracers = [];
    const tg = new THREE.BoxGeometry(0.012, 0.012, 1); tg.translate(0, 0, -0.5);
    const tmat = new THREE.MeshBasicMaterial({ color: 0xffd890, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
    this.tracerMat = tmat; this.tracerMats = {};
    for (let i = 0; i < 32; i++) { const m = new THREE.Mesh(tg, tmat); m.visible = false; m.frustumCulled = false; scene.add(m); this.tracers.push({ m, a: new THREE.Vector3(), d: new THREE.Vector3(), len: 0, t: 0, active: false }); }
    // clarões dos bots (pool)
    this.flashes = [];
    for (let i = 0; i < 8; i++) {
      const f = makeMuzzleFlash(this.tex, 2.2); scene.add(f);
      const light = new THREE.PointLight(0xffb060, 0, 9, 2); scene.add(light);
      this.flashes.push({ f, light, life: 0 });
    }
    this.flashIdx = 0;
    // cápsulas de latão
    this.shells = [];
    const shellGeo = new THREE.CylinderGeometry(0.0055, 0.0055, 0.03, 8); shellGeo.rotateZ(Math.PI / 2);
    const shellMat = new THREE.MeshStandardMaterial({ color: 0xc9a040, metalness: 0.95, roughness: 0.25 });
    for (let i = 0; i < 48; i++) { const m = new THREE.Mesh(shellGeo, shellMat); m.visible = false; scene.add(m); this.shells.push({ m, v: new THREE.Vector3(), life: 0, spin: new THREE.Vector3() }); }
    this.shellIdx = 0; this.onShellLand = null;
  }

  setQuality(preset, bloodLevel) { this.q = preset.particles; this.maxDecals = preset.maxDecals; this.blood = bloodLevel; }

  addDecal(kind, x, y, z, nx, ny, nz, size) {
    if (this.maxDecals <= 0) return;
    let d;
    if (this.decals.length < this.maxDecals) { d = new THREE.Mesh(this.decalGeo, null); d.renderOrder = 1; this.scene.add(d); this.decals.push(d); }
    else { d = this.decals[this.decalIdx]; this.decalIdx = (this.decalIdx + 1) % this.decals.length; }
    d.material = kind === 'blood' ? this.bloodMat : kind === 'scorch' ? this.scorchMat : this.holeMat;
    d.position.set(x + nx * 0.01, y + ny * 0.01, z + nz * 0.01);
    d.lookAt(x + nx, y + ny, z + nz); d.rotateZ(Math.random() * Math.PI * 2);
    d.scale.setScalar(size); d.visible = true;
  }

  spawnDebris(x, y, z, vx, vy, vz, color, size) {
    const d = this.debris[this.debrisIdx]; const i = this.debrisIdx; this.debrisIdx = (this.debrisIdx + 1) % this.debrisCap;
    d.p.set(x, y, z); d.v.set(vx, vy, vz); d.r.set(Math.random() * 6, Math.random() * 6, 0); d.rv.set((Math.random() - 0.5) * 30, (Math.random() - 0.5) * 30, (Math.random() - 0.5) * 30);
    d.life = 1.4 + Math.random() * 1.2; d.s = size; d.rest = false;
    this.debrisMesh.setColorAt(i, new THREE.Color(...color)); this.debrisMesh.instanceColor.needsUpdate = true;
  }

  // impacto de projétil: furo, lascas 3D, poeira texturizada, faíscas (metal/pedra) e lascas de madeira
  impact(hit, dir) {
    const { x, y, z, nx, ny, nz, material } = hit, q = this.q;
    this.addDecal('hole', x, y, z, nx, ny, nz, material === 'metal' ? 0.08 : material === 'sand' ? 0.18 : 0.14 + Math.random() * 0.04);
    const pal = { sand: [0.8, 0.69, 0.52], plaster: [0.86, 0.79, 0.66], sandstone: [0.79, 0.63, 0.45], stone: [0.76, 0.71, 0.61], concrete: [0.6, 0.6, 0.58], wood: [0.52, 0.37, 0.21], metal: [0.45, 0.47, 0.47] }[material] || [0.7, 0.7, 0.7];
    const dot = dir.x * nx + dir.y * ny + dir.z * nz;
    const rx = dir.x - 2 * dot * nx, ry = dir.y - 2 * dot * ny, rz = dir.z - 2 * dot * nz;
    const ox = x + nx * 0.02, oy = y + ny * 0.02, oz = z + nz * 0.02;
    // lascas 3D
    const nChunks = Math.round((material === 'metal' ? 2 : material === 'sand' ? 3 : 6) * q);
    for (let i = 0; i < nChunks; i++) {
      const s = 2 + Math.random() * 3.5, c = pal.map((v) => v * (0.75 + Math.random() * 0.3));
      this.spawnDebris(ox, oy, oz, (nx * 0.8 + rx * 0.4 + (Math.random() - 0.5) * 0.9) * s, (ny * 0.8 + ry * 0.3 + Math.random() * 0.9) * s, (nz * 0.8 + rz * 0.4 + (Math.random() - 0.5) * 0.9) * s, c, material === 'wood' ? 1.4 : 0.6 + Math.random() * 0.8);
    }
    // grãos finos
    for (let i = 0; i < Math.round(8 * q); i++) {
      const s = 1.5 + Math.random() * 3;
      this.normal.spawn(ox, oy, oz, (nx + rx * 0.5 + (Math.random() - 0.5)) * s, (ny + Math.random() * 0.8) * s, (nz + rz * 0.5 + (Math.random() - 0.5)) * s,
        { life: 0.4 + Math.random() * 0.4, size: 0.015, gravity: 9.8, color: pal });
    }
    // nuvem de poeira: jato rápido que desacelera e se espalha
    const puffs = Math.round((material === 'sand' ? 6 : material === 'metal' ? 2 : 4) * q);
    for (let i = 0; i < puffs; i++) {
      const sp = 1.2 + Math.random() * 2.5;
      this.smoke.spawn(ox, oy, oz, nx * sp + (Math.random() - 0.5) * 0.6, ny * sp + Math.random() * 0.5, nz * sp + (Math.random() - 0.5) * 0.6,
        { life: 1.0 + Math.random() * 1.2, size: 0.12, sizeEnd: 0.7 + Math.random() * 0.5, gravity: -0.15, drag: 3.5, color: pal.map((v) => v * 1.05), alpha: 0.6, ground: false, spin: 1.5 });
    }
    // faíscas em metal/pedra (e às vezes em concreto)
    if (material === 'metal' || material === 'stone' || Math.random() < 0.25) {
      for (let i = 0; i < Math.round((material === 'metal' ? 12 : 5) * q); i++) {
        const s = 5 + Math.random() * 7;
        this.add.spawn(ox, oy, oz, (rx * 0.6 + nx * 0.5 + (Math.random() - 0.5) * 0.8) * s, (ry * 0.5 + ny * 0.5 + Math.random() * 0.5) * s, (rz * 0.6 + nz * 0.5 + (Math.random() - 0.5) * 0.8) * s,
          { life: 0.12 + Math.random() * 0.25, size: 0.035, sizeEnd: 0.01, gravity: 14, color: [1, 0.78, 0.4] });
      }
      this.add.spawn(ox, oy, oz, 0, 0, 0, { life: 0.06, size: 0.35, sizeEnd: 0.1, gravity: 0, color: [1, 0.85, 0.55], ground: false });
    }
  }

  // sangue: esguicho direcional, névoa texturizada, gotas que caem e manchas atrás do alvo
  bloodHit(x, y, z, dir, world, head) {
    const b = this.blood; if (b <= 0) return;
    const n = Math.round((head ? 26 : 16) * b * this.q);
    for (let i = 0; i < n; i++) {
      const s = 2 + Math.random() * 4;
      this.normal.spawn(x, y, z, (dir.x + (Math.random() - 0.5) * 0.7) * s, (dir.y + Math.random() * 0.5) * s, (dir.z + (Math.random() - 0.5) * 0.7) * s,
        { life: 0.5 + Math.random() * 0.5, size: 0.02 + Math.random() * 0.035, gravity: 9.8, color: [0.38 + Math.random() * 0.15, 0.015, 0.02] });
    }
    // névoa (frente e saída)
    for (let i = 0; i < Math.round((head ? 6 : 4) * b * this.q); i++) {
      const back = i % 2 === 0 ? 1 : -0.4;
      this.smoke.spawn(x, y, z, dir.x * 1.6 * back + (Math.random() - 0.5) * 0.5, dir.y + Math.random() * 0.4, dir.z * 1.6 * back + (Math.random() - 0.5) * 0.5,
        { life: 0.5 + Math.random() * 0.4, size: 0.1, sizeEnd: head ? 0.7 : 0.5, gravity: 0.6, drag: 4, color: [0.55, 0.05, 0.05], alpha: 0.75, ground: false, spin: 2 });
    }
    if (b >= 0.35 && world) {
      const dx = dir.x, dy = dir.y - 0.3, dz = dir.z, l = Math.hypot(dx, dy, dz);
      const h = world.raycast(x, y, z, dx / l, dy / l, dz / l, 3.5);
      if (h) this.addDecal('blood', h.x, h.y, h.z, h.nx, h.ny, h.nz, (0.35 + Math.random() * 0.5) * (head ? 1.3 : 1));
      const g = world.raycast(x + dir.x * 0.6, y, z + dir.z * 0.6, 0, -1, 0, 3); // gotas no chão
      if (g && Math.random() < 0.7) this.addDecal('blood', g.x, g.y, g.z, g.nx, g.ny, g.nz, 0.2 + Math.random() * 0.25);
    }
  }

  // explosão HE: bola de fogo, onda de poeira, fumaça escura, lascas, faíscas, luz forte, marca no chão
  explosion(x, y, z, scale = 1) {
    const q = this.q, cy = Math.max(0.2, y);
    for (let i = 0; i < Math.round(26 * q * scale); i++) {
      const a = Math.random() * 6.283, b = Math.random() * 1.4, s = (2 + Math.random() * 4) * scale;
      this.add.spawn(x, cy, z, Math.cos(a) * Math.cos(b) * s, Math.sin(b) * s + 1, Math.sin(a) * Math.cos(b) * s, { life: 0.25 + Math.random() * 0.3, size: 0.9 * scale, sizeEnd: 2.2 * scale, gravity: -2, drag: 4, color: [1, 0.55 + Math.random() * 0.3, 0.2], ground: false });
    }
    for (let i = 0; i < Math.round(22 * q * scale); i++) {
      const a = Math.random() * 6.283, s = (1 + Math.random() * 3) * scale;
      this.smoke.spawn(x, cy + Math.random() * 0.6, z, Math.cos(a) * s, 0.8 + Math.random() * 2.2, Math.sin(a) * s, { life: 2.5 + Math.random() * 2.5, size: 0.8 * scale, sizeEnd: (3.5 + Math.random() * 2) * scale, gravity: -0.25, drag: 1.4, color: [0.24, 0.22, 0.2], alpha: 0.8, ground: false, spin: 0.6 });
    }
    for (let i = 0; i < Math.round(14 * q * scale); i++) { const a = Math.random() * 6.283, s = 4 + Math.random() * 4; this.smoke.spawn(x, 0.15, z, Math.cos(a) * s * scale, 0.2, Math.sin(a) * s * scale, { life: 1.6, size: 0.4, sizeEnd: 2.2 * scale, gravity: 0, drag: 3, color: [0.78, 0.68, 0.52], alpha: 0.6, ground: false, spin: 1 }); }
    for (let i = 0; i < Math.round(16 * q * scale); i++) { const a = Math.random() * 6.283, s = 4 + Math.random() * 7; this.spawnDebris(x, cy, z, Math.cos(a) * s, 3 + Math.random() * 6, Math.sin(a) * s, [0.35, 0.3, 0.25], 1 + Math.random()); }
    for (let i = 0; i < Math.round(30 * q * scale); i++) { const a = Math.random() * 6.283, b = Math.random() * 1.2, s = 8 + Math.random() * 10; this.add.spawn(x, cy, z, Math.cos(a) * Math.cos(b) * s, Math.sin(b) * s, Math.sin(a) * Math.cos(b) * s, { life: 0.3 + Math.random() * 0.5, size: 0.05, sizeEnd: 0.01, gravity: 9, color: [1, 0.8, 0.45] }); }
    const f = this.flashes[this.flashIdx++ % this.flashes.length]; f.light.position.set(x, cy + 0.5, z); f.light.intensity = 60 * scale; f.light.distance = 25 * scale; f.life = 0.16;
    this.addDecal('scorch', x, 0, z, 0, 1, 0, 2.8 * scale);
  }

  flashBurst(x, y, z) {
    const f = this.flashes[this.flashIdx++ % this.flashes.length]; f.light.position.set(x, y + 0.3, z); f.light.intensity = 120; f.light.distance = 30; f.life = 0.09;
    this.add.spawn(x, y + 0.1, z, 0, 0, 0, { life: 0.12, size: 3.5, sizeEnd: 1, gravity: 0, color: [1, 1, 0.95], ground: false });
    for (let i = 0; i < Math.round(12 * this.q); i++) { const a = Math.random() * 6.283; this.add.spawn(x, y, z, Math.cos(a) * 6, Math.random() * 5, Math.sin(a) * 6, { life: 0.25, size: 0.05, gravity: 8, color: [1, 1, 0.85] }); }
    for (let i = 0; i < 4; i++) this.smoke.spawn(x, y + 0.1, z, (Math.random() - 0.5), 0.6, (Math.random() - 0.5), { life: 2, size: 0.3, sizeEnd: 1.4, gravity: -0.2, drag: 1.5, color: [0.85, 0.85, 0.85], alpha: 0.4, ground: false });
  }

  // headshot: explosão de sangue em leque, névoa densa, gotas grossas e jatos na parede atrás
  headshotBurst(x, y, z, dir, world) {
    const b = this.blood; if (b <= 0) return;
    for (let i = 0; i < Math.round(55 * b * this.q); i++) {
      const s = 2.5 + Math.random() * 6, spread = 1.1;
      this.normal.spawn(x, y, z, (dir.x + (Math.random() - 0.5) * spread) * s, (0.4 + Math.random() * 0.9) * s * 0.7, (dir.z + (Math.random() - 0.5) * spread) * s,
        { life: 0.6 + Math.random() * 0.6, size: 0.025 + Math.random() * 0.05, gravity: 9.8, color: [0.32 + Math.random() * 0.2, 0.01, 0.015] });
    }
    for (let i = 0; i < Math.round(10 * b * this.q); i++)
      this.smoke.spawn(x, y, z, dir.x * (1 + Math.random() * 2.5) + (Math.random() - 0.5), 0.3 + Math.random() * 0.8, dir.z * (1 + Math.random() * 2.5) + (Math.random() - 0.5),
        { life: 0.9 + Math.random() * 0.5, size: 0.2, sizeEnd: 1.1 + Math.random() * 0.6, gravity: 0.5, drag: 3, color: [0.5, 0.03, 0.03], alpha: 0.85, ground: false, spin: 1.5 });
    if (world && b >= 0.35) for (let k = 0; k < 3; k++) {
      const dx = dir.x + (Math.random() - 0.5) * 0.5, dy = (Math.random() - 0.3) * 0.6, dz = dir.z + (Math.random() - 0.5) * 0.5, l = Math.hypot(dx, dy, dz);
      const h = world.raycast(x, y, z, dx / l, dy / l, dz / l, 5); if (h) this.addDecal('blood', h.x, h.y, h.z, h.nx, h.ny, h.nz, 0.6 + Math.random() * 0.6);
    }
  }

  // cabeça explodindo: pedaços (pele, carne, osso, cabelo) voando para todos os lados + névoa e respingos
  headGib(x, y, z, dir, world, skin = [0.72, 0.52, 0.4]) {
    const b = this.blood; if (b <= 0) return;
    // crânio estoura em lascas e o cérebro sai em pedaços (malhas com física)
    const out = (s, up) => { const a = Math.random() * Math.PI * 2, h = Math.random(); return [Math.cos(a) * s + dir.x * s * 0.8, up * (0.6 + h), Math.sin(a) * s + dir.z * s * 0.8]; };
    const nSkull = Math.round(5 + 4 * b), nBrain = Math.round(6 + 6 * b);
    for (let i = 0; i < nSkull; i++) { const [vx, vy, vz] = out(2.5 + Math.random() * 3.5, 4.5); this.spawnGib('skull', x, y + 0.04, z, vx, vy, vz, 0.05 + Math.random() * 0.04); }
    for (let i = 0; i < nBrain; i++) { const [vx, vy, vz] = out(1.5 + Math.random() * 3.5, 3.5); this.spawnGib('brain', x, y, z, vx, vy, vz, 0.022 + Math.random() * 0.03); }
    for (let i = 0; i < 8; i++) { const [vx, vy, vz] = out(2 + Math.random() * 4, 3); this.spawnGib('bit', x, y, z, vx, vy, vz, 0.012 + Math.random() * 0.018); }
    // névoa rosada de miolos
    for (let i = 0; i < Math.round(6 * b * this.q); i++)
      this.smoke.spawn(x, y, z, (Math.random() - 0.5) * 2.5 + dir.x * 1.5, 0.3 + Math.random() * 0.8, (Math.random() - 0.5) * 2.5 + dir.z * 1.5, { life: 0.9, size: 0.2, sizeEnd: 1.0, gravity: 0.4, drag: 3, color: [0.72, 0.42, 0.45], alpha: 0.7, ground: false, spin: 1 });
    const cols = [skin, [0.45, 0.04, 0.05], [0.6, 0.08, 0.08], [0.88, 0.84, 0.76], [0.85, 0.55, 0.58], [0.3, 0.02, 0.03]];
    for (let i = 0; i < Math.round(26 * b * Math.max(0.5, this.q)); i++) {
      const a = Math.random() * Math.PI * 2, s = 2 + Math.random() * 5;
      this.spawnDebris(x, y, z, Math.cos(a) * s * 0.7 + dir.x * 3, 1.5 + Math.random() * 5, Math.sin(a) * s * 0.7 + dir.z * 3, cols[(Math.random() * cols.length) | 0], 0.5 + Math.random() * 1.4);
    }
    for (let i = 0; i < Math.round(40 * b * this.q); i++) {
      const a = Math.random() * Math.PI * 2, s = 1.5 + Math.random() * 4.5;
      this.normal.spawn(x, y, z, Math.cos(a) * s, 0.5 + Math.random() * 4, Math.sin(a) * s, { life: 0.7 + Math.random() * 0.6, size: 0.03 + Math.random() * 0.05, gravity: 9.8, color: [0.35 + Math.random() * 0.2, 0.01, 0.02] });
    }
    for (let i = 0; i < Math.round(8 * b * this.q); i++)
      this.smoke.spawn(x, y, z, (Math.random() - 0.5) * 2, 0.2 + Math.random() * 0.6, (Math.random() - 0.5) * 2, { life: 1.1, size: 0.25, sizeEnd: 1.3, gravity: 0.3, drag: 3, color: [0.48, 0.03, 0.03], alpha: 0.8, ground: false, spin: 1 });
    if (world && b >= 0.35) for (let k = 0; k < 4; k++) {
      const a = Math.random() * Math.PI * 2, dx = Math.cos(a) * 0.6 + dir.x, dy = -0.2 + Math.random() * 0.4, dz = Math.sin(a) * 0.6 + dir.z, l = Math.hypot(dx, dy, dz);
      const h = world.raycast(x, y, z, dx / l, dy / l, dz / l, 4); if (h) this.addDecal('blood', h.x, h.y, h.z, h.nx, h.ny, h.nz, 0.5 + Math.random() * 0.7);
    }
  }

  // artéria cortada: jatos laterais pulsando no ritmo do coração, enfraquecendo até parar
  arterySpurt(p, yaw, left, time) {
    if (this.blood <= 0) return;
    const beat = Math.max(0, Math.sin(time * 9.5)), str = Math.min(1, left / 2.2) * beat; if (str < 0.15) return;
    const sx = Math.cos(yaw), sz = -Math.sin(yaw); // lateral do pescoço
    for (let i = 0; i < Math.round(4 * this.q + 1); i++) {
      const s = (2 + Math.random() * 2.5) * str;
      this.normal.spawn(p.x + sx * 0.05, p.y, p.z + sz * 0.05, sx * s + (Math.random() - 0.5) * 0.4, 0.6 * s + Math.random() * 0.5, sz * s + (Math.random() - 0.5) * 0.4,
        { life: 0.7, size: 0.025 + Math.random() * 0.035, gravity: 9.8, color: [0.42, 0.01, 0.02] });
    }
    if (Math.random() < 0.05 * str && this.blood >= 0.7) this.addDecal('blood', p.x + sx * 0.8, 0, p.z + sz * 0.8, 0, 1, 0, 0.4 + Math.random() * 0.5);
  }

  // jato de sangue saindo do pescoço (chamado por quadro por ~1,4 s)
  neckSpurt(p, k) {
    if (this.blood <= 0 || Math.random() > 0.7) return;
    for (let i = 0; i < 2; i++) this.normal.spawn(p.x, p.y, p.z, (Math.random() - 0.5) * 1.2, (1.5 + Math.random() * 2.5) * k, (Math.random() - 0.5) * 1.2, { life: 0.6, size: 0.025 + Math.random() * 0.03, gravity: 9.8, color: [0.4, 0.01, 0.02] });
  }

  bloodPool(x, z) { if (this.blood >= 0.7) this.addDecal('blood', x, 0, z, 0, 1, 0, 1.2 + Math.random() * 0.6); }

  // traçante que viaja a ~420 m/s com rastro de 2,2 m
  tracer(ax, ay, az, bx, by, bz, color = null, thick = 1) {
    const t = this.tracers.find((t) => !t.active) || this.tracers[0];
    t.m.material = color ? (this.tracerMats[color] ||= new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 1, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })) : this.tracerMat;
    t.m.scale.set(thick, thick, 1); t.thick = thick; t.speed = color ? 260 : 420; t.trail = color ? 7 : 2.2;
    t.a.set(ax, ay, az); t.d.set(bx - ax, by - ay, bz - az); t.len = t.d.length(); if (t.len < 1) return; t.d.divideScalar(t.len);
    t.t = 0; t.active = true; t.m.visible = true;
    t.m.position.copy(t.a); t.m.lookAt(bx, by, bz); t.m.rotateY(Math.PI); // geometria aponta para -Z
  }

  // clarão no cano dos bots: chama 3D apontando na direção do tiro + luz + fumaça
  worldFlash(x, y, z, dir) {
    const f = this.flashes[this.flashIdx++ % this.flashes.length];
    f.f.position.set(x, y, z);
    if (dir) f.f.lookAt(x - dir.x, y - dir.y, z - dir.z);
    f.f.userData.fire(); f.light.position.set(x, y, z); f.light.intensity = 7; f.life = 0.045;
    this.muzzleSmoke({ x, y, z }, dir);
  }

  // clarão do disparo do jogador iluminando o ambiente (paredes, chão, aliados)
  muzzleLight(x, y, z, k = 1) {
    const f = this.flashes[this.flashIdx++ % this.flashes.length];
    f.light.position.set(x, y, z); f.light.intensity = 9 * k; f.light.distance = 7 + 4 * k; f.life = 0.05;
  }
  // corpo pegando fogo (munição incendiária)
  burning(x, y, z) {
    for (let i = 0; i < 2; i++) this.add.spawn(x + (Math.random() - 0.5) * 0.35, y + Math.random() * 1.2, z + (Math.random() - 0.5) * 0.35, (Math.random() - 0.5) * 0.3, 1 + Math.random(), (Math.random() - 0.5) * 0.3,
      { life: 0.4 + Math.random() * 0.3, size: 0.12, sizeEnd: 0.02, gravity: -1, drag: 1, color: [1, 0.55 + Math.random() * 0.2, 0.15] });
    if (Math.random() < 0.3) this.smoke.spawn(x, y + 1.4, z, 0, 0.8, 0, { life: 1.2, size: 0.2, sizeEnd: 0.8, gravity: -0.3, drag: 1, color: [0.15, 0.15, 0.15], alpha: 0.5, ground: false, spin: 1 });
  }

  // fumaça fina saindo do cano quente
  barrelSmoke(x, y, z, heat) {
    this.smoke.spawn(x, y, z, (Math.random() - 0.5) * 0.08, 0.25 + Math.random() * 0.2, (Math.random() - 0.5) * 0.08,
      { life: 1.4, size: 0.03, sizeEnd: 0.22, gravity: -0.15, drag: 1.2, color: [0.8, 0.8, 0.8], alpha: Math.min(0.35, heat * 0.22), ground: false, spin: 0.6 });
  }

  muzzleSmoke(pos, dir) {
    const dx = dir ? dir.x : 0, dz = dir ? dir.z : 0;
    for (let i = 0; i < Math.round(3 * this.q); i++)
      this.smoke.spawn(pos.x, pos.y, pos.z, dx * (0.6 + Math.random()) + (Math.random() - 0.5) * 0.3, 0.2 + Math.random() * 0.3, dz * (0.6 + Math.random()) + (Math.random() - 0.5) * 0.3,
        { life: 0.9 + Math.random() * 0.6, size: 0.06, sizeEnd: 0.45, gravity: -0.35, drag: 2.5, color: [0.82, 0.8, 0.76], alpha: 0.28, ground: false, spin: 1 });
  }

  ejectShell(pos, right, up) {
    const s = this.shells[this.shellIdx++ % this.shells.length];
    s.m.position.copy(pos); s.m.visible = true; s.life = 4; s.bounced = 0;
    s.v.set(right.x * 2.4 + up.x * 1.4 + (Math.random() - 0.5) * 0.5, right.y * 2.4 + up.y * 1.4 + 1.0, right.z * 2.4 + up.z * 1.4 + (Math.random() - 0.5) * 0.5);
    s.spin.set(Math.random() * 25, Math.random() * 25, Math.random() * 25);
    this.smoke.spawn(pos.x, pos.y, pos.z, s.v.x * 0.2, 0.3, s.v.z * 0.2, { life: 0.5, size: 0.03, sizeEnd: 0.12, gravity: -0.3, drag: 2, color: [0.8, 0.8, 0.78], alpha: 0.2, ground: false });
  }

  // ---------- Pedaços de crânio e cérebro (malhas reais com física, ficam no chão) ----------
  initGibs() {
    if (this.gibGeo) return;
    // cérebro: bolota com dobras (deslocamento por ruído) + textura de giros/sulcos
    const bg = new THREE.IcosahedronGeometry(1, 2), pa = bg.attributes.position, v = new THREE.Vector3();
    for (let i = 0; i < pa.count; i++) { v.fromBufferAttribute(pa, i); const n = 1 + 0.13 * Math.sin(v.x * 9) * Math.sin(v.y * 8 + 1) * Math.sin(v.z * 7 + 2); v.multiplyScalar(n); v.y *= 0.75; pa.setXYZ(i, v.x, v.y, v.z); }
    bg.computeVertexNormals();
    const cv = document.createElement('canvas'); cv.width = cv.height = 128; const c = cv.getContext('2d');
    c.fillStyle = '#d9939a'; c.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 26; i++) { c.strokeStyle = i % 3 ? '#a8545e' : '#f0b6ba'; c.lineWidth = 2 + Math.random() * 2; c.beginPath(); let x = Math.random() * 128, y = Math.random() * 128; c.moveTo(x, y);
      for (let k = 0; k < 6; k++) { x += (Math.random() - 0.5) * 40; y += (Math.random() - 0.5) * 40; c.quadraticCurveTo(x + (Math.random() - 0.5) * 30, y + (Math.random() - 0.5) * 30, x, y); } c.stroke(); }
    c.fillStyle = 'rgba(120,10,16,0.55)'; for (let i = 0; i < 9; i++) { c.beginPath(); c.arc(Math.random() * 128, Math.random() * 128, 4 + Math.random() * 9, 0, 7); c.fill(); }
    const bt = new THREE.CanvasTexture(cv); bt.colorSpace = THREE.SRGBColorSpace;
    // crânio: lascas curvas (pedaço de esfera), osso por fora, vermelho por dentro
    const sg = new THREE.SphereGeometry(1, 10, 8, 0, 1.1, 0.4, 0.9);
    this.gibGeo = { brain: bg, skull: sg, bit: new THREE.TetrahedronGeometry(1, 0) };
    this.gibMat = {
      brain: new THREE.MeshStandardMaterial({ map: bt, roughness: 0.35, metalness: 0.0 }),
      skull: new THREE.MeshStandardMaterial({ color: 0xece3cf, roughness: 0.55, side: THREE.FrontSide }),
      skullIn: new THREE.MeshStandardMaterial({ color: 0x7a0d12, roughness: 0.4, side: THREE.BackSide }),
      bit: new THREE.MeshStandardMaterial({ color: 0x8c1016, roughness: 0.3 }),
    };
    this.gibs = []; this.gibCap = 70;
  }

  spawnGib(kind, x, y, z, vx, vy, vz, size) {
    this.initGibs();
    let m;
    if (kind === 'skull') { m = new THREE.Group(); m.add(new THREE.Mesh(this.gibGeo.skull, this.gibMat.skull), new THREE.Mesh(this.gibGeo.skull, this.gibMat.skullIn)); }
    else m = new THREE.Mesh(this.gibGeo[kind], this.gibMat[kind]);
    m.scale.setScalar(size); m.position.set(x, y, z); m.rotation.set(Math.random() * 6, Math.random() * 6, Math.random() * 6); m.castShadow = true; this.scene.add(m);
    this.gibs.push({ m, kind, v: new THREE.Vector3(vx, vy, vz), w: new THREE.Vector3((Math.random() - 0.5) * 20, (Math.random() - 0.5) * 20, (Math.random() - 0.5) * 20), life: 12 + Math.random() * 4, r: size * (kind === 'skull' ? 0.3 : 0.7), trail: kind === 'brain' ? 0.6 : 0 });
    if (this.gibs.length > this.gibCap) this.gibs.shift().m.removeFromParent();
  }

  // objeto qualquer caindo com física (carregador vazio da recarga)
  spawnMesh(obj, x, y, z, vx, vy, vz, size = 0.04) {
    this.initGibs(); obj.position.set(x, y, z); obj.traverse((o) => { if (o.isMesh) o.castShadow = true; }); this.scene.add(obj);
    this.gibs.push({ m: obj, kind: 'obj', v: new THREE.Vector3(vx, vy, vz), w: new THREE.Vector3((Math.random() - 0.5) * 8, (Math.random() - 0.5) * 8, (Math.random() - 0.5) * 8), life: 15, r: size, trail: 0 });
    if (this.gibs.length > this.gibCap) this.gibs.shift().m.removeFromParent();
  }

  updateGibs(dt) {
    if (!this.gibs) return;
    for (let i = this.gibs.length - 1; i >= 0; i--) {
      const g = this.gibs[i]; g.life -= dt;
      if (g.life <= 0) { g.m.removeFromParent(); this.gibs.splice(i, 1); continue; }
      if (g.life < 1) g.m.scale.multiplyScalar(0.97);
      if (g.rest) continue;
      g.v.y -= 9.8 * dt; g.m.position.addScaledVector(g.v, dt);
      g.m.rotation.x += g.w.x * dt; g.m.rotation.y += g.w.y * dt; g.m.rotation.z += g.w.z * dt;
      // rastro de sangue enquanto voa (pedaços de cérebro pingam)
      if (g.trail > 0 && Math.random() < 0.5) { g.trail -= dt; const p = g.m.position; this.normal.spawn(p.x, p.y, p.z, g.v.x * 0.1, 0, g.v.z * 0.1, { life: 0.4, size: 0.02, gravity: 9.8, color: [0.4, 0.02, 0.04] }); }
      const floor = g.r * 0.6;
      if (g.m.position.y < floor) {
        g.m.position.y = floor;
        if (g.v.y < -1.2) { // quica e deixa mancha
          if (g.kind !== 'obj' && this.blood >= 0.7 && Math.random() < 0.6) this.addDecal('blood', g.m.position.x, 0, g.m.position.z, 0, 1, 0, 0.25 + Math.random() * 0.3);
          g.v.y *= g.kind === 'brain' ? -0.15 : -0.35; g.v.x *= 0.55; g.v.z *= 0.55; g.w.multiplyScalar(0.5);
          if (g.kind === 'brain') g.m.scale.y *= 0.85; // amassa ao cair
        } else { g.v.set(0, 0, 0); g.rest = true; if (g.kind === 'skull') g.m.rotation.x = Math.round(g.m.rotation.x / Math.PI) * Math.PI; }
      }
    }
  }

  update(dt, camera) {
    this.updateGibs(dt);
    const sc = (window.innerHeight * Math.min(2, window.devicePixelRatio)) / (2 * Math.tan((camera.fov * Math.PI / 180) / 2));
    for (const p of [this.normal, this.smoke, this.add]) { p.mat.uniforms.uScale.value = sc; p.update(dt); }
    // detritos
    let any = false;
    for (let i = 0; i < this.debrisCap; i++) {
      const d = this.debris[i]; if (d.life <= 0) continue; any = true;
      d.life -= dt;
      if (!d.rest) {
        d.v.y -= 9.8 * dt; d.p.addScaledVector(d.v, dt); d.r.x += d.rv.x * dt; d.r.y += d.rv.y * dt; d.r.z += d.rv.z * dt;
        if (d.p.y < 0.01) { d.p.y = 0.01; d.v.y *= -0.3; d.v.x *= 0.5; d.v.z *= 0.5; d.rv.multiplyScalar(0.5); if (Math.abs(d.v.y) < 0.3) d.rest = true; }
      }
      const fade = d.life < 0.3 ? d.life / 0.3 : 1;
      this.tmpQ.setFromEuler(d.r); this.tmpS.setScalar(d.life > 0 ? d.s * fade : 0);
      this.tmpM.compose(d.p, this.tmpQ, this.tmpS); this.debrisMesh.setMatrixAt(i, this.tmpM);
    }
    if (any || this.debrisDirty) { this.debrisMesh.instanceMatrix.needsUpdate = true; this.debrisDirty = any; }
    // traçantes
    for (const t of this.tracers) if (t.active) {
      t.t += dt; const head = t.t * (t.speed || 420), tail = Math.max(0, head - (t.trail || 2.2));
      if (tail >= t.len) { t.active = false; t.m.visible = false; continue; }
      const h = Math.min(head, t.len);
      t.m.position.copy(t.a).addScaledVector(t.d, tail); t.m.scale.set(t.thick || 1, t.thick || 1, Math.max(0.05, h - tail));
    }
    for (const f of this.flashes) if (f.life > 0) { f.life -= dt; if (f.life <= 0) { f.f.visible = false; f.light.intensity = 0; f.light.distance = 9; } }
    for (const s of this.shells) if (s.life > 0) {
      s.life -= dt; s.v.y -= 9.8 * dt; s.m.position.addScaledVector(s.v, dt);
      s.m.rotation.x += s.spin.x * dt; s.m.rotation.y += s.spin.y * dt; s.m.rotation.z += s.spin.z * dt;
      if (s.m.position.y < 0.006) { s.m.position.y = 0.006; s.v.y *= -0.35; s.v.x *= 0.5; s.v.z *= 0.5; s.spin.multiplyScalar(0.5);
        if (s.bounced++ < 2 && this.onShellLand) this.onShellLand(s.m.position); if (s.bounced > 2) { s.m.rotation.x = 0; s.m.rotation.z = 0; s.spin.set(0, 0, 0); } }
      if (s.life <= 0) s.m.visible = false;
    }
  }

  clearTransient() {
    for (const p of [this.normal, this.smoke, this.add]) p.clear();
    for (const s of this.shells) { s.life = 0; s.m.visible = false; }
    for (const d of this.debris) d.life = 0; this.debrisDirty = true;
    const hide = new THREE.Matrix4().makeScale(0, 0, 0); for (let i = 0; i < this.debrisCap; i++) this.debrisMesh.setMatrixAt(i, hide); this.debrisMesh.instanceMatrix.needsUpdate = true;
    for (const t of this.tracers) { t.active = false; t.m.visible = false; }
  }
  clearDecals() { for (const d of this.decals) d.visible = false; }
}
