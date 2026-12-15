// EffectsManager — partículas (pool), decals (pool circular), traçantes, clarões e cápsulas.
// Tudo com limites configuráveis para não acumular indefinidamente.
import * as THREE from 'three';

const VERT = `
attribute float aSize; attribute float aAlpha; attribute vec3 aColor;
varying float vAlpha; varying vec3 vColor;
uniform float uScale;
void main(){ vAlpha=aAlpha; vColor=aColor; vec4 mv=modelViewMatrix*vec4(position,1.0);
  gl_PointSize = aSize * uScale / max(0.1,-mv.z); gl_Position=projectionMatrix*mv; }`;
const FRAG = `
varying float vAlpha; varying vec3 vColor; uniform float uSoft;
void main(){ vec2 c=gl_PointCoord-0.5; float d=length(c); if(d>0.5) discard;
  float a = vAlpha * (uSoft>0.5 ? smoothstep(0.5,0.0,d) : smoothstep(0.5,0.35,d));
  gl_FragColor=vec4(vColor,a); }`;

class ParticlePool {
  constructor(scene, cap, additive) {
    this.cap = cap; this.n = 0;
    this.p = new Float32Array(cap * 3); this.v = new Float32Array(cap * 3);
    this.life = new Float32Array(cap); this.max = new Float32Array(cap);
    this.size0 = new Float32Array(cap); this.size1 = new Float32Array(cap);
    this.grav = new Float32Array(cap); this.drag = new Float32Array(cap); this.a0 = new Float32Array(cap);
    this.col = new Float32Array(cap * 3); this.ground = new Uint8Array(cap);
    const g = new THREE.BufferGeometry();
    this.posAttr = new THREE.BufferAttribute(new Float32Array(cap * 3), 3).setUsage(THREE.DynamicDrawUsage);
    this.sizeAttr = new THREE.BufferAttribute(new Float32Array(cap), 1).setUsage(THREE.DynamicDrawUsage);
    this.alphaAttr = new THREE.BufferAttribute(new Float32Array(cap), 1).setUsage(THREE.DynamicDrawUsage);
    this.colAttr = new THREE.BufferAttribute(new Float32Array(cap * 3), 3).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('position', this.posAttr); g.setAttribute('aSize', this.sizeAttr); g.setAttribute('aAlpha', this.alphaAttr); g.setAttribute('aColor', this.colAttr);
    this.mat = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending, uniforms: { uScale: { value: 400 }, uSoft: { value: 1 } } });
    this.points = new THREE.Points(g, this.mat); this.points.frustumCulled = false; this.points.renderOrder = 5;
    scene.add(this.points);
  }
  spawn(x, y, z, vx, vy, vz, { life = 1, size = 0.1, sizeEnd, gravity = 9.8, drag = 0, color = [1, 1, 1], alpha = 1, ground = true } = {}) {
    if (this.n >= this.cap) return; // pool cheio: descarta
    const i = this.n++;
    this.p.set([x, y, z], i * 3); this.v.set([vx, vy, vz], i * 3);
    this.life[i] = life; this.max[i] = life; this.size0[i] = size; this.size1[i] = sizeEnd ?? size;
    this.grav[i] = gravity; this.drag[i] = drag; this.col.set(color, i * 3); this.a0[i] = alpha; this.ground[i] = ground ? 1 : 0;
  }
  update(dt) {
    for (let i = 0; i < this.n; i++) {
      this.life[i] -= dt;
      if (this.life[i] <= 0) { this.copy(--this.n, i); i--; continue; }
      const k = i * 3, dr = Math.max(0, 1 - this.drag[i] * dt);
      this.v[k] *= dr; this.v[k + 1] = this.v[k + 1] * dr - this.grav[i] * dt; this.v[k + 2] *= dr;
      this.p[k] += this.v[k] * dt; this.p[k + 1] += this.v[k + 1] * dt; this.p[k + 2] += this.v[k + 2] * dt;
      if (this.ground[i] && this.p[k + 1] < 0.02) { this.p[k + 1] = 0.02; this.v[k + 1] *= -0.2; this.v[k] *= 0.5; this.v[k + 2] *= 0.5; }
    }
    const P = this.posAttr.array, S = this.sizeAttr.array, A = this.alphaAttr.array, C = this.colAttr.array;
    for (let i = 0; i < this.n; i++) {
      const t = 1 - this.life[i] / this.max[i];
      P[i * 3] = this.p[i * 3]; P[i * 3 + 1] = this.p[i * 3 + 1]; P[i * 3 + 2] = this.p[i * 3 + 2];
      S[i] = this.size0[i] + (this.size1[i] - this.size0[i]) * t;
      A[i] = this.a0[i] * (t < 0.1 ? t / 0.1 : 1 - (t - 0.1) / 0.9);
      C[i * 3] = this.col[i * 3]; C[i * 3 + 1] = this.col[i * 3 + 1]; C[i * 3 + 2] = this.col[i * 3 + 2];
    }
    this.points.geometry.setDrawRange(0, this.n);
    this.posAttr.needsUpdate = this.sizeAttr.needsUpdate = this.alphaAttr.needsUpdate = this.colAttr.needsUpdate = true;
  }
  copy(from, to) {
    if (from === to) return;
    for (const arr of [this.p, this.v, this.col]) { arr[to * 3] = arr[from * 3]; arr[to * 3 + 1] = arr[from * 3 + 1]; arr[to * 3 + 2] = arr[from * 3 + 2]; }
    for (const arr of [this.life, this.max, this.size0, this.size1, this.grav, this.drag, this.a0, this.ground]) arr[to] = arr[from];
  }
  clear() { this.n = 0; this.points.geometry.setDrawRange(0, 0); }
}

function decalTexture(kind) {
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
  if (kind === 'hole') {
    const g = x.createRadialGradient(64, 64, 2, 64, 64, 60);
    g.addColorStop(0, 'rgba(10,8,6,1)'); g.addColorStop(0.18, 'rgba(25,20,15,0.95)'); g.addColorStop(0.3, 'rgba(70,60,50,0.55)'); g.addColorStop(1, 'rgba(80,70,60,0)');
    x.fillStyle = g; x.beginPath(); x.arc(64, 64, 60, 0, 7); x.fill();
    x.strokeStyle = 'rgba(30,25,20,0.5)'; x.lineWidth = 1.5;
    for (let i = 0; i < 7; i++) { const a = Math.random() * 7, r = 14 + Math.random() * 30; x.beginPath(); x.moveTo(64, 64); x.lineTo(64 + Math.cos(a) * r, 64 + Math.sin(a) * r); x.stroke(); }
  } else if (kind === 'blood') {
    for (let i = 0; i < 26; i++) {
      const r = i === 0 ? 30 : 3 + Math.random() * 12, a = Math.random() * 7, d = i === 0 ? 0 : 18 + Math.random() * 38;
      const g = x.createRadialGradient(64 + Math.cos(a) * d, 64 + Math.sin(a) * d, 0, 64 + Math.cos(a) * d, 64 + Math.sin(a) * d, r);
      g.addColorStop(0, 'rgba(95,6,6,0.95)'); g.addColorStop(0.7, 'rgba(70,4,4,0.85)'); g.addColorStop(1, 'rgba(50,2,2,0)');
      x.fillStyle = g; x.beginPath(); x.arc(64 + Math.cos(a) * d, 64 + Math.sin(a) * d, r, 0, 7); x.fill();
    }
  } else if (kind === 'flash') {
    const g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, 'rgba(255,250,220,1)'); g.addColorStop(0.25, 'rgba(255,200,90,0.9)'); g.addColorStop(0.6, 'rgba(255,120,30,0.25)'); g.addColorStop(1, 'rgba(255,80,0,0)');
    x.fillStyle = g; x.fillRect(0, 0, 128, 128);
    x.fillStyle = 'rgba(255,230,160,0.8)';
    for (let i = 0; i < 6; i++) { x.save(); x.translate(64, 64); x.rotate(i / 6 * Math.PI * 2 + 0.3); x.beginPath(); x.moveTo(-4, 0); x.lineTo(0, 62); x.lineTo(4, 0); x.fill(); x.restore(); }
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export class EffectsManager {
  constructor(scene, preset, bloodLevel) {
    this.scene = scene; this.setQuality(preset, bloodLevel);
    this.normal = new ParticlePool(scene, 2500, false);
    this.add = new ParticlePool(scene, 900, true); this.add.mat.uniforms.uSoft.value = 1;
    this.decals = []; this.decalIdx = 0;
    this.tex = { hole: decalTexture('hole'), blood: decalTexture('blood'), flash: decalTexture('flash') };
    this.decalGeo = new THREE.PlaneGeometry(1, 1);
    this.holeMat = new THREE.MeshStandardMaterial({ map: this.tex.hole, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, roughness: 1 });
    this.bloodMat = new THREE.MeshStandardMaterial({ map: this.tex.blood, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, roughness: 0.35, metalness: 0.1 });
    // traçantes
    this.tracers = [];
    const tg = new THREE.BufferGeometry(); tg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(6), 3));
    for (let i = 0; i < 24; i++) {
      const l = new THREE.Line(tg.clone(), new THREE.LineBasicMaterial({ color: 0xffe0a0, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
      l.frustumCulled = false; l.visible = false; scene.add(l); this.tracers.push({ line: l, life: 0 });
    }
    // clarões de mundo (bots) — sprites + luzes em pool
    this.flashes = [];
    for (let i = 0; i < 6; i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.tex.flash, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
      s.visible = false; scene.add(s);
      const light = new THREE.PointLight(0xffb060, 0, 8, 2); scene.add(light);
      this.flashes.push({ s, light, life: 0 });
    }
    this.flashIdx = 0;
    // cápsulas
    this.shells = [];
    const shellGeo = new THREE.CylinderGeometry(0.006, 0.006, 0.026, 6); shellGeo.rotateZ(Math.PI / 2);
    const shellMat = new THREE.MeshStandardMaterial({ color: 0xc9a040, metalness: 0.9, roughness: 0.3 });
    for (let i = 0; i < 40; i++) { const m = new THREE.Mesh(shellGeo, shellMat); m.visible = false; scene.add(m); this.shells.push({ m, v: new THREE.Vector3(), life: 0, spin: new THREE.Vector3() }); }
    this.shellIdx = 0;
    this.onShellLand = null;
  }

  setQuality(preset, bloodLevel) { this.q = preset.particles; this.maxDecals = preset.maxDecals; this.blood = bloodLevel; }

  addDecal(kind, x, y, z, nx, ny, nz, size) {
    if (this.maxDecals <= 0) return;
    let d;
    if (this.decals.length < this.maxDecals) { d = new THREE.Mesh(this.decalGeo, null); d.renderOrder = 1; this.scene.add(d); this.decals.push(d); }
    else { d = this.decals[this.decalIdx]; this.decalIdx = (this.decalIdx + 1) % this.decals.length; }
    d.material = kind === 'blood' ? this.bloodMat : this.holeMat;
    d.position.set(x + nx * 0.01, y + ny * 0.01, z + nz * 0.01);
    d.lookAt(x + nx, y + ny, z + nz); d.rotateZ(Math.random() * Math.PI * 2);
    d.scale.setScalar(size); d.visible = true;
  }

  // impacto de projétil em superfície
  impact(hit, dir) {
    const { x, y, z, nx, ny, nz, material } = hit, q = this.q;
    this.addDecal('hole', x, y, z, nx, ny, nz, material === 'metal' ? 0.07 : 0.11);
    const pal = { sand: [0.78, 0.67, 0.5], plaster: [0.85, 0.78, 0.65], sandstone: [0.78, 0.62, 0.44], stone: [0.75, 0.7, 0.6], concrete: [0.6, 0.6, 0.58], wood: [0.5, 0.36, 0.2], metal: [0.6, 0.6, 0.6] }[material] || [0.7, 0.7, 0.7];
    // reflexão do raio para direção dos fragmentos
    const dot = dir.x * nx + dir.y * ny + dir.z * nz;
    const rx = dir.x - 2 * dot * nx, ry = dir.y - 2 * dot * ny, rz = dir.z - 2 * dot * nz;
    const nDebris = Math.round((material === 'sand' ? 10 : 7) * q);
    for (let i = 0; i < nDebris; i++) {
      const s = 1.5 + Math.random() * 3;
      this.normal.spawn(x + nx * 0.03, y + ny * 0.03, z + nz * 0.03, (rx + (Math.random() - 0.5) * 0.9) * s, (ry + Math.random() * 0.8) * s, (rz + (Math.random() - 0.5) * 0.9) * s,
        { life: 0.5 + Math.random() * 0.5, size: material === 'wood' ? 0.035 : 0.025, gravity: 9.8, color: pal.map((c) => c * (0.7 + Math.random() * 0.3)) });
    }
    // nuvem de poeira
    for (let i = 0; i < Math.round(3 * q); i++)
      this.normal.spawn(x + nx * 0.05, y + ny * 0.05, z + nz * 0.05, nx * 0.6 + (Math.random() - 0.5) * 0.4, ny * 0.6 + Math.random() * 0.3, nz * 0.6 + (Math.random() - 0.5) * 0.4,
        { life: 0.9 + Math.random() * 0.8, size: 0.12, sizeEnd: 0.55, gravity: -0.2, drag: 2.5, color: pal, alpha: 0.45, ground: false });
    if (material === 'metal' || material === 'stone' || Math.random() < 0.2) {
      for (let i = 0; i < Math.round(6 * q); i++) {
        const s = 4 + Math.random() * 5;
        this.add.spawn(x, y, z, (rx + (Math.random() - 0.5)) * s, (ry + Math.random() * 0.5) * s, (rz + (Math.random() - 0.5)) * s,
          { life: 0.15 + Math.random() * 0.2, size: 0.03, gravity: 12, color: [1, 0.75, 0.35] });
      }
    }
  }

  // sangue: névoa + respingos direcionais + manchas no chão/parede via raycast
  bloodHit(x, y, z, dir, world, head) {
    const b = this.blood; if (b <= 0) return;
    const n = Math.round((head ? 22 : 14) * b * this.q);
    for (let i = 0; i < n; i++) {
      const s = 1.5 + Math.random() * 3.5;
      this.normal.spawn(x, y, z, (dir.x + (Math.random() - 0.5) * 0.8) * s, (dir.y + Math.random() * 0.6) * s, (dir.z + (Math.random() - 0.5) * 0.8) * s,
        { life: 0.5 + Math.random() * 0.4, size: 0.03 + Math.random() * 0.03, gravity: 9.8, color: [0.45 + Math.random() * 0.15, 0.02, 0.02] });
    }
    for (let i = 0; i < Math.round(4 * b); i++)
      this.normal.spawn(x, y, z, dir.x * 1.2 + (Math.random() - 0.5), dir.y + Math.random() * 0.5, dir.z * 1.2 + (Math.random() - 0.5),
        { life: 0.5, size: 0.12, sizeEnd: 0.45, gravity: 1, drag: 3, color: [0.42, 0.02, 0.02], alpha: 0.5, ground: false });
    if (b >= 0.35 && world) {
      // mancha atrás do alvo (parede ou chão)
      const dx = dir.x, dy = dir.y - 0.35, dz = dir.z, l = Math.hypot(dx, dy, dz);
      const h = world.raycast(x, y, z, dx / l, dy / l, dz / l, 3.5);
      if (h) this.addDecal('blood', h.x, h.y, h.z, h.nx, h.ny, h.nz, (0.35 + Math.random() * 0.5) * (head ? 1.3 : 1));
    }
  }

  bloodPool(x, z) { if (this.blood >= 0.7) this.addDecal('blood', x, 0, z, 0, 1, 0, 1.2 + Math.random() * 0.6); }

  tracer(ax, ay, az, bx, by, bz) {
    const t = this.tracers.find((t) => t.life <= 0) || this.tracers[0];
    const p = t.line.geometry.attributes.position.array; p.set([ax, ay, az, bx, by, bz]); t.line.geometry.attributes.position.needsUpdate = true;
    t.life = 0.06; t.line.visible = true; t.line.material.opacity = 0.75;
  }

  worldFlash(x, y, z) {
    const f = this.flashes[this.flashIdx++ % this.flashes.length];
    f.s.position.set(x, y, z); f.s.scale.setScalar(0.5 + Math.random() * 0.3); f.s.material.rotation = Math.random() * 6;
    f.s.visible = true; f.light.position.set(x, y, z); f.light.intensity = 5; f.life = 0.05;
    for (let i = 0; i < Math.round(3 * this.q); i++)
      this.normal.spawn(x, y, z, (Math.random() - 0.5) * 0.6, 0.3 + Math.random() * 0.4, (Math.random() - 0.5) * 0.6, { life: 0.8, size: 0.08, sizeEnd: 0.35, gravity: -0.4, drag: 2, color: [0.6, 0.6, 0.6], alpha: 0.3, ground: false });
  }

  muzzleSmoke(pos) {
    for (let i = 0; i < Math.round(2 * this.q); i++)
      this.normal.spawn(pos.x, pos.y, pos.z, (Math.random() - 0.5) * 0.3, 0.25 + Math.random() * 0.3, (Math.random() - 0.5) * 0.3, { life: 0.9, size: 0.05, sizeEnd: 0.25, gravity: -0.3, drag: 1.5, color: [0.75, 0.75, 0.72], alpha: 0.22, ground: false });
  }

  ejectShell(pos, right, up) {
    const s = this.shells[this.shellIdx++ % this.shells.length];
    s.m.position.copy(pos); s.m.visible = true; s.life = 3; s.bounced = 0;
    s.v.set(right.x * 2.2 + up.x * 1.6 + (Math.random() - 0.5) * 0.4, right.y * 2.2 + up.y * 1.6 + 0.8, right.z * 2.2 + up.z * 1.6 + (Math.random() - 0.5) * 0.4);
    s.spin.set(Math.random() * 20, Math.random() * 20, Math.random() * 20);
  }

  update(dt, camera) {
    this.normal.mat.uniforms.uScale.value = this.add.mat.uniforms.uScale.value = (window.innerHeight * Math.min(2, window.devicePixelRatio)) / (2 * Math.tan((camera.fov * Math.PI / 180) / 2));
    this.normal.update(dt); this.add.update(dt);
    for (const t of this.tracers) if (t.life > 0) { t.life -= dt; t.line.material.opacity = Math.max(0, t.life / 0.06) * 0.75; if (t.life <= 0) t.line.visible = false; }
    for (const f of this.flashes) if (f.life > 0) { f.life -= dt; if (f.life <= 0) { f.s.visible = false; f.light.intensity = 0; } }
    for (const s of this.shells) if (s.life > 0) {
      s.life -= dt; s.v.y -= 9.8 * dt; s.m.position.addScaledVector(s.v, dt);
      s.m.rotation.x += s.spin.x * dt; s.m.rotation.y += s.spin.y * dt; s.m.rotation.z += s.spin.z * dt;
      if (s.m.position.y < 0.01) { s.m.position.y = 0.01; s.v.y *= -0.35; s.v.x *= 0.5; s.v.z *= 0.5; s.spin.multiplyScalar(0.5);
        if (s.bounced++ < 2 && this.onShellLand) this.onShellLand(s.m.position); }
      if (s.life <= 0) s.m.visible = false;
    }
  }

  clearTransient() { this.normal.clear(); this.add.clear(); for (const s of this.shells) { s.life = 0; s.m.visible = false; } }
  clearDecals() { for (const d of this.decals) d.visible = false; }
}
