// Modelos procedurais originais de armas — v0.2: perfis extrudados com bisel (silhueta realista),
// acessórios e marcadores de empunhadura (gripR/gripL) usados pelas mãos em 1ª e 3ª pessoa.
// Convenção: frente da arma = -Z, origem no punho (mão direita).
import * as THREE from 'three';
import { stippleNormal, wearRoughness, woodGrain, twillNormal, leatherNormal } from '../core/fabric.js';
import { WEAPONS } from '../core/config.js';
const WEAPON_MODELS = Object.fromEntries(Object.values(WEAPONS).map((w) => [w.id, w.model]));

const M = {};
function noiseTex(base, amount, size = 128, seed = 7) {
  const c = document.createElement('canvas'); c.width = c.height = size; const x = c.getContext('2d');
  const img = x.createImageData(size, size); let s = seed;
  const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < size * size; i++) { const v = base + (r() - 0.5) * amount * 255; img.data[i * 4] = img.data[i * 4 + 1] = img.data[i * 4 + 2] = v; img.data[i * 4 + 3] = 255; }
  x.putImageData(img, 0, 0); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(6, 6); return t;
}
// camuflado da manga em 1ª pessoa (mesmo padrão do uniforme do personagem)
function sleeveCamo(team) {
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
  const pal = team === 'atk' ? ['#a8936c', '#8a744f', '#c2ad86', '#6e5f45'] : ['#56657a', '#46546a', '#6d7b8e', '#353f4f'];
  let s = team === 'atk' ? 3 : 9; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  x.fillStyle = pal[0]; x.fillRect(0, 0, 128, 128);
  for (let l = 1; l < pal.length; l++) { x.fillStyle = pal[l]; for (let i = 0; i < 14; i++) { const cx = r() * 128, cy = r() * 128; x.beginPath(); for (let k = 0; k <= 10; k++) { const a = k / 10 * 6.283, rr = (5 + r() * 9) * (0.6 + Math.sin(a * 3 + cx) * 0.3); x[k ? 'lineTo' : 'moveTo'](cx + Math.cos(a) * rr * 1.6, cy + Math.sin(a) * rr); } x.fill(); } }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1, 2); return t;
}
export function mats() {
  if (M.ready) return M;
  const rough = noiseTex(150, 0.35), rough2 = noiseTex(185, 0.25, 128, 13);
  const std = (o) => new THREE.MeshStandardMaterial(o);
  // metais com desgaste (riscos e pontos polidos pelo uso) e verniz de óleo; polímeros com pontilhado
  const wear = wearRoughness(), stip = stippleNormal(), phys = (o) => new THREE.MeshPhysicalMaterial(o);
  M.gunmetal = phys({ color: 0x303336, metalness: 0.8, roughness: 0.62, roughnessMap: wear, clearcoat: 0.35, clearcoatRoughness: 0.45, bumpMap: rough, bumpScale: 0.4 });
  M.parkerized = phys({ color: 0x2a2c2b, metalness: 0.55, roughness: 0.78, roughnessMap: wear, clearcoat: 0.15, clearcoatRoughness: 0.6, bumpMap: rough, bumpScale: 0.6 });
  M.steel = std({ color: 0x9aa0a6, metalness: 0.95, roughness: 0.28 });
  M.polymer = std({ color: 0x1e1f21, metalness: 0.0, roughness: 0.72, roughnessMap: wear, normalMap: stip, normalScale: new THREE.Vector2(0.45, 0.45) });
  M.fde = std({ color: 0xa28a64, metalness: 0.0, roughness: 0.7, roughnessMap: wear, normalMap: stip, normalScale: new THREE.Vector2(0.4, 0.4) });
  M.olive = std({ color: 0x545c3b, metalness: 0.05, roughness: 0.68, roughnessMap: wear, normalMap: stip, normalScale: new THREE.Vector2(0.4, 0.4) });
  M.glass = std({ color: 0x1a2c36, metalness: 0.2, roughness: 0.02, emissive: 0x050a0d, envMapIntensity: 2.5 });
  M.redDot = new THREE.MeshBasicMaterial({ color: 0xff3020 });
  M.lens = new THREE.MeshPhysicalMaterial({ color: 0x9fd4c8, metalness: 0, roughness: 0.05, transparent: true, opacity: 0.18, depthWrite: false, envMapIntensity: 1.5, side: THREE.DoubleSide });
  M.reticle = new THREE.MeshBasicMaterial({ color: 0xff2a14 });
  M.glove = std({ color: 0x2f2d28, roughness: 0.85, normalMap: leatherNormal(), normalScale: new THREE.Vector2(0.7, 0.7) });
  M.gloveKnuckle = std({ color: 0x1c1b18, roughness: 0.6 });
  M.sleeve = std({ color: 0xc8c8c8, map: sleeveCamo('atk'), normalMap: twillNormal(), normalScale: new THREE.Vector2(0.9, 0.9), roughness: 0.95 });
  M.sleeveCT = std({ color: 0xffffff, map: sleeveCamo('def'), normalMap: twillNormal(), normalScale: new THREE.Vector2(0.9, 0.9), roughness: 0.95 });
  M.watch = std({ color: 0x151515, roughness: 0.4, metalness: 0.3 });
  M.blade = std({ color: 0xc2c7cc, metalness: 1, roughness: 0.15 });
  M.bladeDark = std({ color: 0x2a2c2e, metalness: 0.85, roughness: 0.35 });
  M.bladeWorn = std({ color: 0x8a8d8f, metalness: 0.9, roughness: 0.45, roughnessMap: rough });
  M.g10 = std({ color: 0xc0601e, roughness: 0.5 });
  M.anodized = std({ color: 0x2856a8, metalness: 0.8, roughness: 0.3 });
  M.fletchA = std({ color: 0xd83a2a, roughness: 0.8 }); M.fletchB = std({ color: 0xf2eee0, roughness: 0.8 });
  M.carbon = std({ color: 0x1c1d20, roughness: 0.45, metalness: 0.2 }); M.olive = M.olive || std({ color: 0x4a5236, roughness: 0.7 }); M.brass = M.brass || std({ color: 0xb8893a, metalness: 0.9, roughness: 0.35 });
  M.paracord = std({ color: 0x3d4a2c, roughness: 0.95 });
  M.wood = phys({ color: 0xd8d0c8, map: woodGrain(), roughness: 0.62, roughnessMap: rough2, clearcoat: 0.18, clearcoatRoughness: 0.5, envMapIntensity: 0.5 });
  M.steelDark = std({ color: 0x6d7378, metalness: 0.9, roughness: 0.35 });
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
  const sight = new THREE.Group(); sight.name = 'builtinSight'; add(g, sight, 0, 0.078, -0.03);                                                                 // mira holográfica
  add(sight, profile([[-0.04, 0.0], [0.04, 0.0], [0.045, 0.012], [-0.045, 0.012]], 0.038, M.parkerized, 0.003));
  add(sight, box(0.004, 0.044, 0.07, M.parkerized), 0.017, 0.032, 0); add(sight, box(0.004, 0.044, 0.07, M.parkerized), -0.017, 0.032, 0);
  add(sight, box(0.038, 0.005, 0.07, M.parkerized), 0, 0.054, 0);
  add(sight, box(0.03, 0.036, 0.002, M.lens), 0, 0.032, -0.03);
  holoReticle(sight, 0, 0.032, -0.0315);
  add(g, profile([[-0.015, 0], [0.015, 0], [0.012, -0.07], [-0.012, -0.07]], 0.024, M.polymer, 0.004), 0, -0.008, -0.36);       // empunhadura frontal
  add(g, cylZ(0.011, 0.011, 0.07, M.parkerized), 0.03, 0.04, -0.43);                                                               // lanterna
  add(g, new THREE.Mesh(new THREE.CircleGeometry(0.009, 14), new THREE.MeshBasicMaterial({ color: 0xd8e6ff })), 0.03, 0.04, -0.4655).rotation.y = Math.PI;
  marker(g, 'gripR', 0, -0.03, 0.01); marker(g, 'gripL', 0, -0.015, -0.3); marker(g, 'sight', 0, 0.11, -0.03);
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

function bladeGeo(shape, thick = 0.002) {
  const bg = new THREE.ExtrudeGeometry(shape, { depth: thick, bevelEnabled: true, bevelThickness: 0.0015, bevelSize: 0.0012, bevelSegments: 1, curveSegments: 10 });
  bg.translate(0, 0, -thick / 2); bg.rotateY(Math.PI / 2); return bg;
}
// 5 modelos de faca (x do perfil = para frente). Todos com marcador gripR no cabo.
function buildKnife(g, skin = 'tactical') {
  const parts = {};
  if (skin === 'karambit') {
    const sh = new THREE.Shape(); sh.moveTo(0, 0.0); sh.quadraticCurveTo(0.06, 0.035, 0.1, -0.005); sh.quadraticCurveTo(0.12, -0.03, 0.105, -0.05); sh.quadraticCurveTo(0.08, -0.012, 0.0, -0.016); sh.closePath();
    add(g, new THREE.Mesh(bladeGeo(sh, 0.003), M.bladeDark), 0, 0.005, -0.01);
    add(g, profile([[-0.09, -0.016], [0.0, -0.018], [0.0, 0.012], [-0.09, 0.006]], 0.022, M.g10, 0.004));
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.02, 0.005, 8, 18), M.bladeDark); ring.rotation.y = Math.PI / 2; add(g, ring, 0, -0.004, 0.105);
  } else if (skin === 'bayonet') {
    const sh = new THREE.Shape(); sh.moveTo(0, -0.013); sh.lineTo(0.18, -0.013); sh.quadraticCurveTo(0.21, -0.006, 0.225, 0.012); sh.lineTo(0.19, 0.015); sh.lineTo(0, 0.015); sh.closePath();
    add(g, new THREE.Mesh(bladeGeo(sh, 0.0025), M.blade), 0, 0, -0.025);
    add(g, box(0.004, 0.004, 0.15, M.steelDark), 0.0018, 0.003, -0.1);
    add(g, box(0.026, 0.06, 0.012, M.steelDark), 0, -0.003, -0.02);
    add(g, profile([[-0.12, -0.016], [0.0, -0.015], [0.0, 0.017], [-0.12, 0.017], [-0.13, 0.0]], 0.026, M.polymer, 0.004));
    for (let i = 0; i < 8; i++) add(g, box(0.028, 0.035, 0.003, M.parkerized), 0, 0.001, 0.015 + i * 0.013);
    add(g, box(0.028, 0.03, 0.02, M.steelDark), 0, 0, 0.135);
  } else if (skin === 'butterfly') {
    const sh = new THREE.Shape(); sh.moveTo(0, -0.01); sh.lineTo(0.09, -0.01); sh.quadraticCurveTo(0.115, -0.004, 0.125, 0.01); sh.lineTo(0, 0.012); sh.closePath();
    add(g, new THREE.Mesh(bladeGeo(sh), M.blade), 0, 0, -0.012);
    const handles = new THREE.Group(); add(g, handles, 0, 0, -0.012); parts.handles = handles;
    for (const sx of [-1, 1]) {
      const h = new THREE.Group(); h.position.x = sx * 0.006; handles.add(h);
      const bar = profile([[-0.12, -0.012], [0.0, -0.012], [0.0, 0.012], [-0.12, 0.012]], 0.006, M.anodized, 0.002); h.add(bar);
      for (let i = 0; i < 4; i++) add(h, box(0.0075, 0.012, 0.012, M.gunmetal), 0, 0, 0.025 + i * 0.025);
      h.userData.side = sx;
    }
    add(g, box(0.02, 0.008, 0.012, M.steel), 0, -0.012, 0.115);
  } else if (skin === 'machete') {
    const sh = new THREE.Shape(); sh.moveTo(0, -0.02); sh.lineTo(0.27, -0.03); sh.quadraticCurveTo(0.33, -0.02, 0.34, 0.025); sh.lineTo(0.0, 0.016); sh.closePath();
    add(g, new THREE.Mesh(bladeGeo(sh, 0.003), M.bladeWorn), 0, 0.0, -0.01);
    add(g, profile([[-0.13, -0.017], [0.0, -0.016], [0.0, 0.018], [-0.13, 0.014], [-0.145, -0.004]], 0.026, M.wood, 0.005));
    for (const z of [0.03, 0.09]) add(g, cylZ(0.004, 0.004, 0.03, M.steel).rotateY(Math.PI / 2), 0, 0.0, z);
  } else {
    const sh = new THREE.Shape(); sh.moveTo(0, -0.012); sh.lineTo(0.13, -0.012); sh.quadraticCurveTo(0.175, -0.004, 0.19, 0.012); sh.lineTo(0.15, 0.016); sh.lineTo(0.0, 0.016); sh.closePath();
    add(g, new THREE.Mesh(bladeGeo(sh), M.blade), 0, 0, -0.02);
    for (let i = 0; i < 6; i++) add(g, box(0.004, 0.006, 0.006, M.steelDark), 0, 0.016, -0.04 - i * 0.008).rotation.x = 0.6; // serrilha
    add(g, box(0.022, 0.044, 0.012, M.gunmetal), 0, 0.002, -0.018);
    add(g, profile([[-0.11, -0.015], [0.0, -0.014], [0.0, 0.018], [-0.11, 0.016], [-0.12, 0.0]], 0.024, M.polymer, 0.004));
    for (let i = 0; i < 6; i++) add(g, box(0.026, 0.034, 0.004, M.parkerized), 0, 0.001, 0.02 + i * 0.016);
  }
  marker(g, 'gripR', 0, 0, 0.05);
  return { muzzle: [0, 0.0, -0.2], eject: [0, 0, 0], mag: null, ...parts };
}

// Faca de arremesso: lâmina e cabo em peça única, com furo
export function buildThrowKnifeModel() {
  mats();
  const g = new THREE.Group();
  const sh = new THREE.Shape(); sh.moveTo(-0.09, -0.008); sh.lineTo(0.05, -0.009); sh.lineTo(0.1, 0.0); sh.lineTo(0.05, 0.009); sh.lineTo(-0.09, 0.008); sh.closePath();
  const hole = new THREE.Path(); hole.absarc(-0.07, 0, 0.004, 0, Math.PI * 2, true); sh.holes.push(hole);
  g.add(new THREE.Mesh(bladeGeo(sh, 0.002), M.bladeDark));
  const wrap = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.019, 0.07), M.paracord); wrap.position.z = 0.04; g.add(wrap);
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return g;
}

const colorMat = (c) => ({ fde: M.fde, olive: M.olive, polymer: M.polymer, wood: M.wood, steel: M.steelDark })[c] || M.polymer;

// Pistolas variantes (P-9, R-50 Magnum, M-18 automática)
function buildPistolVariant(g, o) {
  const k = o.big || 1, L = o.long || 0, frame = colorMat(o.color === 'steel' ? 'polymer' : o.color), slideM = o.color === 'steel' ? M.steelDark : M.gunmetal;
  const slide = new THREE.Group(); add(g, slide);
  add(slide, profile([[-0.04, 0.03], [0.14 + L, 0.03], [0.145 + L, 0.04], [0.14 + L, 0.062 * k], [-0.035, 0.062 * k], [-0.04, 0.055 * k]], 0.03 * k, slideM, 0.002));
  for (let i = 0; i < 6; i++) for (const sx of [-1, 1]) add(slide, box(0.002, 0.024 * k, 0.003, M.parkerized), sx * 0.0152 * k, 0.047 * k, 0.025 - i * 0.006);
  if (o.big) { add(slide, box(0.012, 0.006, 0.18 + L, M.steelDark), 0, 0.066 * k, -0.06 - L / 2); for (let i = 0; i < 6; i++) add(slide, box(0.032 * k, 0.003, 0.01, M.parkerized), 0, 0.04, -0.1 - i * 0.02); }
  add(slide, box(0.006, 0.008, 0.006, M.steel), 0, 0.066 * k + 0.004, -0.135 - L);
  add(g, profile([[-0.03, 0.01], [0.13 + L * 0.6, 0.01], [0.135 + L * 0.6, 0.03], [-0.035, 0.032]], 0.028 * k, frame, 0.002));
  add(g, profile([[-0.025, 0.012], [0.02, 0.012], [0.0, -0.085 * k], [-0.042, -0.09 * k], [-0.048, -0.075 * k], [-0.04, -0.02]], 0.03 * k, frame, 0.004));
  const tg = new THREE.Mesh(new THREE.TorusGeometry(0.018, 0.003, 6, 14, Math.PI), frame); tg.rotation.set(0, Math.PI / 2, Math.PI); add(g, tg, 0, 0.012, -0.03);
  add(g, cylZ(0.0065 * k, 0.0065 * k, 0.02, M.steel), 0, 0.046 * k, -0.15 - L);
  const mag = new THREE.Group(); add(g, mag, 0, -0.088 * k, 0.03);
  add(mag, box(0.03, 0.012, 0.05, M.polymer), 0, 0, 0);
  if (o.extMag) add(mag, box(0.026, 0.09, 0.04, M.polymer), 0, -0.05, 0.005);
  marker(g, 'gripR', 0, -0.04, 0.02); marker(g, 'gripL', -0.01, -0.045, 0.01);
  return { muzzle: [0, 0.046 * k, -0.16 - L], eject: [0.02, 0.055, -0.05], mag, slide };
}

// Submetralhadoras (U-45 dobrável, V-9 carregador curvo, K-90 bullpup)
function buildSMG(g, o) {
  const body = colorMat(o.color), mag = new THREE.Group();
  if (o.bullpup) {
    add(g, profile([[-0.22, -0.02], [0.2, -0.02], [0.24, 0.02], [0.22, 0.07], [-0.2, 0.07], [-0.24, 0.03]], 0.05, body, 0.008));
    add(g, profile([[-0.01, -0.02], [0.03, -0.02], [0.015, -0.09], [-0.02, -0.095], [-0.03, -0.08]], 0.03, M.polymer, 0.004));
    add(g, box(0.03, 0.025, 0.24, M.parkerized), 0, 0.085, -0.02);
    add(g, cylZ(0.008, 0.008, 0.06, M.gunmetal), 0, 0.02, -0.27);
    add(g, mag, 0, 0.075, 0.08); add(mag, box(0.04, 0.012, 0.28, new THREE.MeshStandardMaterial({ color: 0x2a3a40, transparent: true, opacity: 0.7, roughness: 0.1 })), 0, 0, -0.03);
    marker(g, 'gripR', 0, -0.04, 0.0); marker(g, 'gripL', 0, -0.02, -0.17);
    return { muzzle: [0, 0.02, -0.3], eject: [0, -0.03, 0.12], mag };
  }
  add(g, profile([[-0.06, -0.01], [0.2, -0.01], [0.2, 0.06], [-0.06, 0.06]], 0.04, body, 0.004));
  add(g, profile([[0.2, -0.0], [0.3, 0.0], [0.3, 0.05], [0.2, 0.05]], 0.044, M.polymer, 0.004));
  for (let i = 0; i < 3; i++) for (const sx of [-1, 1]) add(g, box(0.002, 0.012, 0.02, M.parkerized), sx * 0.022, 0.025, -0.22 - i * 0.03);
  add(g, cylZ(0.008, 0.008, 0.08, M.gunmetal), 0, 0.03, -0.34);
  add(g, profile([[-0.012, 0.0], [0.03, 0.0], [0.012, -0.085], [-0.028, -0.09], [-0.038, -0.078]], 0.03, M.polymer, 0.004));
  add(g, box(0.024, 0.02, 0.16, M.parkerized), 0, 0.072, -0.07);
  add(g, box(0.004, 0.02, 0.004, M.parkerized), 0, 0.082, -0.23);
  add(g, mag, 0, -0.01, -0.12);
  if (o.curved) add(mag, profile([[-0.015, 0.0], [0.015, 0.0], [0.04, -0.14, 0.03, -0.18], [0.0, -0.18], [0.01, -0.12, -0.015, 0.0]], 0.022, M.parkerized, 0.003));
  else add(mag, profile([[-0.02, 0.0], [0.02, 0.0], [0.024, -0.15], [-0.016, -0.15]], 0.026, M.polymer, 0.003));
  if (o.stock === 'fold') { add(g, box(0.01, 0.06, 0.2, M.parkerized), 0.03, 0.02, 0.1); add(g, box(0.04, 0.06, 0.012, M.polymer), 0.03, 0.02, 0.2); }
  else { add(g, cylZ(0.006, 0.006, 0.2, M.parkerized), 0.015, 0.035, 0.11); add(g, cylZ(0.006, 0.006, 0.2, M.parkerized), -0.015, 0.035, 0.11); add(g, box(0.045, 0.07, 0.014, M.polymer), 0, 0.02, 0.21); }
  marker(g, 'gripR', 0, -0.03, 0.01); marker(g, 'gripL', 0, -0.06, -0.12);
  return { muzzle: [0, 0.03, -0.38], eject: [0.024, 0.045, -0.02], mag };
}

// Escopetas (S-12 bomba com madeira, A-8 semiautomática)
function buildShotgun(g, o) {
  const furn = colorMat(o.color);
  add(g, profile([[-0.07, -0.005], [0.18, -0.005], [0.18, 0.055], [-0.05, 0.055], [-0.07, 0.04]], 0.04, M.gunmetal, 0.004));
  add(g, cylZ(0.012, 0.012, 0.5, M.gunmetal), 0, 0.04, -0.43);
  add(g, cylZ(0.011, 0.011, 0.42, M.parkerized), 0, 0.012, -0.39); // tubo de cartuchos
  const pump = new THREE.Group(); add(g, pump, 0, 0.012, -0.36);
  add(pump, cylZ(0.024, 0.024, 0.16, furn, 12));
  if (o.pump) for (let i = 0; i < 6; i++) add(pump, cylZ(0.0255, 0.0255, 0.006, M.parkerized, 12), 0, 0, -0.06 + i * 0.024);
  add(g, profile([[-0.012, 0.0], [0.03, 0.0], [0.012, -0.085], [-0.028, -0.09], [-0.038, -0.078]], 0.03, furn, 0.004));
  add(g, profile([[-0.07, 0.04], [-0.3, -0.02], [-0.32, -0.08], [-0.28, -0.09], [-0.07, -0.01]], 0.038, furn, 0.005));
  add(g, box(0.042, 0.1, 0.015, M.polymer), 0, -0.035, 0.32);
  add(g, new THREE.Mesh(new THREE.SphereGeometry(0.004, 6, 4), M.steel), 0, 0.055, -0.675);
  const tg = new THREE.Mesh(new THREE.TorusGeometry(0.02, 0.0035, 6, 14, Math.PI), M.gunmetal); tg.rotation.set(0, Math.PI / 2, Math.PI); add(g, tg, 0, -0.005, -0.015);
  marker(g, 'gripR', 0, -0.03, 0.01); marker(g, 'gripL', 0, -0.01, -0.36);
  return { muzzle: [0, 0.04, -0.68], eject: [0.025, 0.035, -0.06], mag: null, pump };
}

// Fuzil estilo K-47 (madeira, carregador bem curvo, mira de poste) e F-2 compacto
function buildRifleVariant(g, o) {
  const furn = colorMat(o.color), mag = new THREE.Group();
  const short = o.short ? 0.08 : 0;
  add(g, profile([[-0.07, -0.012], [0.22, -0.012], [0.22, 0.055], [-0.05, 0.06], [-0.07, 0.045]], 0.04, o.ak ? M.gunmetal : M.parkerized, 0.003));
  add(g, profile([[0.22, -0.01], [0.48 - short, -0.005], [0.48 - short, 0.05], [0.22, 0.055]], 0.048, furn, 0.005));
  if (o.ak) { add(g, profile([[0.22, 0.05], [0.42, 0.05], [0.42, 0.075], [0.22, 0.075]], 0.036, furn, 0.005)); add(g, box(0.006, 0.04, 0.006, M.gunmetal), 0, 0.07, -0.66); add(g, box(0.024, 0.012, 0.05, M.gunmetal), 0, 0.072, -0.2); }
  else { add(g, box(0.024, 0.01, 0.42 - short, M.parkerized), 0, 0.064, -0.18); add(g, box(0.03, 0.04, 0.03, M.parkerized), 0, 0.085, -0.02); }
  add(g, cylZ(0.009, 0.009, 0.24 - short, M.gunmetal), 0, 0.028, -0.6 + short / 2);
  if (o.ak) add(g, cylZ(0.006, 0.006, 0.3, M.gunmetal), 0, 0.056, -0.36); // tubo de gás
  add(g, cylZ(0.014, 0.012, 0.05, M.parkerized, 8), 0, 0.028, -0.73 + short);
  add(g, profile([[-0.012, 0.0], [0.03, 0.0], [0.012, -0.09], [-0.028, -0.095], [-0.04, -0.082]], 0.03, o.ak ? M.wood : M.polymer, 0.004));
  if (o.ak) add(g, profile([[-0.07, 0.04], [-0.33, -0.03], [-0.34, -0.09], [-0.3, -0.1], [-0.07, -0.01]], 0.036, M.wood, 0.005));
  else { add(g, cylZ(0.013, 0.013, 0.15, M.parkerized), 0, 0.03, 0.1); add(g, profile([[-0.23, -0.05], [-0.08, 0.0], [-0.08, 0.05], [-0.25, 0.055], [-0.26, -0.06]], 0.036, furn, 0.004)); }
  add(g, mag, 0, -0.012, -0.09);
  add(mag, profile(o.ak ? [[-0.032, 0.0], [0.028, 0.0], [0.06, -0.1], [0.1, -0.16, 0.08, -0.2], [0.03, -0.19], [0.0, -0.12, -0.032, 0.0]] : [[-0.03, 0.0], [0.03, 0.0], [0.045, -0.1], [0.05, -0.13, 0.035, -0.16], [0.0, -0.158], [-0.01, -0.12, -0.03, 0.0]], 0.026, o.ak ? M.parkerized : M.polymer, 0.003));
  marker(g, 'gripR', 0, -0.03, 0.01); marker(g, 'gripL', 0, -0.01, -0.33 + short);
  return { muzzle: [0, 0.028, -0.76 + short], eject: [0.025, 0.04, 0.0], mag };
}

// Bullpup com luneta (G-3)
function buildBullpupRifle(g, o) {
  const body = colorMat(o.color), mag = new THREE.Group();
  add(g, profile([[-0.3, -0.03], [0.2, -0.03], [0.26, 0.0], [0.26, 0.06], [-0.28, 0.07], [-0.32, 0.02]], 0.05, body, 0.008));
  add(g, profile([[0.12, -0.03], [0.17, -0.03], [0.16, -0.11], [0.12, -0.11]], 0.03, body, 0.006)); // empunhadura frontal integrada
  add(g, profile([[-0.012, -0.03], [0.03, -0.03], [0.012, -0.11], [-0.028, -0.115], [-0.04, -0.1]], 0.03, M.polymer, 0.004));
  add(g, cylZ(0.009, 0.009, 0.22, M.gunmetal), 0, 0.03, -0.37); add(g, cylZ(0.014, 0.014, 0.05, M.parkerized, 8), 0, 0.03, -0.49);
  const pts = [[0, -0.1], [0.02, -0.1], [0.02, -0.06], [0.014, -0.04], [0.014, 0.05], [0.018, 0.08], [0.018, 0.1], [0, 0.1]].map(([r, y]) => new THREE.Vector2(r, y));
  const sc = new THREE.Mesh(new THREE.LatheGeometry(pts, 16), M.parkerized); sc.rotation.x = Math.PI / 2; add(g, sc, 0, 0.11, -0.05);
  add(g, box(0.02, 0.04, 0.12, M.parkerized), 0, 0.085, -0.05);
  add(g, mag, 0, -0.03, 0.12); add(mag, profile([[-0.03, 0], [0.03, 0], [0.04, -0.13], [0.0, -0.14]], 0.026, M.polymer, 0.003));
  marker(g, 'gripR', 0, -0.06, 0.0); marker(g, 'gripL', 0, -0.07, -0.14);
  return { muzzle: [0, 0.03, -0.52], eject: [0.03, 0.04, 0.14], mag };
}

// Sniper leve (S-08)
function buildScout(g) {
  add(g, profile([[-0.3, -0.06], [-0.3, 0.05], [0.0, 0.02], [0.36, 0.02], [0.38, -0.02], [0.08, -0.03], [0.02, -0.05], [-0.02, -0.1], [-0.06, -0.1], [-0.08, -0.04], [-0.2, -0.05]], 0.034, M.polymer, 0.005));
  add(g, cylZ(0.016, 0.016, 0.2, M.gunmetal), 0, 0.035, -0.04);
  add(g, cylZ(0.009, 0.007, 0.5, M.gunmetal), 0, 0.035, -0.4); add(g, cylZ(0.012, 0.012, 0.04, M.parkerized), 0, 0.035, -0.66);
  add(g, box(0.007, 0.007, 0.04, M.steel), 0.03, 0.035, 0.03).rotation.y = 0.5;
  const pts = [[0, -0.12], [0.021, -0.12], [0.021, -0.07], [0.014, -0.05], [0.014, 0.05], [0.019, 0.08], [0.019, 0.12], [0, 0.12]].map(([r, y]) => new THREE.Vector2(r, y));
  const sc = new THREE.Mesh(new THREE.LatheGeometry(pts, 16), M.parkerized); sc.rotation.x = Math.PI / 2; add(g, sc, 0, 0.09, -0.06);
  for (const z of [-0.11, 0.0]) add(g, box(0.02, 0.03, 0.014, M.parkerized), 0, 0.066, z);
  const mag = new THREE.Group(); add(g, mag, 0, -0.035, -0.04); add(mag, box(0.03, 0.05, 0.07, M.parkerized), 0, -0.015, 0);
  marker(g, 'gripR', 0, -0.05, 0.0); marker(g, 'gripL', 0, -0.03, -0.28);
  return { muzzle: [0, 0.035, -0.68], eject: [0.03, 0.045, -0.02], mag };
}

// Metralhadora (M-60 Juggernaut): caixa de munição, cano com camisa, alça, bipé
function buildLMG(g) {
  add(g, profile([[-0.08, -0.015], [0.26, -0.015], [0.26, 0.075], [-0.06, 0.075], [-0.08, 0.06]], 0.06, M.parkerized, 0.005));
  add(g, box(0.064, 0.02, 0.28, M.gunmetal), 0, 0.085, -0.08); // tampa de alimentação
  const shroud = cylZ(0.024, 0.024, 0.3, M.polymer, 10); add(g, shroud, 0, 0.035, -0.42);
  for (let i = 0; i < 6; i++) add(g, box(0.05, 0.006, 0.02, M.gunmetal), 0, 0.035, -0.3 - i * 0.045);
  add(g, cylZ(0.011, 0.011, 0.28, M.gunmetal), 0, 0.035, -0.68); add(g, cylZ(0.016, 0.014, 0.06, M.parkerized, 8), 0, 0.035, -0.84);
  add(g, box(0.012, 0.05, 0.012, M.parkerized), 0, 0.12, -0.16); add(g, box(0.012, 0.012, 0.14, M.parkerized), 0, 0.145, -0.1); // alça
  add(g, profile([[-0.012, 0.0], [0.03, 0.0], [0.012, -0.09], [-0.028, -0.095], [-0.04, -0.082]], 0.032, M.polymer, 0.004));
  add(g, profile([[-0.08, 0.06], [-0.34, 0.01], [-0.35, -0.08], [-0.3, -0.09], [-0.08, -0.01]], 0.045, M.polymer, 0.005));
  for (const sx of [-1, 1]) { const leg = cylZ(0.005, 0.005, 0.24, M.parkerized, 6); leg.rotation.set(Math.PI / 2 - 0.25, 0, sx * 0.25); add(g, leg, sx * 0.03, 0.0, -0.58); }
  const mag = new THREE.Group(); add(g, mag, 0.0, -0.03, -0.1);
  add(mag, box(0.08, 0.12, 0.13, M.olive), -0.01, -0.05, 0); add(mag, box(0.03, 0.02, 0.06, M.gunmetal), 0.035, 0.02, 0);
  marker(g, 'gripR', 0, -0.03, 0.01); marker(g, 'gripL', 0, -0.01, -0.38);
  return { muzzle: [0, 0.035, -0.87], eject: [0.035, 0.03, -0.02], mag };
}

// Granadas (corpo na mão; frente = -Z)
export function buildGrenadeModel(type) {
  mats();
  const g = new THREE.Group();
  const body = { he: 0x3f4a2c, flash: 0x5d6166, smoke: 0x4a5560, molotov: 0x6b5428, decoy: 0x3a3a3a }[type];
  const m = new THREE.MeshStandardMaterial({ color: body, roughness: 0.6, metalness: type === 'he' ? 0.2 : 0.5 });
  if (type === 'he') { const s = new THREE.Mesh(new THREE.SphereGeometry(0.032, 14, 10), m); s.scale.y = 1.15; add(g, s, 0, 0.0, 0); }
  else if (type === 'molotov') {
    const glass = new THREE.MeshStandardMaterial({ color: 0x5b3d14, roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.85 });
    add(g, new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.03, 0.1, 14), glass), 0, -0.01, 0);
    add(g, new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.026, 0.05, 12), glass), 0, 0.065, 0);
    add(g, new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.01, 0.04, 6), new THREE.MeshStandardMaterial({ color: 0xd9cfb8, roughness: 1 })), 0, 0.105, 0);
    const flame = new THREE.Mesh(new THREE.SphereGeometry(0.014, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffa040, toneMapped: false })); flame.scale.y = 1.8; add(g, flame, 0, 0.135, 0);
  } else {
    add(g, new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.1, 14), m), 0, 0, 0);
    const bandC = { flash: 0xd8d8d0, smoke: 0x8fa2b8, decoy: 0xb02020 }[type];
    add(g, new THREE.Mesh(new THREE.CylinderGeometry(0.0265, 0.0265, 0.012, 14), new THREE.MeshStandardMaterial({ color: bandC, roughness: 0.6 })), 0, 0.02, 0);
  }
  if (type !== 'molotov') { // espoleta, alavanca e pino
    add(g, new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.014, 0.02, 10), M.steelDark), 0, 0.06, 0);
    add(g, box(0.008, 0.07, 0.012, M.steelDark), 0.018, 0.03, 0).rotation.z = 0.12;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.012, 0.0022, 6, 14), M.steel); ring.rotation.y = Math.PI / 2; add(g, ring, -0.02, 0.07, 0);
  }
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return g;
}

export function buildWeaponModel(id, opts = {}) {
  mats();
  const g = new THREE.Group();
  const base = { rifle: buildRifle, pistol: buildPistol, sniper: buildSniper, bow: buildBow, xbow: buildRepeatingCrossbow, gl: buildGrenadeLauncher }[id];
  let spec;
  if (id === 'knife') spec = buildKnife(g, opts.skin);
  else if (base) spec = base(g);
  else {
    const o = WEAPON_MODELS[id] || { kind: 'pistol' };
    spec = ({ pistol: buildPistolVariant, smg: buildSMG, shotgun: buildShotgun, rifle: o.bullpup ? buildBullpupRifle : buildRifleVariant, sniper: buildScout, lmg: buildLMG })[o.kind](g, o);
  }
  if (id !== 'knife' && !['bow', 'xbow'].includes(id)) addDetails(g, spec, id, opts.optic);
  const muzzle = new THREE.Object3D(); muzzle.position.set(...spec.muzzle);
  const eject = new THREE.Object3D(); eject.position.set(...spec.eject);
  g.add(muzzle, eject);
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return { group: g, muzzle, eject, mag: spec.mag, slide: spec.slide || null, pump: spec.pump || null, handles: spec.handles || null, draw: spec.draw || null, sight: g.getObjectByName('sight')?.position.clone() || (id === 'bow' ? new THREE.Vector3(0.012, 0.03, -0.3) : id === 'xbow' ? new THREE.Vector3(0, 0.13, -0.3) : null), gripR: g.getObjectByName('gripR'), gripL: g.getObjectByName('gripL') };
}

// ---------- Detalhes 3D comuns: janela de ejeção com ferrolho, pinos e parafusos, alavancas,
// boca do cano (quebra-chamas com fendas e furo escuro), trilho picatinny e retém do carregador ----------
// retículo de mira holográfica: ponto central + anel (sempre desenhado por cima, como a projeção real)
function holoReticle(parent, x, y, z) {
  const r = new THREE.Group(); r.position.set(x, y, z); parent.add(r); // virado para o olho (+Z)
  r.add(new THREE.Mesh(new THREE.CircleGeometry(0.0009, 12), M.reticle));
  r.add(new THREE.Mesh(new THREE.RingGeometry(0.0062, 0.0072, 32), M.reticle));
  for (let i = 0; i < 4; i++) { const t = new THREE.Mesh(new THREE.PlaneGeometry(0.0008, 0.002), M.reticle); const a = i * Math.PI / 2; t.position.set(Math.cos(a) * 0.0082, Math.sin(a) * 0.0082, 0); t.rotation.z = a + Math.PI / 2; r.add(t); }
  r.renderOrder = 10; r.traverse((o) => { o.renderOrder = 10; });
  return r;
}
// mira red dot compacta sobre o trilho: base com trava, corpo tubular aberto, lente e ponto vermelho
function addRedDot(g, railTop, z) {
  const o = new THREE.Group(); o.position.set(0, railTop, z); g.add(o);
  add(o, box(0.024, 0.008, 0.04, M.parkerized), 0, 0.004, 0);                                    // base
  add(o, box(0.006, 0.01, 0.012, M.steelDark), 0.014, 0.004, 0.006);                              // alavanca da trava
  const cy = 0.03;
  const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.0175, 0.0175, 0.05, 24, 1, true), M.parkerized); tube.material = M.parkerized; tube.geometry.rotateX(Math.PI / 2); tube.position.set(0, cy, 0); o.add(tube);
  const inner = new THREE.Mesh(new THREE.CylinderGeometry(0.0168, 0.0168, 0.05, 24, 1, true), M.bore || (M.bore = new THREE.MeshBasicMaterial({ color: 0x050505 }))); inner.material = new THREE.MeshBasicMaterial({ color: 0x0b0b0b, side: THREE.BackSide }); inner.geometry.rotateX(Math.PI / 2); inner.position.set(0, cy, 0); o.add(inner);
  for (const zz of [-0.025, 0.025]) { const ring = new THREE.Mesh(new THREE.TorusGeometry(0.0178, 0.002, 6, 24), M.gunmetal); ring.position.set(0, cy, zz); o.add(ring); }
  add(o, box(0.01, 0.022, 0.03, M.parkerized), 0, 0.012, 0);                                      // pescoço
  const knobs = cylZ(0.006, 0.006, 0.008, M.gunmetal, 12); knobs.rotation.y = Math.PI / 2; add(o, knobs, 0.021, cy, 0.0);   // ajuste de brilho
  const lens = new THREE.Mesh(new THREE.CircleGeometry(0.0168, 24), M.lens); lens.position.set(0, cy, -0.024); lens.rotation.y = Math.PI; o.add(lens);
  holoReticle(o, 0, cy, -0.02);
  marker(g, 'sight', 0, railTop + cy, z);
}
// massa de mira (alça e maça de ferro): poste dianteiro e entalhe traseiro
function addIronSights(g, y, zFront, zRear) {
  add(g, box(0.003, 0.016, 0.004, M.steelDark), 0, y + 0.008, zFront);
  add(g, box(0.02, 0.006, 0.006, M.steelDark), 0, y - 0.001, zFront);
  for (const sx of [-1, 1]) add(g, box(0.004, 0.012, 0.006, M.steelDark), sx * 0.0045, y + 0.006, zRear);
  add(g, box(0.014, 0.004, 0.008, M.steelDark), 0, y - 0.002, zRear);
  marker(g, 'sight', 0, y + 0.0155, zRear);
}

// altura do topo da arma numa faixa de Z (para assentar trilho e mira acima de tampas e alças)
function topAt(g, z0, z1) {
  let top = -Infinity; const bb = new THREE.Box3(); g.updateMatrixWorld(true);
  g.traverse((o) => { if (!o.isMesh || !o.geometry) return; bb.setFromObject(o); if (bb.max.z < z0 || bb.min.z > z1 || Math.abs((bb.min.x + bb.max.x) / 2) > 0.03) return; top = Math.max(top, bb.max.y); });
  return top;
}

// ---------- Miras compráveis ----------
function addOptic(g, kind, railTop, z) {
  if (kind === 'reddot') return addRedDot(g, railTop, z);
  if (kind === 'holo') return addHolo(g, railTop, z);
  if (kind === 'acog') return addPrism(g, railTop, z);
  if (kind === 'scope8') return addLongScope(g, railTop, z);
  // mira de ferro rebatível (BUIS) no trilho: alça atrás, maça na frente
  const rear = new THREE.Group(); rear.position.set(0, railTop, z + 0.05); g.add(rear);
  add(rear, box(0.022, 0.008, 0.02, M.parkerized), 0, 0.004, 0); add(rear, box(0.018, 0.02, 0.004, M.parkerized), 0, 0.018, 0);
  const ap = new THREE.Mesh(new THREE.TorusGeometry(0.0035, 0.0018, 6, 12), M.steelDark); ap.position.set(0, 0.022, 0.0025); rear.add(ap);
  const front = new THREE.Group(); front.position.set(0, railTop, z - 0.2); g.add(front);
  add(front, box(0.022, 0.008, 0.02, M.parkerized), 0, 0.004, 0);
  for (const sx of [-1, 1]) add(front, box(0.003, 0.022, 0.006, M.parkerized), sx * 0.008, 0.019, 0);
  add(front, box(0.002, 0.014, 0.002, M.steelDark), 0, 0.022, 0);
  marker(g, 'sight', 0, railTop + 0.022, z + 0.05);
}
// holográfica: base comprida, janela retangular com capuz, baterias e botões atrás, retículo anel 65 MOA
function addHolo(g, railTop, z) {
  const o = new THREE.Group(); o.position.set(0, railTop, z); g.add(o);
  add(o, box(0.03, 0.016, 0.095, M.parkerized), 0, 0.008, 0);
  add(o, box(0.024, 0.012, 0.03, M.gunmetal), 0, 0.022, 0.03);                           // compartimento de pilhas
  for (const bx of [-0.006, 0.006]) add(o, cylZ(0.0035, 0.0035, 0.004, M.polymer, 10), bx, 0.022, 0.047); // botões
  const cy = 0.038;
  for (const sx of [-1, 1]) add(o, box(0.004, 0.036, 0.05, M.parkerized), sx * 0.018, cy - 0.002, -0.015);
  add(o, box(0.04, 0.005, 0.055, M.parkerized), 0, cy + 0.018, -0.015);                   // capuz
  const lens = new THREE.Mesh(new THREE.PlaneGeometry(0.032, 0.028), M.lens); lens.position.set(0, cy, -0.035); o.add(lens);
  const lens2 = new THREE.Mesh(new THREE.PlaneGeometry(0.032, 0.028), M.lens); lens2.position.set(0, cy, 0.0); o.add(lens2);
  const ret = holoReticle(o, 0, cy, -0.032); ret.scale.setScalar(1.6);
  marker(g, 'sight', 0, railTop + cy, z);
}
// luneta de prisma 4x: corpo cônico, campânula da objetiva, ocular de borracha, fibra ótica verde no topo, retículo em divisa
function addPrism(g, railTop, z) {
  const o = new THREE.Group(); o.position.set(0, railTop, z); g.add(o);
  add(o, box(0.024, 0.012, 0.07, M.parkerized), 0, 0.006, 0);
  for (const sx of [-1, 1]) add(o, cylZ(0.0035, 0.0035, 0.01, M.steelDark, 8), sx * 0.014, 0.006, -0.015).rotation.y = Math.PI / 2;
  const cy = 0.034;
  // tubos abertos (dá para olhar por dentro): corpo, objetiva e ocular
  const tube = (r1, r2, len, m, zz) => { const t = new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, len, 24, 1, true), m); t.material = m; t.rotation.x = Math.PI / 2; t.position.set(0, cy, zz); o.add(t); return t; };
  tube(0.019, 0.016, 0.11, M.parkerized, 0);
  add(o, box(0.03, 0.012, 0.06, M.parkerized), 0, cy - 0.02, 0.005);                        // carcaça do prisma (abaixo da linha de visada)
  tube(0.022, 0.02, 0.03, M.gunmetal, -0.065);                                              // objetiva
  tube(0.019, 0.02, 0.025, M.polymer, 0.065);                                               // ocular de borracha
  for (const zz of [-0.08, 0.0775]) { const rim = new THREE.Mesh(new THREE.RingGeometry(zz < 0 ? 0.0195 : 0.0165, zz < 0 ? 0.022 : 0.02, 24), zz < 0 ? M.gunmetal : M.polymer); rim.position.set(0, cy, zz); o.add(rim); }
  add(o, box(0.006, 0.004, 0.07, new THREE.MeshBasicMaterial({ color: 0x46ff5a })), 0, cy + 0.02, 0.0); // fibra ótica
  for (const [px, py] of [[0.025, 0], [0, 0.024]]) add(o, cylZ(0.006, 0.006, 0.01, M.gunmetal, 10), px, cy + py, 0.0).rotation.set(px ? 0 : Math.PI / 2, px ? Math.PI / 2 : 0, 0); // ajustes
  const inner = new THREE.Mesh(new THREE.CylinderGeometry(0.0175, 0.0175, 0.11, 24, 1, true), new THREE.MeshBasicMaterial({ color: 0x0a0a0a, side: THREE.BackSide })); inner.rotation.x = Math.PI / 2; inner.position.set(0, cy, 0); o.add(inner);
  const lensF = new THREE.Mesh(new THREE.CircleGeometry(0.019, 24), M.lens); lensF.position.set(0, cy, -0.079); o.add(lensF);
  const lensR = new THREE.Mesh(new THREE.CircleGeometry(0.0165, 24), M.lens); lensR.position.set(0, cy, 0.077); o.add(lensR);
  // divisa vermelha + régua de queda
  const ret = new THREE.Group(); ret.position.set(0, cy, -0.02); o.add(ret);
  for (const sx of [-1, 1]) { const b = new THREE.Mesh(new THREE.PlaneGeometry(0.0009, 0.0055), M.reticle); b.position.set(sx * 0.0016, -0.002, 0); b.rotation.z = sx * 0.6; ret.add(b); }
  const post = new THREE.Mesh(new THREE.PlaneGeometry(0.0005, 0.01), new THREE.MeshBasicMaterial({ color: 0x111111 })); post.position.set(0, -0.0095, 0); ret.add(post);
  for (let i = 1; i <= 3; i++) { const t = new THREE.Mesh(new THREE.PlaneGeometry(0.003 - i * 0.0005, 0.0005), new THREE.MeshBasicMaterial({ color: 0x111111 })); t.position.set(0, -0.006 - i * 0.003, 0); ret.add(t); }
  marker(g, 'sight', 0, railTop + cy, z + 0.03);
}
// luneta longa 8x: tubo de 30 mm, campânulas, torres de ajuste, anéis presos no trilho (mira pela tela de luneta)
function addLongScope(g, railTop, z) {
  const o = new THREE.Group(); o.position.set(0, railTop, z); g.add(o);
  const cy = 0.04;
  for (const zz of [-0.05, 0.05]) { add(o, box(0.024, 0.012, 0.022, M.parkerized), 0, 0.006, zz); add(o, box(0.008, 0.03, 0.022, M.parkerized), 0, 0.02, zz); const ring = new THREE.Mesh(new THREE.TorusGeometry(0.0175, 0.0035, 8, 22), M.parkerized); ring.position.set(0, cy, zz); o.add(ring); }
  add(o, cylZ(0.015, 0.015, 0.2, M.gunmetal, 24), 0, cy, 0);
  add(o, cylZ(0.026, 0.016, 0.07, M.gunmetal, 24), 0, cy, -0.13);
  add(o, cylZ(0.016, 0.02, 0.05, M.gunmetal, 24), 0, cy, 0.12);
  add(o, cylZ(0.021, 0.021, 0.035, M.polymer, 24), 0, cy, 0.16);
  add(o, new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.022, 14), M.gunmetal), 0, cy + 0.024, 0);
  add(o, cylZ(0.009, 0.009, 0.022, M.gunmetal, 14), 0.024, cy, 0).rotation.y = Math.PI / 2;
  const lf = new THREE.Mesh(new THREE.CircleGeometry(0.024, 24), M.glass); lf.position.set(0, cy, -0.166); lf.rotation.y = Math.PI; o.add(lf);
  const lr = new THREE.Mesh(new THREE.CircleGeometry(0.019, 24), M.glass); lr.position.set(0, cy, 0.1781); o.add(lr);
  marker(g, 'sight', 0, railTop + cy, z + 0.1);
}
// red dot de pistola: janela inclinada sobre o ferrolho (anda junto com o ferrolho)
function addPistolDot(slide, g, top, z) {
  const o = new THREE.Group(); o.position.set(0, top, z); slide.add(o);
  add(o, box(0.024, 0.006, 0.036, M.parkerized), 0, 0.003, 0);
  add(o, box(0.026, 0.008, 0.012, M.parkerized), 0, 0.009, 0.012);                       // traseira (bateria)
  for (const sx of [-1, 1]) { const w = add(o, box(0.003, 0.022, 0.006, M.parkerized), sx * 0.0115, 0.016, -0.012); w.rotation.x = 0.25; }
  const hood = add(o, box(0.026, 0.004, 0.012, M.parkerized), 0, 0.027, -0.014); hood.rotation.x = 0.25;
  const lens = new THREE.Mesh(new THREE.PlaneGeometry(0.02, 0.018), M.lens); lens.position.set(0, 0.016, -0.012); lens.rotation.x = 0.25; o.add(lens);
  const dot = new THREE.Mesh(new THREE.CircleGeometry(0.0009, 12), M.reticle); dot.position.set(0, 0.016, -0.008); o.add(dot);
  marker(g, 'sight', 0, top + 0.016, z);
}

// prévia da munição: 5 cartuchos de latão com ponta pintada (traçante vermelha, AP preta, expansiva oca)
export function buildAmmoModel(tipColor) {
  mats(); const g = new THREE.Group();
  for (let i = 0; i < 5; i++) {
    const c = new THREE.Group(); c.position.set((i - 2) * 0.022, 0, 0); g.add(c);
    c.add(new THREE.Mesh(new THREE.CylinderGeometry(0.0057, 0.006, 0.045, 16), M.brass));
    add(c, new THREE.Mesh(new THREE.CylinderGeometry(0.0062, 0.0062, 0.003, 16), M.brass), 0, -0.024, 0);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.0045, 0.018, 16), M.copper || (M.copper = new THREE.MeshStandardMaterial({ color: 0xb8733a, metalness: 0.9, roughness: 0.3 }))); tip.position.y = 0.031; c.add(tip);
    if (tipColor != null) { const p = new THREE.Mesh(new THREE.ConeGeometry(0.0022, 0.008, 12), new THREE.MeshStandardMaterial({ color: tipColor, roughness: 0.5 })); p.position.y = 0.0365; c.add(p); }
  }
  return g;
}

// modelo só da mira (prévia na loja)
export function buildOpticModel(kind) {
  mats(); const g = new THREE.Group(); const r = new THREE.Group(); g.add(r);
  add(r, box(0.021, 0.004, 0.17, M.parkerized));
  for (let i = 0; i < 14; i++) add(r, box(0.023, 0.0045, 0.0055, M.parkerized), 0, 0.004, -0.08 + i * 0.0123);
  if (kind === 'pdot') addPistolDot(r, r, 0.002, 0); else addOptic(r, kind, 0.0068, 0.02);
  return g;
}

function addDetails(g, spec, id, optic) {
  const cat = WEAPONS[id]?.category || 'pistol', long = cat !== 'pistol';
  const [mx, my, mz] = spec.muzzle, [ex, ey, ez] = spec.eject;
  const hole = M.bore || (M.bore = new THREE.MeshBasicMaterial({ color: 0x050505 }));
  // furo do cano (escuro de verdade, dá profundidade à boca)
  const bore = new THREE.Mesh(new THREE.CircleGeometry(long ? 0.0055 : 0.0045, 14), hole); bore.position.set(mx, my, mz - 0.0005); bore.rotation.y = Math.PI; g.add(bore);
  if (long && id !== 'gl' && cat !== 'shotgun') {
    // quebra-chamas: corpo com 4 fendas + anel
    const fh = new THREE.Group(); fh.position.set(mx, my, mz + 0.03); g.add(fh);
    fh.add(cylZ(0.0105, 0.0105, 0.06, M.parkerized, 14));
    for (let i = 0; i < 4; i++) { const a = i / 4 * Math.PI * 2 + Math.PI / 4, sl = box(0.003, 0.003, 0.036, hole); sl.position.set(Math.cos(a) * 0.0102, Math.sin(a) * 0.0102, -0.008); sl.rotation.z = a; fh.add(sl); }
    add(fh, cylZ(0.0115, 0.0115, 0.008, M.gunmetal, 14), 0, 0, 0.026);
  }
  // janela de ejeção: recorte escuro + ferrolho de aço aparecendo
  const port = box(0.002, long ? 0.016 : 0.011, long ? 0.05 : 0.03, hole); port.position.set(ex + 0.0015, ey, ez); g.add(port);
  const boltFace = box(0.003, long ? 0.011 : 0.008, long ? 0.035 : 0.022, M.steel); boltFace.position.set(ex + 0.0005, ey, ez); g.add(boltFace);
  if (long) { const dc = box(0.0025, 0.011, 0.048, M.parkerized); dc.position.set(ex + 0.003, ey - 0.011, ez); dc.rotation.z = -0.5; g.add(dc); } // tampa contra poeira aberta
  // pinos e parafusos dos dois lados (cabeças de aço com rebaixo)
  const gr = g.getObjectByName('gripR'); const gy = gr ? gr.position.y : -0.03, gz = gr ? gr.position.z : 0.01;
  const pins = long ? [[gz - 0.04, gy + 0.045], [gz - 0.085, gy + 0.045], [gz + 0.03, gy + 0.06], [gz - 0.16, gy + 0.065]] : [[gz - 0.03, gy + 0.05], [gz - 0.07, gy + 0.05]];
  for (const [pz, py] of pins) for (const sx of [-1, 1]) {
    const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.0032, 0.0032, 0.002, 10), M.steelDark); pin.rotation.z = Math.PI / 2; pin.position.set(sx * (long ? 0.0215 : 0.0155), py, pz); g.add(pin);
    const slot = box(0.0005, 0.0045, 0.0009, hole); slot.position.set(sx * (long ? 0.0226 : 0.0166), py, pz); g.add(slot);
  }
  // seletor de tiro / trava e retém do carregador (lado esquerdo)
  const sel = box(0.003, 0.006, 0.018, M.gunmetal); sel.position.set(-(long ? 0.023 : 0.017), gy + 0.035, gz + 0.012); sel.rotation.x = 0.5; g.add(sel);
  const rel = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.004, 10), M.steelDark); rel.rotation.z = Math.PI / 2; rel.position.set(long ? 0.023 : 0.016, gy + 0.025, gz - (long ? 0.07 : 0.03)); g.add(rel);
  // trilho picatinny no topo do receptor (armas longas sem luneta própria)
  if (optic) { g.getObjectByName('builtinSight')?.removeFromParent(); g.getObjectByName('sight')?.removeFromParent(); }
  const hasSight = !!g.getObjectByName('sight');
  if (long && !WEAPONS[id]?.scope && (optic || !['gl', 'shot_s12', 'shot_a8', 'k47'].includes(id))) {
    const top = Math.max(ey + 0.024, topAt(g, ez - 0.12, ez + 0.06) + 0.001), rail = new THREE.Group(); rail.position.set(0, top, ez - 0.02); g.add(rail);
    add(rail, box(0.021, 0.004, 0.17, M.parkerized));
    for (let i = 0; i < 14; i++) { add(rail, box(0.023, 0.0045, 0.0055, M.parkerized), 0, 0.004, -0.08 + i * 0.0123); add(rail, box(0.0215, 0.0015, 0.0025, hole), 0, 0.0055, -0.074 + i * 0.0123); }
    if (optic) addOptic(g, optic, top + 0.0068, ez - 0.035); else if (!hasSight) addRedDot(g, top + 0.0068, ez - 0.035);
  } else if (!hasSight && long && id === 'k47') addIronSights(g, 0.08, -0.66, -0.16);
  else if (!hasSight && long && cat === 'shotgun') addIronSights(g, 0.052, mz + 0.01, -0.05);
  else if (!hasSight && id === 'gl') marker(g, 'sight', 0, 0.128, -0.3);
  else if (!long && optic === 'pdot') addPistolDot(spec.slide || g, g, new THREE.Box3().setFromObject(spec.slide || g).max.y - 0.003, -0.005);
  else if (!hasSight && !long) { const bb = new THREE.Box3().setFromObject(g); marker(g, 'sight', 0, bb.max.y - 0.001, -0.02); }
}

// ---------- Especiais: arco, besta de repetição, lança-granadas ----------
function limbCurve(sign, recurve) {
  // braço do arco no plano YZ: sai do punho e curva para trás; ponta recurva para frente
  const c = new THREE.CubicBezierCurve3(new THREE.Vector3(0, sign * 0.1, -0.4), new THREE.Vector3(0, sign * 0.3, -0.38), new THREE.Vector3(0, sign * 0.5, -0.28), new THREE.Vector3(0, sign * 0.6, -0.28 - recurve));
  return c;
}
function buildArrowMesh(len = 0.72, head = 'broad') {
  const a = new THREE.Group();
  add(a, cylZ(0.0042, 0.0042, len, M.carbon || M.polymer, 6), 0, 0, -len / 2 + 0.02);
  const tip = new THREE.Mesh(new THREE.ConeGeometry(head === 'broad' ? 0.012 : 0.007, 0.05, head === 'broad' ? 3 : 8), M.steel); tip.rotation.x = -Math.PI / 2; add(a, tip, 0, 0, -len + 0.0);
  for (let i = 0; i < 3; i++) { const f = new THREE.Mesh(new THREE.BoxGeometry(0.001, 0.016, 0.07), i ? M.fletchB : M.fletchA); const piv = new THREE.Group(); piv.rotation.z = i * Math.PI * 2 / 3; f.position.set(0, 0.011, 0); piv.add(f); add(a, piv, 0, 0, -0.04); }
  add(a, cylZ(0.006, 0.006, 0.014, M.polymer, 6), 0, 0, 0.022); // encaixe (nock)
  return a;
}
export function buildProjectileModel(kind) {
  mats();
  if (kind === 'arrow') { const g = buildArrowMesh(0.72, 'broad'); return g; }
  if (kind === 'bolt') { const g = buildArrowMesh(0.36, 'field'); g.scale.setScalar(1.15); return g; }
  // granada 40 mm
  const g = new THREE.Group();
  add(g, cylZ(0.02, 0.02, 0.05, M.olive || M.polymer, 12), 0, 0, 0);
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.02, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), M.brass || M.steel); nose.rotation.x = -Math.PI / 2; add(g, nose, 0, 0, -0.025);
  return g;
}
function buildBow(g) {
  // punho (riser) de madeira laminada com janela de flecha
  add(g, profile([[0.03, -0.1], [-0.01, -0.1], [-0.03, -0.04], [-0.02, 0.04], [0.0, 0.1], [0.03, 0.1], [0.02, 0.03], [0.035, -0.03]], 0.03, M.wood, 0.006), 0, 0, -0.4);
  add(g, box(0.034, 0.07, 0.036, M.paracord), 0, -0.04, -0.4); // empunhadura com couro
  const limbMat = M.bladeDark;
  for (const sg of [1, -1]) {
    const limb = new THREE.Mesh(new THREE.TubeGeometry(limbCurve(sg, 0.05), 20, 0.011, 6), limbMat); limb.scale.x = 2.2; g.add(limb);
  }
  // corda + flecha armada: grupo animado pela puxada (userData.set(k))
  const draw = new THREE.Group(); g.add(draw);
  const arrow = buildArrowMesh(0.72, 'broad'); draw.add(arrow);
  const sgeo = new THREE.BufferGeometry(); sgeo.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(9), 3));
  const string = new THREE.Line(sgeo, new THREE.LineBasicMaterial({ color: 0xe8e2d0 })); string.frustumCulled = false; g.add(string);
  const nockMarker = marker(g, 'gripR', 0, -0.0, -0.3);
  draw.userData.set = (k) => {
    const nz = -0.3 + k * 0.42, tipZ = -0.33 - 0.03 * k, tipY = 0.6 - 0.04 * k;
    const p = sgeo.attributes.position.array; p.set([0, tipY, tipZ, 0, 0.0, nz, 0, -tipY, tipZ]); sgeo.attributes.position.needsUpdate = true;
    arrow.position.set(0.012, 0.0, nz); nockMarker.position.z = nz;
  };
  draw.userData.set(0);
  marker(g, 'gripL', 0, -0.03, -0.4);
  return { muzzle: [0.012, 0, -0.75], eject: [0, 0, 0], mag: null, draw };
}
function buildRepeatingCrossbow(g) {
  // coronha e trilho
  add(g, profile([[0.12, -0.01], [-0.06, -0.01], [-0.3, -0.06], [-0.3, -0.0], [-0.08, 0.035], [0.12, 0.035]], 0.04, M.wood, 0.005));
  add(g, profile([[0.12, 0.0], [0.5, 0.0], [0.5, 0.03], [0.12, 0.035]], 0.03, M.gunmetal, 0.003));
  add(g, profile([[-0.01, -0.0], [0.03, 0.0], [0.012, -0.085], [-0.028, -0.09], [-0.038, -0.078]], 0.03, M.polymer, 0.004));
  // arcos (braços) horizontais na frente
  for (const sg of [1, -1]) {
    const c = new THREE.QuadraticBezierCurve3(new THREE.Vector3(0, 0.02, -0.48), new THREE.Vector3(sg * 0.14, 0.02, -0.5), new THREE.Vector3(sg * 0.27, 0.02, -0.4));
    add(g, new THREE.Mesh(new THREE.TubeGeometry(c, 14, 0.01, 6), M.bladeDark));
  }
  const sgeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0.27, 0.02, -0.4), new THREE.Vector3(0, 0.03, -0.18), new THREE.Vector3(-0.27, 0.02, -0.4)]);
  g.add(new THREE.Line(sgeo, new THREE.LineBasicMaterial({ color: 0xd8d2c0 })));
  // carregador de cima (caixa de virotes) + alavanca de repetição
  const mag = new THREE.Group(); add(g, mag, 0, 0.075, -0.3);
  add(mag, box(0.05, 0.08, 0.26, M.wood)); add(mag, box(0.054, 0.012, 0.27, M.gunmetal), 0, 0.045, 0);
  for (let i = 0; i < 4; i++) { const b = buildArrowMesh(0.32, 'field'); b.position.set(-0.012 + (i % 2) * 0.024, 0.025 - ((i / 2) | 0) * 0.02, 0.13); mag.add(b); }
  const lever = new THREE.Group(); add(g, lever, 0, 0.05, -0.12); add(lever, box(0.012, 0.012, 0.22, M.gunmetal), 0.032, 0.03, -0.11);
  add(g, add(new THREE.Group(), buildArrowMesh(0.34, 'field'), 0, 0, 0), 0, 0.037, -0.2);
  marker(g, 'gripR', 0, -0.03, 0.01); marker(g, 'gripL', 0, -0.0, -0.32);
  return { muzzle: [0, 0.035, -0.55], eject: [0, 0.03, -0.1], mag, slide: lever };
}
function buildGrenadeLauncher(g) {
  // tambor giratório de 6 tiros, cano largo, coronha rebatível
  add(g, profile([[-0.06, -0.01], [0.16, -0.01], [0.16, 0.05], [-0.06, 0.05]], 0.05, M.parkerized, 0.004));
  const drum = new THREE.Group(); add(g, drum, 0, 0.005, -0.17);
  const d = cylZ(0.07, 0.07, 0.2, M.olive || M.polymer, 18); drum.add(d);
  for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; add(drum, cylZ(0.022, 0.022, 0.205, M.gunmetal, 10), Math.cos(a) * 0.045, Math.sin(a) * 0.045, 0); }
  for (let i = 0; i < 6; i++) { const a = (i + 0.5) / 6 * Math.PI * 2; add(drum, box(0.012, 0.012, 0.19, M.parkerized), Math.cos(a) * 0.068, Math.sin(a) * 0.068, 0); }
  add(g, cylZ(0.03, 0.03, 0.34, M.parkerized, 14), 0, 0.03, -0.44);
  add(g, cylZ(0.026, 0.026, 0.345, M.gunmetal, 14), 0, 0.03, -0.44);
  add(g, box(0.03, 0.05, 0.16, M.polymer), 0, -0.03, -0.42); // empunhadura frontal
  add(g, box(0.03, 0.09, 0.03, M.polymer), 0, -0.07, -0.42);
  add(g, profile([[-0.012, 0.0], [0.03, 0.0], [0.012, -0.09], [-0.028, -0.095], [-0.038, -0.082]], 0.032, M.polymer, 0.004));
  add(g, profile([[-0.06, 0.04], [-0.3, 0.0], [-0.32, -0.08], [-0.28, -0.09], [-0.06, -0.0]], 0.036, M.polymer, 0.005));
  add(g, box(0.05, 0.05, 0.03, M.parkerized), 0, 0.09, -0.3); // mira rebatível
  add(g, box(0.004, 0.04, 0.004, M.steel), 0, 0.12, -0.3);
  marker(g, 'gripR', 0, -0.03, 0.01); marker(g, 'gripL', 0, -0.05, -0.42);
  return { muzzle: [0, 0.03, -0.62], eject: [0.03, 0.03, -0.1], mag: drum };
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
    const g = new THREE.Group(); g.position.set(hx, hy, hz); g.name = side > 0 ? 'armR' : 'armL'; arms.add(g);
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
  const kind = id === 'knife' ? 'knife' : (WEAPONS[id]?.category === 'pistol' ? 'pistol' : id === 'grenade' ? 'grenade' : 'long');
  if (kind === 'pistol') { mkArm(1, 0.0, -0.035, 0.03, [0.12, -0.3, 0.95], 0); mkArm(-1, -0.028, -0.05, 0.02, [-0.3, -0.3, 0.9], 0.8); }
  else if (kind === 'knife' || kind === 'grenade') mkArm(1, 0.0, -0.005, 0.07, [0.1, -0.3, 0.95], 0);
  else {
    const gl = { sniper: -0.31, scout: -0.28, smg_u45: -0.12, smg_v9: -0.12, smg_k90: -0.17, g3: -0.14, f2: -0.25, k47: -0.33, shot_s12: -0.36, shot_a8: -0.36, lmg: -0.38 }[id] ?? -0.3;
    mkArm(1, 0.0, -0.04, 0.03, [0.18, -0.26, 0.95], 0); mkArm(-1, -0.005, -0.045, gl, [-0.36, -0.12, 0.93], 1.2);
  }
  arms.traverse((o) => { if (o.isMesh) o.castShadow = false; });
  return arms;
}
