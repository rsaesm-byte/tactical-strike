// Modelos procedurais originais de armas — v0.2: perfis extrudados com bisel (silhueta realista),
// acessórios e marcadores de empunhadura (gripR/gripL) usados pelas mãos em 1ª e 3ª pessoa.
// Convenção: frente da arma = -Z, origem no punho (mão direita).
import * as THREE from 'three';

const M = {};
function noiseTex(base, amount, size = 128, seed = 7) {
  const c = document.createElement('canvas'); c.width = c.height = size; const x = c.getContext('2d');
  const img = x.createImageData(size, size); let s = seed;
  const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < size * size; i++) { const v = base + (r() - 0.5) * amount * 255; img.data[i * 4] = img.data[i * 4 + 1] = img.data[i * 4 + 2] = v; img.data[i * 4 + 3] = 255; }
  x.putImageData(img, 0, 0); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(6, 6); return t;
}
export function mats() {
  if (M.ready) return M;
  const rough = noiseTex(150, 0.35), rough2 = noiseTex(185, 0.25, 128, 13);
  const std = (o) => new THREE.MeshStandardMaterial(o);
  M.gunmetal = std({ color: 0x34373a, metalness: 0.75, roughness: 0.55, roughnessMap: rough });
  M.parkerized = std({ color: 0x2b2d2c, metalness: 0.55, roughness: 0.7, roughnessMap: rough });
  M.steel = std({ color: 0x9aa0a6, metalness: 0.95, roughness: 0.28 });
  M.polymer = std({ color: 0x1f2022, metalness: 0.0, roughness: 0.75, roughnessMap: rough2 });
  M.fde = std({ color: 0xa28a64, metalness: 0.0, roughness: 0.72, roughnessMap: rough2 });
  M.olive = std({ color: 0x545c3b, metalness: 0.05, roughness: 0.7, roughnessMap: rough2 });
  M.glass = std({ color: 0x1a2c36, metalness: 0.2, roughness: 0.02, emissive: 0x050a0d, envMapIntensity: 2.5 });
  M.redDot = new THREE.MeshBasicMaterial({ color: 0xff3020 });
  M.glove = std({ color: 0x2f2d28, roughness: 0.88, roughnessMap: rough2 });
  M.gloveKnuckle = std({ color: 0x1c1b18, roughness: 0.6 });
  M.sleeve = std({ color: 0x6f6851, roughness: 0.95, roughnessMap: rough2 });
  M.sleeveCT = std({ color: 0x45556a, roughness: 0.95, roughnessMap: rough2 });
  M.watch = std({ color: 0x151515, roughness: 0.4, metalness: 0.3 });
  M.blade = std({ color: 0xc2c7cc, metalness: 1, roughness: 0.15 });
  M.ready = true; return M;
}

// Perfil lateral (x = para frente, y = para cima) extrudado na largura w, com bisel.
// Ponto com 4 valores = curva quadrática (controle x,y -> destino x,y).
function profile(pts, w, mat, bevel = 0.0025) {
  const s = new THREE.Shape(); s.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) { const p = pts[i]; if (p.length === 4) s.quadraticCurveTo(p[0], p[1], p[2], p[3]); else s.lineTo(p[0], p[1]); }
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: w - bevel * 2, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2, curveSegments: 8 });
  g.translate(0, 0, -(w - bevel * 2) / 2); g.rotateY(Math.PI / 2); // x do perfil -> -Z
  return new THREE.Mesh(g, mat);
}
const add = (parent, mesh, x = 0, y = 0, z = 0) => { mesh.position.set(x, y, z); parent.add(mesh); return mesh; };
const box = (w, h, d, mat) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
function cylZ(r1, r2, len, mat, seg = 16) { const g = new THREE.CylinderGeometry(r1, r2, len, seg); g.rotateX(Math.PI / 2); return new THREE.Mesh(g, mat); }
function marker(parent, name, x, y, z) { const o = new THREE.Object3D(); o.name = name; o.position.set(x, y, z); parent.add(o); return o; }

function buildRifle(g) {
  add(g, profile([[-0.07, 0.02], [0.2, 0.02], [0.2, 0.062], [-0.05, 0.062], [-0.07, 0.05]], 0.036, M.fde));                         // receptor superior
  add(g, profile([[-0.06, -0.012], [0.03, -0.012], [0.04, -0.03], [0.12, -0.03], [0.13, -0.012], [0.19, -0.012], [0.19, 0.02], [-0.06, 0.02]], 0.034, M.fde)); // inferior + magwell
  const tg = new THREE.Mesh(new THREE.TorusGeometry(0.022, 0.0035, 6, 14, Math.PI), M.polymer); tg.rotation.set(0, Math.PI / 2, Math.PI); add(g, tg, 0, -0.012, -0.01);
  add(g, box(0.004, 0.018, 0.004, M.steel), 0, -0.018, -0.004);                                                                   // gatilho
  add(g, box(0.024, 0.008, 0.3, M.parkerized), 0, 0.066, -0.08);                                                                    // trilho picatinny
  for (let i = 0; i < 18; i++) add(g, box(0.026, 0.004, 0.006, M.parkerized), 0, 0.072, 0.06 - i * 0.016);
  add(g, profile([[0.19, -0.008], [0.5, -0.008], [0.51, 0.004], [0.51, 0.05], [0.5, 0.062], [0.19, 0.062]], 0.046, M.fde));       // guarda-mão
  for (let i = 0; i < 5; i++) for (const sx of [-1, 1]) add(g, box(0.002, 0.012, 0.035, M.polymer), sx * 0.0235, 0.026, -0.24 - i * 0.05);
  add(g, box(0.022, 0.006, 0.3, M.parkerized), 0, 0.066, -0.36);
  add(g, cylZ(0.0085, 0.0085, 0.2, M.gunmetal), 0, 0.028, -0.6);                                                                   // cano
  add(g, cylZ(0.016, 0.016, 0.07, M.parkerized, 8), 0, 0.028, -0.735);                                                              // freio de boca
  for (let i = 0; i < 3; i++) add(g, box(0.034, 0.004, 0.008, M.polymer), 0, 0.028, -0.715 - i * 0.017);
  add(g, profile([[-0.012, 0.0], [0.03, 0.0], [0.012, -0.09], [-0.028, -0.095], [-0.04, -0.082]], 0.03, M.polymer, 0.004));       // empunhadura
  add(g, cylZ(0.014, 0.014, 0.16, M.parkerized), 0, 0.03, 0.09);                                                                   // tubo da coronha
  add(g, profile([[-0.24, -0.06], [-0.08, 0.0], [-0.08, 0.055], [-0.26, 0.06], [-0.28, 0.045], [-0.28, -0.065]], 0.038, M.fde, 0.004));
  add(g, box(0.04, 0.13, 0.014, M.polymer), 0, 0.0, 0.282);                                                                         // soleira
  add(g, box(0.006, 0.012, 0.04, M.steel), 0.022, 0.05, -0.02);
  add(g, box(0.008, 0.016, 0.06, M.gunmetal), 0.019, 0.042, 0.01);                                                                 // janela de ejeção
  const magG = new THREE.Group(); add(g, magG, 0, -0.012, -0.085);                                                                 // carregador curvo
  add(magG, profile([[-0.03, 0.0], [0.03, 0.0], [0.045, -0.1], [0.06, -0.14, 0.04, -0.18], [0.0, -0.178], [-0.01, -0.13, -0.03, 0.0]], 0.026, M.polymer, 0.003));
  add(magG, box(0.03, 0.012, 0.05, M.polymer), 0, -0.177, -0.02).rotation.x = -0.4;
  const sight = new THREE.Group(); add(g, sight, 0, 0.078, -0.03);                                                                 // mira holográfica
  add(sight, profile([[-0.04, 0.0], [0.04, 0.0], [0.045, 0.012], [-0.045, 0.012]], 0.038, M.parkerized, 0.003));
  add(sight, box(0.004, 0.044, 0.07, M.parkerized), 0.017, 0.032, 0); add(sight, box(0.004, 0.044, 0.07, M.parkerized), -0.017, 0.032, 0);
  add(sight, box(0.038, 0.005, 0.07, M.parkerized), 0, 0.054, 0);
  add(sight, box(0.03, 0.036, 0.002, M.glass), 0, 0.032, -0.03);
  add(sight, new THREE.Mesh(new THREE.CircleGeometry(0.0014, 10), M.redDot), 0, 0.032, -0.0312).rotation.y = Math.PI;
  add(g, profile([[-0.015, 0], [0.015, 0], [0.012, -0.07], [-0.012, -0.07]], 0.024, M.polymer, 0.004), 0, -0.008, -0.36);       // empunhadura frontal
  add(g, cylZ(0.011, 0.011, 0.07, M.parkerized), 0.03, 0.04, -0.43);                                                               // lanterna
  add(g, new THREE.Mesh(new THREE.CircleGeometry(0.009, 14), new THREE.MeshBasicMaterial({ color: 0xd8e6ff })), 0.03, 0.04, -0.4655).rotation.y = Math.PI;
  marker(g, 'gripR', 0, -0.03, 0.01); marker(g, 'gripL', 0, -0.015, -0.3);
  return { muzzle: [0, 0.028, -0.775], eject: [0.025, 0.045, 0.0], mag: magG };
}

function buildPistol(g) {
  const slide = new THREE.Group(); add(g, slide);
  add(slide, profile([[-0.04, 0.03], [0.14, 0.03], [0.145, 0.04], [0.14, 0.062], [-0.035, 0.062], [-0.04, 0.055]], 0.03, M.gunmetal, 0.002));
  for (let i = 0; i < 7; i++) for (const sx of [-1, 1]) add(slide, box(0.002, 0.026, 0.003, M.parkerized), sx * 0.0152, 0.047, 0.025 - i * 0.006);
  add(slide, box(0.016, 0.012, 0.04, M.parkerized), 0.0, 0.058, -0.05);
  add(slide, box(0.006, 0.008, 0.006, M.steel), 0, 0.066, -0.135); add(slide, box(0.016, 0.008, 0.006, M.steel), 0, 0.066, 0.025);
  add(slide, new THREE.Mesh(new THREE.SphereGeometry(0.0013, 6, 4), new THREE.MeshBasicMaterial({ color: 0x9dff7a })), 0, 0.071, -0.135);
  add(g, profile([[-0.03, 0.01], [0.13, 0.01], [0.135, 0.03], [-0.035, 0.032]], 0.028, M.polymer, 0.002));                         // armação
  add(g, profile([[-0.025, 0.012], [0.02, 0.012], [0.0, -0.085], [-0.042, -0.09], [-0.048, -0.075], [-0.04, -0.02]], 0.03, M.polymer, 0.004));
  for (let i = 0; i < 5; i++) add(g, box(0.031, 0.003, 0.02, M.parkerized), 0, -0.01 - i * 0.015, 0.02 + i * 0.003);
  const tg = new THREE.Mesh(new THREE.TorusGeometry(0.018, 0.003, 6, 14, Math.PI), M.polymer); tg.rotation.set(0, Math.PI / 2, Math.PI); add(g, tg, 0, 0.012, -0.03);
  add(g, box(0.004, 0.016, 0.004, M.steel), 0, 0.006, -0.026);
  add(g, cylZ(0.006, 0.006, 0.02, M.steel), 0, 0.046, -0.15);
  const mag = new THREE.Group(); add(g, mag, 0, -0.088, 0.03); add(mag, box(0.03, 0.012, 0.05, M.polymer), 0, 0, 0);
  marker(g, 'gripR', 0, -0.04, 0.02); marker(g, 'gripL', -0.01, -0.045, 0.01);
  return { muzzle: [0, 0.046, -0.16], eject: [0.02, 0.055, -0.05], mag, slide };
}

function buildSniper(g) {
  const stock = new THREE.Shape();                                                                                                   // coronha thumbhole
  stock.moveTo(-0.33, -0.07); stock.lineTo(-0.33, 0.06); stock.lineTo(-0.1, 0.05); stock.lineTo(0.0, 0.02); stock.lineTo(0.42, 0.02); stock.lineTo(0.44, -0.035);
  stock.lineTo(0.1, -0.04); stock.lineTo(0.03, -0.06); stock.lineTo(-0.02, -0.11); stock.lineTo(-0.06, -0.11); stock.lineTo(-0.07, -0.05); stock.lineTo(-0.2, -0.065); stock.closePath();
  const hole = new THREE.Path(); hole.moveTo(-0.08, -0.02); hole.lineTo(-0.02, 0.0); hole.lineTo(-0.035, -0.045); hole.lineTo(-0.07, -0.05); hole.closePath(); stock.holes.push(hole);
  const sg = new THREE.ExtrudeGeometry(stock, { depth: 0.036, bevelEnabled: true, bevelThickness: 0.005, bevelSize: 0.005, bevelSegments: 2 }); sg.translate(0, 0, -0.018); sg.rotateY(Math.PI / 2);
  g.add(new THREE.Mesh(sg, M.olive));
  add(g, box(0.042, 0.13, 0.015, M.polymer), 0, -0.005, 0.335);
  add(g, box(0.03, 0.025, 0.1, M.polymer), 0, 0.068, 0.25);
  add(g, cylZ(0.019, 0.019, 0.22, M.gunmetal), 0, 0.04, -0.05);                                                                     // ação
  add(g, box(0.008, 0.008, 0.05, M.steel), 0.035, 0.04, 0.03).rotation.y = 0.5;                                                     // ferrolho
  add(g, new THREE.Mesh(new THREE.SphereGeometry(0.011, 10, 8), M.polymer), 0.055, 0.038, 0.045);
  add(g, cylZ(0.013, 0.0095, 0.62, M.gunmetal), 0, 0.04, -0.47);                                                                   // cano pesado
  add(g, cylZ(0.017, 0.017, 0.08, M.parkerized, 10), 0, 0.04, -0.82);
  for (let i = 0; i < 3; i++) add(g, box(0.036, 0.005, 0.01, M.polymer), 0, 0.04, -0.8 - i * 0.02);
  for (const sx of [-1, 1]) add(g, cylZ(0.004, 0.004, 0.2, M.parkerized, 6), sx * 0.014, -0.045, -0.34);                           // bipé dobrado
  const mag = new THREE.Group(); add(g, mag, 0, -0.04, -0.05); add(mag, box(0.032, 0.06, 0.09, M.parkerized), 0, -0.02, 0);
  const pts = [[0.0, -0.17], [0.026, -0.17], [0.026, -0.1], [0.018, -0.07], [0.016, 0.06], [0.022, 0.1], [0.022, 0.17], [0.0, 0.17]].map(([r, y]) => new THREE.Vector2(r, y));
  const scope = new THREE.Mesh(new THREE.LatheGeometry(pts, 20), M.parkerized); scope.rotation.x = Math.PI / 2; add(g, scope, 0, 0.105, -0.07);
  add(g, cylZ(0.008, 0.008, 0.02, M.parkerized), 0, 0.13, -0.08).rotation.set(0, 0, 0);
  const turret = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.02, 10), M.parkerized); turret.rotation.z = Math.PI / 2; add(g, turret, 0.026, 0.105, -0.08);
  const lensF = new THREE.Mesh(new THREE.CircleGeometry(0.024, 20), M.glass); lensF.rotation.y = Math.PI; add(g, lensF, 0, 0.105, -0.241);
  for (const z of [-0.14, 0.0]) add(g, box(0.024, 0.035, 0.016, M.parkerized), 0, 0.075, z);
  marker(g, 'gripR', 0, -0.05, 0.0); marker(g, 'gripL', 0, -0.035, -0.32);
  return { muzzle: [0, 0.04, -0.865], eject: [0.03, 0.05, -0.02], mag };
}

function buildKnife(g) {
  const blade = new THREE.Shape();
  blade.moveTo(0, -0.012); blade.lineTo(0.13, -0.012); blade.quadraticCurveTo(0.175, -0.004, 0.19, 0.012); blade.lineTo(0.15, 0.016); blade.lineTo(0.0, 0.016); blade.closePath();
  const bg = new THREE.ExtrudeGeometry(blade, { depth: 0.002, bevelEnabled: true, bevelThickness: 0.0015, bevelSize: 0.0012, bevelSegments: 1 }); bg.translate(0, 0, -0.001); bg.rotateY(Math.PI / 2);
  add(g, new THREE.Mesh(bg, M.blade), 0, 0, -0.02);
  add(g, box(0.022, 0.044, 0.012, M.gunmetal), 0, 0.002, -0.018);
  add(g, profile([[-0.11, -0.015], [0.0, -0.014], [0.0, 0.018], [-0.11, 0.016], [-0.12, 0.0]], 0.024, M.polymer, 0.004));
  for (let i = 0; i < 6; i++) add(g, box(0.026, 0.034, 0.004, M.parkerized), 0, 0.001, 0.02 + i * 0.016);
  marker(g, 'gripR', 0, 0, 0.05);
  return { muzzle: [0, 0.0, -0.2], eject: [0, 0, 0], mag: null };
}

export function buildWeaponModel(id) {
  mats();
  const g = new THREE.Group();
  const spec = { rifle: buildRifle, pistol: buildPistol, sniper: buildSniper, knife: buildKnife }[id](g);
  const muzzle = new THREE.Object3D(); muzzle.position.set(...spec.muzzle);
  const eject = new THREE.Object3D(); eject.position.set(...spec.eject);
  g.add(muzzle, eject);
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return { group: g, muzzle, eject, mag: spec.mag, slide: spec.slide || null, gripR: g.getObjectByName('gripR'), gripL: g.getObjectByName('gripL') };
}

// ---------- Mãos e braços em 1ª pessoa ----------
// Mão de luva: palma, 4 dedos com 3 falanges curvadas e polegar — envolve a empunhadura.
export function buildHand(side, curl = 1.0, scale = 1) {
  mats();
  const hand = new THREE.Group();
  const palm = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.075, 0.03), M.glove); palm.geometry.translate(0, -0.035, 0); hand.add(palm);
  add(hand, box(0.057, 0.018, 0.026, M.gloveKnuckle), 0, -0.066, -0.004);
  const lens = [0.03, 0.022, 0.018];
  for (let i = 0; i < 4; i++) {
    let parent = new THREE.Group(); parent.position.set(-0.02 + i * 0.0135, -0.072, -0.004); hand.add(parent);
    for (let k = 0; k < 3; k++) {
      parent.rotation.x = -(k === 0 ? 1.0 : 1.15) * curl;
      const seg = new THREE.Mesh(new THREE.CapsuleGeometry(0.0062, lens[k] - 0.012, 3, 6), M.glove); seg.geometry.translate(0, -lens[k] / 2, 0); parent.add(seg);
      const next = new THREE.Group(); next.position.y = -lens[k]; parent.add(next); parent = next;
    }
  }
  const thumb = new THREE.Group(); thumb.position.set(-0.028 * side, -0.02, -0.012); thumb.rotation.set(-0.7, 0, side * 0.9); hand.add(thumb);
  const t1 = new THREE.Mesh(new THREE.CapsuleGeometry(0.0075, 0.03, 3, 6), M.glove); t1.geometry.translate(0, -0.022, 0); thumb.add(t1);
  hand.scale.setScalar(scale);
  return hand;
}

export function buildArms(id, team = 'atk') {
  mats();
  const arms = new THREE.Group(); const sleeve = team === 'def' ? M.sleeveCT : M.sleeve;
  // cada braço: mão no alvo, antebraço apontando para trás/baixo em direção ao ombro (fora da tela)
  const mkArm = (side, hx, hy, hz, dir, roll = 0) => {
    const g = new THREE.Group(); g.position.set(hx, hy, hz); arms.add(g);
    // antebraço aponta de volta ao ombro (fora da tela); a mão continua à frente
    g.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...dir).normalize());
    g.rotateY(roll);
    g.add(buildHand(side));
    const wrist = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.024, 0.04, 12), M.glove); wrist.position.y = 0.02; g.add(wrist);
    const fore = new THREE.Mesh(new THREE.CapsuleGeometry(0.037, 0.5, 4, 12), sleeve); fore.position.y = 0.31; fore.scale.z = 0.88; g.add(fore);
    const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.037, 0.008, 6, 14), sleeve); cuff.rotation.x = Math.PI / 2; cuff.position.y = 0.055; g.add(cuff);
    if (side < 0) { const w = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.032, 0.012), M.watch); w.position.set(0, 0.075, 0.03); g.add(w); }
    return g;
  };
  if (id === 'pistol') { mkArm(1, 0.0, -0.035, 0.03, [0.12, -0.3, 0.95], 0); mkArm(-1, -0.028, -0.05, 0.02, [-0.3, -0.3, 0.9], 0.8); }
  else if (id === 'knife') mkArm(1, 0.0, -0.005, 0.07, [0.1, -0.3, 0.95], 0);
  else if (id === 'sniper') { mkArm(1, 0.0, -0.045, 0.03, [0.18, -0.26, 0.95], 0); mkArm(-1, -0.005, -0.045, -0.31, [-0.36, -0.12, 0.93], 1.2); }
  else { mkArm(1, 0.0, -0.04, 0.03, [0.18, -0.26, 0.95], 0); mkArm(-1, -0.005, -0.045, -0.36, [-0.36, -0.12, 0.93], 1.2); }
  arms.traverse((o) => { if (o.isMesh) o.castShadow = false; });
  return arms;
}
