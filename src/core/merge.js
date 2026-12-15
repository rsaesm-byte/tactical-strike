// Otimização: junta malhas estáticas de um grupo (mesmo material) numa só, reduzindo draw calls.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const _inv = new THREE.Matrix4(), _m = new THREE.Matrix4();

// Achata toda a subárvore de `root` (exceto ramos em `keep`) em uma malha por material.
export function flattenMerge(root, keep = new Set()) {
  root.updateMatrixWorld(true); _inv.copy(root.matrixWorld).invert();
  const byMat = new Map(), victims = [];
  root.traverse((o) => {
    if (o === root || !o.isMesh || o.isInstancedMesh) return;
    for (let p = o; p && p !== root; p = p.parent) if (keep.has(p)) return;
    _m.multiplyMatrices(_inv, o.matrixWorld);
    let g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    g.applyMatrix4(_m);
    const key = o.material.uuid;
    if (!byMat.has(key)) byMat.set(key, { mat: o.material, geos: [], shadow: false });
    const e = byMat.get(key); e.geos.push(g); e.shadow ||= o.castShadow; victims.push(o);
  });
  for (const o of victims) o.removeFromParent();
  // remove grupos que ficaram vazios (exceto os preservados e marcadores com nome)
  const empty = []; root.traverse((o) => { if (o !== root && !o.isMesh && !o.name && !keep.has(o) && o.children.length === 0 && o.type === 'Group') empty.push(o); });
  for (const o of empty) o.removeFromParent();
  for (const { mat, geos, shadow } of byMat.values()) {
    const merged = mergeGeometries(geos); if (!merged) continue;
    const mesh = new THREE.Mesh(merged, mat); mesh.castShadow = shadow; mesh.receiveShadow = false; root.add(mesh);
  }
  return root;
}

// Junta apenas os filhos diretos (malhas) de um grupo, preservando subgrupos articulados.
export function mergeDirectChildren(group) {
  const byMat = new Map(), victims = [];
  for (const o of group.children) {
    if (!o.isMesh) continue;
    o.updateMatrix();
    let g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    g.applyMatrix4(o.matrix);
    const key = o.material.uuid;
    if (!byMat.has(key)) byMat.set(key, { mat: o.material, geos: [], shadow: false });
    const e = byMat.get(key); e.geos.push(g); e.shadow ||= o.castShadow; victims.push(o);
  }
  for (const [, e] of byMat) if (e.geos.length < 2) { byMat.delete(e.mat.uuid); }
  for (const o of victims) if (byMat.has(o.material.uuid)) o.removeFromParent();
  for (const { mat, geos, shadow } of byMat.values()) { const m = new THREE.Mesh(mergeGeometries(geos), mat); m.castShadow = shadow; group.add(m); }
}
