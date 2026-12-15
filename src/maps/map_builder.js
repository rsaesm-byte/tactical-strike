// MapManager (render): constrói a cena visual a partir da definição de dados do mapa.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { getMaterialTextures, TEXTURE_SCALE } from './textures.js';

// BoxGeometry com UVs em metros (textura não estica)
function boxUV(w, h, d, scale) {
  const g = new THREE.BoxGeometry(w, h, d);
  const uv = g.attributes.uv;
  const dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]]; // +x -x +y -y +z -z
  for (let f = 0; f < 6; f++) for (let v = 0; v < 4; v++) {
    const i = f * 4 + v; uv.setXY(i, uv.getX(i) * dims[f][0] / scale, uv.getY(i) * dims[f][1] / scale);
  }
  return g;
}

const matCache = {};
export function pbrMaterial(kind, opts = {}) {
  const key = kind + JSON.stringify(opts);
  if (matCache[key]) return matCache[key];
  const t = getMaterialTextures(kind);
  const m = new THREE.MeshStandardMaterial({
    map: t.map, normalMap: t.normalMap, roughnessMap: t.roughnessMap,
    roughness: 1, metalness: kind === 'metal' ? 0.55 : 0.0, normalScale: new THREE.Vector2(0.9, 0.9), ...opts,
  });
  return (matCache[key] = m);
}

export function buildMap(scene, def, preset) {
  const group = new THREE.Group(); group.name = 'map';
  const byMat = {};
  const push = (mat, geo) => (byMat[mat] ||= []).push(geo);
  const decoGroups = { windows: [], trims: [], barrels: [], rings: [], trunks: [], leaves: [] };

  for (const b of def.solids) {
    const w = b.maxX - b.minX, h = b.maxY - b.minY, d = b.maxZ - b.minZ;
    const cx = (b.minX + b.maxX) / 2, cy = (b.minY + b.maxY) / 2, cz = (b.minZ + b.maxZ) / 2;
    if (b.tag === 'palm' || b.hidden) continue; // desenhada como deco
    if (b.tag === 'barrel') { addBarrel(decoGroups, cx, cz); continue; }
    const g = boxUV(w, h, d, TEXTURE_SCALE[b.material] ?? 3);
    g.translate(cx, cy, cz);
    push(b.material + (b.color != null ? '#' + b.color : ''), g);
    if (b.tag === 'building') decorateBuilding(b, decoGroups);
    if (b.tag === 'house') continue;
    if (b.tag === 'wall' && h > 5) { // coroamento do muro
      const tg = boxUV(w + 0.2, 0.25, d + 0.2, 2); tg.translate(cx, b.maxY + 0.12, cz); decoGroups.trims.push(tg);
    }
  }
  for (const [key, geos] of Object.entries(byMat)) {
    const [mat, col] = key.split('#');
    const material = def.materialFor?.(mat, col != null ? +col : null) || pbrMaterial(mat, col != null ? { color: +col } : {});
    const mesh = new THREE.Mesh(mergeGeometries(geos), material);
    mesh.castShadow = mesh.receiveShadow = true; group.add(mesh);
  }
  if (decoGroups.trims.length) {
    const m = new THREE.Mesh(mergeGeometries(decoGroups.trims), pbrMaterial('stone', { color: 0xd8c8a8 }));
    m.castShadow = m.receiveShadow = true; group.add(m);
  }
  if (decoGroups.windows.length) {
    const m = new THREE.Mesh(mergeGeometries(decoGroups.windows), new THREE.MeshStandardMaterial({ color: 0x1c1712, roughness: 0.35, metalness: 0.2 }));
    m.receiveShadow = true; group.add(m);
  }

  // Chão
  // chão de areia (o Rio corta na linha do mar para a água aparecer)
  const [gx0, gx1, gz0, gz1] = def.groundRect || [-200, 200, -200, 200], GW = gx1 - gx0, GD = gz1 - gz0;
  const groundGeo = new THREE.PlaneGeometry(GW, GD, 1, 1);
  const gk = def.groundKind || 'sand', gs = TEXTURE_SCALE[gk] || 6;
  const uv = groundGeo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * GW / gs, uv.getY(i) * GD / gs);
  const ground = new THREE.Mesh(groundGeo, pbrMaterial(gk));
  ground.rotation.x = -Math.PI / 2; ground.position.set((gx0 + gx1) / 2, 0, (gz0 + gz1) / 2); ground.receiveShadow = true; group.add(ground);
  // trilhas de terra mais escura (variação no chão) — só no Desert Compound
  if (!def.buildExtras) {
  const pathMat = pbrMaterial('sand', { color: 0xd2c2a6 });
  for (const [x, z, w, d] of [[0, 0, 80, 5], [0, 11, 70, 3.5], [0, -11, 60, 3]]) {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(w, d), pathMat);
    p.rotation.x = -Math.PI / 2; p.position.set(x, 0.01, z); p.receiveShadow = true; group.add(p);
  }

  }
  for (const dd of def.deco) {
    if (dd.type === 'palm') addPalm(decoGroups, dd.x, dd.z);
    if (dd.type === 'awning') addAwning(group, dd);
  }
  const merged = (geos, mat, shadow = true) => { if (!geos.length) return; const m = new THREE.Mesh(mergeGeometries(geos), mat); m.castShadow = shadow; m.receiveShadow = true; group.add(m); };
  merged(decoGroups.barrels, pbrMaterial('metal', { color: 0xa0b4a8 }));
  merged(decoGroups.rings, pbrMaterial('metal'), false);
  merged(decoGroups.trunks, new THREE.MeshStandardMaterial({ color: 0x7a5c3e, roughness: 0.95 }));
  merged(decoGroups.leaves, new THREE.MeshStandardMaterial({ color: 0x4f6b2c, roughness: 0.8, side: THREE.DoubleSide }));
  for (const site of def.sites || []) addSiteMarker(group, site);
  if (def.buildExtras) def.buildExtras(group, def, { mergeGeometries, pbrMaterial });
  else { addSkyline(group); addInteriorLights(group, preset); }
  scene.add(group);
  return group;
}

function decorateBuilding(b, out) {
  const w = b.maxX - b.minX, h = b.maxY - b.minY, d = b.maxZ - b.minZ;
  // parapeito
  const p = boxUV(w + 0.3, 0.45, d + 0.3, 2); p.translate((b.minX + b.maxX) / 2, b.maxY + 0.22, (b.minZ + b.maxZ) / 2); out.trims.push(p);
  // faixa entre andares
  if (h > 5.5) { const f = boxUV(w + 0.12, 0.18, d + 0.12, 2); f.translate((b.minX + b.maxX) / 2, 3.2, (b.minZ + b.maxZ) / 2); out.trims.push(f); }
  // janelas em todas as faces
  const rows = h > 5.5 ? [1.9, 4.6] : [2.0];
  const faces = [
    { axis: 'z', at: b.minZ - 0.03, from: b.minX, to: b.maxX },
    { axis: 'z', at: b.maxZ + 0.03, from: b.minX, to: b.maxX },
    { axis: 'x', at: b.minX - 0.03, from: b.minZ, to: b.maxZ },
    { axis: 'x', at: b.maxX + 0.03, from: b.minZ, to: b.maxZ },
  ];
  for (const f of faces) {
    const len = f.to - f.from, n = Math.max(1, Math.floor(len / 3.2));
    for (let i = 0; i < n; i++) {
      const c = f.from + (i + 0.5) * len / n;
      for (const y of rows) {
        if (y > h - 0.8) continue;
        const ww = 0.95, hh = y < 2.5 && i === Math.floor(n / 2) ? 2.2 : 1.25; // porta no centro do térreo
        const yy = hh > 2 ? 1.1 : y + 0.3;
        const g = new THREE.BoxGeometry(f.axis === 'z' ? ww : 0.06, hh, f.axis === 'z' ? 0.06 : ww);
        g.translate(f.axis === 'z' ? c : f.at, yy, f.axis === 'z' ? f.at : c);
        out.windows.push(g);
      }
    }
  }
}

function addBarrel(out, x, z) {
  const g = new THREE.CylinderGeometry(0.3, 0.3, 1.0, 18); g.rotateY(x * 3.1); g.translate(x, 0.5, z); out.barrels.push(g);
  for (const y of [0.25, 0.75]) { const r = new THREE.TorusGeometry(0.305, 0.02, 6, 20); r.rotateX(Math.PI / 2); r.translate(x, y, z); out.rings.push(r); }
}

function addPalm(out, x, z) {
  const segs = 8; let px = x, pz = z, py = 0;
  const lean = (x * 7 + z * 3) % 1 * 0.15;
  for (let i = 0; i < segs; i++) {
    const seg = new THREE.CylinderGeometry(0.17 - i * 0.008, 0.22 - i * 0.008, 0.78, 8); seg.translate(px, py + 0.39, pz); out.trunks.push(seg);
    py += 0.75; px += lean * 0.12;
  }
  const m = new THREE.Object3D();
  for (let i = 0; i < 9; i++) {
    const leaf = new THREE.PlaneGeometry(0.7, 3.2, 1, 4);
    const pos = leaf.attributes.position;
    for (let v = 0; v < pos.count; v++) { const yy = pos.getY(v); pos.setZ(v, -Math.pow((yy + 1.6) / 3.2, 2) * 1.1); const s = 1 - (yy + 1.6) / 3.2; pos.setX(v, pos.getX(v) * (0.3 + s * 0.7)); }
    leaf.translate(0, 1.6, 0);
    m.position.set(px, py, pz); m.rotation.order = 'YXZ'; m.rotation.set(-1.05, i / 9 * Math.PI * 2, 0); m.updateMatrix();
    leaf.applyMatrix4(m.matrix); out.leaves.push(leaf);
  }
}

function addAwning(group, a) {
  const cloth = new THREE.MeshStandardMaterial({ color: a.color, roughness: 0.9, side: THREE.DoubleSide });
  const g = new THREE.PlaneGeometry(a.w, a.d, 8, 2);
  const pos = g.attributes.position; for (let i = 0; i < pos.count; i++) pos.setZ(i, Math.sin((pos.getX(i) / a.w + 0.5) * Math.PI * 4) * 0.05);
  const m = new THREE.Mesh(g, cloth); m.rotation.x = -Math.PI / 2 + 0.18; m.position.set(a.x, 2.6, a.z); m.castShadow = m.receiveShadow = true; group.add(m);
  const pole = new THREE.MeshStandardMaterial({ color: 0x5a4632, roughness: 0.9 });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.7, 6), pole);
    p.position.set(a.x + sx * (a.w / 2 - 0.1), 1.35, a.z + sz * (a.d / 2 - 0.1)); p.castShadow = true; group.add(p);
  }
}

// silhueta de cidade e dunas além do perímetro (profundidade)
function addSkyline(group) {
  const mat = new THREE.MeshStandardMaterial({ color: 0xcdb592, roughness: 1 });
  const rng = (s => () => (s = (s * 16807) % 2147483647) / 2147483647)(42);
  const geos = [];
  for (let i = 0; i < 70; i++) {
    const ang = rng() * Math.PI * 2, r = 70 + rng() * 60;
    const w = 6 + rng() * 14, h = 5 + rng() * 16, d = 6 + rng() * 14;
    const g = new THREE.BoxGeometry(w, h, d); g.translate(Math.cos(ang) * r * 1.2, h / 2, Math.sin(ang) * r); geos.push(g);
  }
  const m = new THREE.Mesh(mergeGeometries(geos), mat); m.castShadow = false; m.receiveShadow = true; group.add(m);
  // minarete / torre de referência visual
  const tower = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 2.2, 34, 12), mat); tower.position.set(-20, 17, 95); group.add(tower);
  const cap = new THREE.Mesh(new THREE.SphereGeometry(2.2, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), mat); cap.position.set(-20, 34, 95); group.add(cap);
}

function addInteriorLights(group, preset) {
  // lâmpada quente dentro do mercado
  const bulbMat = new THREE.MeshStandardMaterial({ color: 0xffe2a8, emissive: 0xffc870, emissiveIntensity: 3 });
  for (const [x, z] of [[-3, 0], [3, 0]]) {
    const light = new THREE.PointLight(0xffc27a, 6, 12, 1.6); light.position.set(x, 3.6, z); group.add(light);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 8), bulbMat); bulb.position.set(x, 3.65, z); group.add(bulb);
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.7, 4), new THREE.MeshBasicMaterial({ color: 0x111111 })); cord.position.set(x, 4.05, z); group.add(cord);
  }
}

// letra do bombsite pintada no chão (spray) + borda tracejada da área
function addSiteMarker(group, site) {
  const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d');
  x.strokeStyle = 'rgba(190,40,30,0.55)'; x.lineWidth = 6; x.setLineDash([18, 14]); x.beginPath(); x.arc(128, 128, 120, 0, 7); x.stroke();
  x.font = 'bold 150px Impact, Arial Black, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.fillStyle = 'rgba(170,30,25,0.75)'; x.shadowColor = 'rgba(120,10,10,0.6)'; x.shadowBlur = 10; x.fillText(site.name, 128, 138);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(site.r * 2, site.r * 2), new THREE.MeshStandardMaterial({ map: t, transparent: true, depthWrite: false, roughness: 1, polygonOffset: true, polygonOffsetFactor: -2 }));
  m.rotation.x = -Math.PI / 2; m.position.set(site.x, 0.02, site.z); m.receiveShadow = true; group.add(m);
}
