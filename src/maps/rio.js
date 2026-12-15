// MAPA 02 — RIO DE JANEIRO (Morro & Orla).
// Norte: favela no morro (casas coloridas e de tijolo, becos, escadaria, lajes com caixa d'água, fios emaranhados,
// quadra de futebol = bombsite A). Meio: avenida da orla com carros abandonados, ônibus queimado, barricadas de pneus
// em chamas, barreiras de concreto e sacos de areia. Sul: calçadão de ondas, quiosques (bombsite B), praia e o mar.
// Ao fundo: Pão de Açúcar com bondinho e o Corcovado com o Cristo.
// Unidades em metros. Atacantes nascem a oeste, defensores a leste (mesma convenção do Desert Compound).
import * as THREE from 'three';
import { AABB } from '../core/world.js';
import { getMaterialTextures } from './textures.js';
import { flattenMerge } from '../core/merge.js';

export function defineRio() {
  const solids = [], deco = [];
  const S = (x0, z0, x1, z1, h, mat, kind = 'block', y = 0, extra = {}) => {
    const b = new AABB(Math.min(x0, x1), y, Math.min(z0, z1), Math.max(x0, x1), y + h, Math.max(z0, z1), mat, kind);
    Object.assign(b, extra); solids.push(b); return b;
  };
  // ---------- Casas da favela ----------
  const PAINT = [0xe8a0b4, 0xf1d26a, 0x7fb6d8, 0x9fd18b, 0xf0a35e, 0xe9e4d6, 0xc7a3e0, 0x6fd0c4, 0xf5f0e6, 0xd8684f];
  let hc = 0;
  const house = (x0, z0, x1, z1, h) => {
    const i = hc++, brick = i % 3 === 1; // 1 em cada 3 é de tijolo aparente
    return S(x0, z0, x1, z1, h, brick ? 'brick' : 'plaster', 'house', 0, { color: brick ? null : PAINT[(i * 7) % PAINT.length], seed: i });
  };
  // fileira 1 (z -3,5 → 4)
  house(-44, -3.5, -37, 4, 6.2); house(-36.6, -3.5, -30, 4, 3.4); house(-29.6, -3.5, -24, 4, 6.6);
  house(-21.5, -3.5, -15.5, 4, 3.3); house(-15, -3.5, -8, 4, 6.4);
  house(-5.5, -3.5, 0, 4, 6.0); house(0.4, -3.5, 6, 4, 3.3);
  house(8.5, -3.5, 15, 4, 6.8); house(15.4, -3.5, 22, 4, 3.4); house(22.4, -3.5, 28, 4, 6.3); house(28.4, -3.5, 33, 4, 3.3);
  house(35, -3.5, 44, 4, 6.5);
  // fileira 2 (z 7 → 20)
  house(-44, 7, -36, 20, 9.4); house(-35.6, 7, -24, 13, 6.2); house(-35.6, 13.4, -24, 20, 3.4);
  house(-21.5, 7, -14, 20, 6.6); house(-13.6, 7, -8, 13.5, 3.4); house(-13.6, 14, -8, 20, 9.2);
  house(-5.5, 7, 0.2, 14, 6.4); house(0.6, 7, 6, 14, 3.4); house(-5.5, 14.4, 6, 20, 6.8);
  house(8.5, 7, 17, 12.5, 6.2); house(8.5, 13, 13, 20, 3.4);
  house(35, 7, 44, 15, 6.6); house(35, 15.4, 44, 28, 9.6);
  // fileira 3 (z 22,5 → 28)
  house(-44, 22.5, -30, 28, 6.5); house(-29.6, 22.5, -18, 28, 9.8); house(-17.6, 22.5, -8, 28, 6.2);
  house(-7.6, 22.5, 4, 28, 9.0); house(4.4, 22.5, 16.6, 28, 6.4);
  house(17, 26.6, 33, 28, 3.5).noWin = true; // fundo da quadra (muro do mural, sem janelas)
  // ---------- Quadra (bombsite A): alambrado baixo nas laterais, traves ----------
  S(17, 9, 17.25, 13.5, 1.1, 'metal', 'fence'); S(32.75, 9, 33, 12, 1.1, 'metal', 'fence');
  S(17, 22, 17.25, 26.4, 1.1, 'metal', 'fence');
  S(18.6, 15.9, 19.0, 19.1, 2.0, 'metal', 'goal', 0, { hidden: true }); S(31.0, 15.9, 31.4, 19.1, 2.0, 'metal', 'goal', 0, { hidden: true });
  S(22.5, 24.2, 27.5, 25.2, 1.1, 'concrete', 'bench'); // arquibancada de concreto
  // ---------- Avenida: carros abandonados, ônibus queimado, barricadas ----------
  const car = (x, z, yaw, kind, flipped = false) => {
    const L = 4.4, W = 1.85, along = Math.abs(Math.cos(yaw)) > 0.7;
    const hx = (along ? L : W) / 2 + 0.15, hz = (along ? W : L) / 2 + 0.15;
    S(x - hx, z - hz, x + hx, z + hz, flipped ? 1.35 : 1.45, 'metal', 'car', 0, { hidden: true });
    deco.push({ type: 'car', x, z, yaw, kind, flipped });
  };
  car(-26, -7.6, 0.12, 'taxi'); car(-17.5, -12.6, Math.PI + 0.2, 'red'); car(-6.5, -7.4, -0.15, 'burned');
  car(3.5, -12.8, Math.PI - 0.1, 'blue', true); car(13.5, -7.3, 0.08, 'police'); car(21, -12.4, Math.PI * 0.5, 'burned');
  car(-38.5, 10.5 - 4.9, 0, 'white'); // carro na entrada do morro (rua do morro, oeste)
  car(21.5, 8.25, 0.02, 'stripped'); car(29.3, 8.25, Math.PI - 0.04, 'stripped2'); // carros roubados e depenados, em cima de tijolos
  S(-36, -13, -33.5, -6, 3.0, 'metal', 'bus', 0, { hidden: true }); deco.push({ type: 'bus', x: -34.75, z: -9.5 });
  const tires = (x, z, n = 3, burning = false) => { S(x - 0.55, z - 0.55, x + 0.55, z + 0.55, n * 0.24, 'rubber', 'tires', 0, { hidden: true }); deco.push({ type: 'tires', x, z, n, burning }); };
  tires(-12, -9.9, 4, true); tires(-10.8, -10.4, 3); tires(10.2, -10.1, 4, true); tires(31.5, -10.5, 5, true); tires(30.3, -10.0, 3);
  tires(-19, -5.1, 3); tires(10.8, 6.4, 2); tires(23.5, 7.5, 4); tires(-3, -15.8, 3);
  const jersey = (x0, z0, x1, z1) => { S(x0, z0, x1, z1, 0.85, 'concrete', 'jersey', 0, { hidden: true }); deco.push({ type: 'jersey', x0, z0, x1, z1 }); };
  jersey(32, -14.6, 32.6, -12.2); jersey(32, -8.8, 32.6, -6.4); jersey(-30.2, -14.6, -29.6, -12.6); jersey(-1, -10.6, 1.4, -10.0);
  const sandbags = (x0, z0, x1, z1, h = 1.1) => { S(x0, z0, x1, z1, h, 'sand', 'sandbags', 0, { hidden: true }); deco.push({ type: 'sandbags', x0, z0, x1, z1, h }); };
  sandbags(29.2, -6.2, 31.8, -5.6); sandbags(-10.6, -5.3, -8.4, -4.7); sandbags(20, 19.5, 21.8, 20.1); sandbags(22, -24.4, 24.6, -23.8);
  sandbags(30.4, -25.2, 31, -22.4); sandbags(19.5, 10.2, 21.5, 10.8);
  // caçambas de entulho e contêiner
  S(15.2, -5.2, 17.6, -4.0, 1.3, 'metal', 'dumpster', 0, { hidden: true }); deco.push({ type: 'dumpster', x: 16.4, z: -4.6, color: 0xd9a21b });
  S(-14.2, -5.4, -11.8, -4.2, 1.3, 'metal', 'dumpster', 0, { hidden: true }); deco.push({ type: 'dumpster', x: -13, z: -4.8, color: 0x2f7a3d });
  // pallets e caixas
  const crate = (x, z, s = 1.1, y = 0) => S(x - s / 2, z - s / 2, x + s / 2, z + s / 2, s, 'wood', 'crate', y);
  crate(-30.5, 5.0); crate(-30.5, 6.1); crate(-30.5, 5.55, 0.9, 1.1); crate(24, 12.2); crate(25.1, 12.2); crate(-40, 21.3);
  crate(36.5, 5.6); crate(33.9, 18.5); crate(-42, 5.3);
  const barrel = (x, z) => S(x - 0.32, z - 0.32, x + 0.32, z + 0.32, 1.0, 'metal', 'barrel');
  [[-41, 21.6], [3.4, 6.5], [35.8, -4.7], [-41, 5.2], [-1.5, -5.1], [26.6, 7.2]].forEach(([x, z]) => barrel(x, z));
  // ---------- Calçadão e praia ----------
  S(-15.3, -18.3, -12.7, -15.7, 2.6, 'wood', 'kiosk', 0, { hidden: true }); deco.push({ type: 'kiosk', x: -14, z: -17, color: 0x2a7d4f });
  S(4.7, -18.3, 7.3, -15.7, 2.6, 'wood', 'kiosk', 0, { hidden: true }); deco.push({ type: 'kiosk', x: 6, z: -17, color: 0xc0392b });
  S(25.4, -19.3, 28.6, -16.1, 2.6, 'wood', 'kiosk', 0, { hidden: true }); deco.push({ type: 'kiosk', x: 27, z: -17.7, color: 0x1f6fb2, big: true });
  S(-21, -25, -19, -23, 3.2, 'wood', 'tower', 0, { hidden: true }); deco.push({ type: 'lifeguard', x: -20, z: -24 });
  S(6.5, -27, 11, -25.4, 1.0, 'wood', 'boat', 0, { hidden: true }); deco.push({ type: 'boat', x: 8.75, z: -26.2 });
  S(-6.1, -24.2, -5.9, -24, 2.4, 'metal', 'pole', 0, { hidden: true }); S(-6.1, -20.2, -5.9, -20, 2.4, 'metal', 'pole', 0, { hidden: true }); deco.push({ type: 'volley', x: -6, z: -22.1 });
  for (const [x, z] of [[-30, -18.6], [-21, -18.6], [-2, -18.6], [14, -18.6], [20.5, -18.6], [36, -18.6]]) { S(x - 0.22, z - 0.22, x + 0.22, z + 0.22, 6, 'wood', 'palm'); deco.push({ type: 'palm', x, z }); }
  for (const [x, z, c] of [[-27, -24, 0xe84a3c], [-12, -25.5, 0xf2c230], [2, -23, 0x2f8fd8], [16, -25, 0xe84a3c], [34, -22.5, 0xf2c230], [-34, -25.6, 0x2f8fd8]]) deco.push({ type: 'umbrella', x, z, color: c });
  // postes de luz da orla (colisor fino) e fiação do morro
  for (const x of [-38, -24, -10, 4, 18, 30, 40]) { S(x - 0.12, -15.3, x + 0.12, -15.06, 7, 'metal', 'pole', 0, { hidden: true }); deco.push({ type: 'streetlight', x, z: -15.18 }); }
  const poles = [[-25, 5.2], [-9, 5.2], [5.5, 5.2], [16, 5.2], [33.6, 5.2], [-22.8, 22.4], [-6.8, 22.4], [7.3, 22.4], [14.8, 14]];
  for (const [x, z] of poles) { S(x - 0.13, z - 0.13, x + 0.13, z + 0.13, 8, 'wood', 'pole', 0, { hidden: true }); deco.push({ type: 'pole', x, z }); }
  deco.push({ type: 'wires', poles });

  const spawns = {
    atk: [[-41, -12.5], [-41, -10.5], [-41, -8.5], [-39, -12.5], [-39, -10.5], [-39, -8.5], [-41, -17], [-39, -17.2], [-41, -22], [-39, -22]],
    def: [[41, -12.5], [41, -10.5], [41, -8.5], [39, -12.5], [39, -10.5], [39, -8.5], [41, -17], [39, -17.2], [41, -22], [39, -22]],
  };
  const waypoints = [
    { name: 'Avenida Oeste', x: -26, z: -11, w: 0.9 }, { name: 'Avenida', x: 0, z: -11.5, w: 1.2 }, { name: 'Avenida Leste', x: 20, z: -9.5, w: 1 },
    { name: 'Calçadão', x: -6, z: -17.2, w: 0.9 }, { name: 'Calçadão Leste', x: 14, z: -17.2, w: 1 },
    { name: 'Praia', x: -4, z: -25, w: 0.7 }, { name: 'Praia Leste', x: 14, z: -23, w: 0.8 },
    { name: 'Beco Oeste', x: -22.75, z: 0, w: 0.8 }, { name: 'Rua do Morro', x: -11, z: 5.5, w: 1 }, { name: 'Rua do Morro Leste', x: 12, z: 5.5, w: 1 },
    { name: 'Escadaria', x: -6.75, z: 12, w: 0.8 }, { name: 'Beco Central', x: 7.25, z: 12, w: 0.9 },
    { name: 'Beco Alto', x: -6, z: 21.2, w: 0.7 }, { name: 'Beco Alto Leste', x: 11, z: 21.2, w: 0.8 },
    { name: 'Quadra Oeste', x: 18.6, z: 14.6, w: 1 }, { name: 'Beco Leste', x: 34, z: 3, w: 0.8 },
    { name: 'Bomb A', x: 25, z: 17.5, w: 1.2 }, { name: 'Bomb B', x: 27, z: -21.6, w: 1.2 },
  ];
  const sites = [{ name: 'A', x: 25, z: 17.5, r: 4.6 }, { name: 'B', x: 27, z: -21.6, r: 4.4 }];
  const routes = {
    morroA: ['Beco Oeste', 'Rua do Morro', 'Rua do Morro Leste', 'Beco Central', 'Quadra Oeste', 'Bomb A'],
    altoA: ['Beco Oeste', 'Rua do Morro', 'Escadaria', 'Beco Alto', 'Beco Alto Leste', 'Bomb A'],
    meioA: ['Avenida Oeste', 'Avenida', 'Beco Central', 'Quadra Oeste', 'Bomb A'],
    avenidaB: ['Avenida Oeste', 'Avenida', 'Avenida Leste', 'Bomb B'],
    praiaB: ['Calçadão', 'Praia', 'Praia Leste', 'Bomb B'],
    orlaB: ['Avenida Oeste', 'Calçadão', 'Calçadão Leste', 'Bomb B'],
  };
  const holds = { A: ['Bomb A', 'Quadra Oeste', 'Beco Alto Leste', 'Beco Central'], B: ['Bomb B', 'Calçadão Leste', 'Praia Leste', 'Avenida Leste'], mid: ['Avenida', 'Rua do Morro Leste', 'Beco Leste'] };
  // chamas permanentes (pneus queimando) — o jogo solta fogo e fumaça preta nesses pontos
  const fires = deco.filter((d) => d.type === 'tires' && d.burning).map((d) => ({ x: d.x, z: d.z, y: d.n * 0.24 }));

  return { id: 'rio', name: 'Rio de Janeiro', solids, deco, spawns, waypoints, sites, routes, holds, fires,
    bounds: { minX: -44.5, maxX: 44.5, minZ: -28, maxZ: 28 },
    sun: { dir: [0.45, 0.7, -0.4], color: 0xfff4e0, intensity: 3.4 },
    fog: { color: 0xb9d3e6, near: 60, far: 320 }, ground: 'sand',
    sky: { horizon: [0.78, 0.86, 0.92], zenith: [0.2, 0.48, 0.86] }, envGround: 0x8a8f86,
    // material do chão por região (passos): praia, calçadão de pedra portuguesa, asfalto, morro
    groundAt: (x, z) => (z < -19 ? 'sand' : z < -15 ? 'stone' : z < -4 ? 'concrete' : 'concrete'),
    groundRect: [-260, 260, -29.6, 200], buildExtras: buildRioExtras, materialFor: rioMaterial, menuCam: { cx: 0, cz: -10, rx: 20, rz: 4.5, y: 2.6 } };
}

// =====================================================================================
// Visual do Rio (chamado pelo construtor de mapas)
// =====================================================================================
const rnd = (s) => () => (s = (s * 16807) % 2147483647) / 2147483647;
function canvasTex(size, draw, { srgb = true, repeat = [1, 1] } = {}) {
  const c = document.createElement('canvas'); c.width = c.height = size; draw(c.getContext('2d'), size);
  const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); t.anisotropy = 4; return t;
}
// relevo a partir do canvas (cinza = altura)
function heightToNormal(srcCanvas, k = 2) {
  const w = srcCanvas.width, h = srcCanvas.height, s = srcCanvas.getContext('2d').getImageData(0, 0, w, h).data;
  const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'), o = x.createImageData(w, h);
  const H = (i, j) => s[(((j + h) % h) * w + ((i + w) % w)) * 4] / 255;
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const dx = (H(i + 1, j) - H(i - 1, j)) * k, dy = (H(i, j + 1) - H(i, j - 1)) * k, l = Math.hypot(dx, dy, 1), q = (j * w + i) * 4; o.data[q] = (-dx / l * 0.5 + 0.5) * 255; o.data[q + 1] = (dy / l * 0.5 + 0.5) * 255; o.data[q + 2] = (1 / l * 0.5 + 0.5) * 255; o.data[q + 3] = 255; }
  x.putImageData(o, 0, 0); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}

const TEX = {};
// paredes pintadas (cor da casa sobre reboco manchado) e tijolo baiano aparente
const MATS = {};
function rioMaterial(mat, color) {
  const key = mat + color; if (MATS[key]) return MATS[key];
  if (mat === 'brick') { const b = brickTex(); return (MATS[key] = new THREE.MeshStandardMaterial({ map: b.map, normalMap: b.normalMap, normalScale: new THREE.Vector2(1.2, 1.2), roughness: 0.9 })); }
  if (mat === 'plaster' && color != null) { const t = getMaterialTextures('plaster'); return (MATS[key] = new THREE.MeshStandardMaterial({ map: paintTex(), color, normalMap: t.normalMap, roughnessMap: t.roughnessMap, roughness: 1, normalScale: new THREE.Vector2(0.8, 0.8) })); }
  return null;
}
function asphaltTex() {
  return TEX.asphalt ||= canvasTex(512, (x, n) => {
    const r = rnd(7); x.fillStyle = '#3a3b3d'; x.fillRect(0, 0, n, n);
    for (let i = 0; i < 9000; i++) { const v = 40 + r() * 40; x.fillStyle = `rgb(${v},${v},${v + 2})`; x.fillRect(r() * n, r() * n, 1 + r() * 2, 1 + r() * 2); }
    for (let i = 0; i < 14; i++) { x.strokeStyle = 'rgba(20,20,20,0.6)'; x.lineWidth = 1 + r() * 1.5; x.beginPath(); let px = r() * n, py = r() * n; x.moveTo(px, py); for (let k = 0; k < 6; k++) { px += (r() - 0.5) * 60; py += (r() - 0.5) * 60; x.lineTo(px, py); } x.stroke(); } // rachaduras
    for (let i = 0; i < 6; i++) { const g = x.createRadialGradient(0, 0, 0, 0, 0, 40); const px = r() * n, py = r() * n; x.save(); x.translate(px, py); g.addColorStop(0, 'rgba(10,10,10,0.45)'); g.addColorStop(1, 'rgba(10,10,10,0)'); x.fillStyle = g; x.fillRect(-40, -40, 80, 80); x.restore(); } // manchas de óleo
  }, { repeat: [12, 2] });
}
// calçadão de Copacabana: ondas pretas e brancas de pedra portuguesa
function waveTex() {
  if (TEX.wave) return TEX.wave;
  const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d');
  x.fillStyle = '#f1ede4'; x.fillRect(0, 0, 256, 256); x.fillStyle = '#26262a';
  for (const off of [0, 128]) { x.beginPath(); x.moveTo(0, off); for (let i = 0; i <= 256; i += 4) x.lineTo(i, off + 32 + Math.sin(i / 256 * Math.PI * 2) * 30); for (let i = 256; i >= 0; i -= 4) x.lineTo(i, off + 64 + Math.sin(i / 256 * Math.PI * 2) * 30); x.closePath(); x.fill(); }
  // pedrinhas (rejunte)
  const h = document.createElement('canvas'); h.width = h.height = 256; const hx = h.getContext('2d'); hx.fillStyle = '#8a8a8a'; hx.fillRect(0, 0, 256, 256);
  const r = rnd(3); for (let j = 0; j < 256; j += 6) for (let i = 0; i < 256; i += 6) { const v = 150 + r() * 70; hx.fillStyle = `rgb(${v},${v},${v})`; hx.fillRect(i + 1, j + 1, 4 + r(), 4 + r()); x.fillStyle = 'rgba(0,0,0,0.12)'; x.fillRect(i, j, 6, 1); x.fillRect(i, j, 1, 6); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(110, 2);
  const nm = heightToNormal(h, 2.5); nm.repeat.copy(t.repeat);
  return (TEX.wave = { map: t, normalMap: nm });
}
function brickTex() {
  if (TEX.brick) return TEX.brick;
  const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d');
  const h = document.createElement('canvas'); h.width = h.height = 256; const hx = h.getContext('2d');
  x.fillStyle = '#9b9283'; x.fillRect(0, 0, 256, 256); hx.fillStyle = '#404040'; hx.fillRect(0, 0, 256, 256);
  const r = rnd(19);
  for (let row = 0; row < 16; row++) for (let col = -1; col < 9; col++) {
    const bx = col * 32 + (row % 2) * 16 + 1, by = row * 16 + 1, v = r();
    x.fillStyle = `rgb(${170 + v * 50 | 0},${80 + v * 30 | 0},${45 + v * 20 | 0})`; x.fillRect(bx, by, 30, 14);
    for (let k = 0; k < 6; k++) { x.fillStyle = `rgba(60,20,10,${r() * 0.3})`; x.fillRect(bx + r() * 28, by + r() * 12, 2, 2); } // furos do tijolo baiano
    hx.fillStyle = `rgb(${190 + v * 40 | 0},${190 + v * 40 | 0},${190 + v * 40 | 0})`; hx.fillRect(bx, by, 30, 14);
  }
  // massa escorrida
  for (let i = 0; i < 30; i++) { x.fillStyle = 'rgba(160,155,140,0.55)'; x.fillRect(r() * 256, r() * 256, 2 + r() * 6, 6 + r() * 20); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping;
  const nm = heightToNormal(h, 3); return (TEX.brick = { map: t, normalMap: nm });
}
// parede pintada e descascada (cor por casa) com manchas de umidade
function paintTex() {
  if (TEX.paint) return TEX.paint;
  const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'), r = rnd(29);
  x.fillStyle = '#ffffff'; x.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2600; i++) { const v = 220 + r() * 35; x.fillStyle = `rgb(${v},${v},${v})`; x.fillRect(r() * 256, r() * 256, 2, 2); }
  for (let i = 0; i < 9; i++) { const g = x.createLinearGradient(0, 0, 0, 80); const px = r() * 256; g.addColorStop(0, 'rgba(90,80,70,0.35)'); g.addColorStop(1, 'rgba(90,80,70,0)'); x.fillStyle = g; x.fillRect(px, r() * 120, 10 + r() * 30, 80 + r() * 60); }
  for (let i = 0; i < 16; i++) { x.fillStyle = `rgba(150,90,60,${0.3 + r() * 0.4})`; x.beginPath(); const px = r() * 256, py = r() * 256; for (let k = 0; k < 8; k++) x.lineTo(px + (r() - 0.5) * 26, py + (r() - 0.5) * 18); x.fill(); } // reboco caído mostrando tijolo
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; return (TEX.paint = t);
}
function graffitiTex(seed) {
  return TEX['graffitiTex' + seed] ||= canvasTex(256, (x, n) => {
    const r = rnd(seed), cols = ['#ff3b6b', '#ffd400', '#00c2ff', '#7cff4f', '#ff7a00', '#b45bff', '#ffffff'];
    x.clearRect(0, 0, n, n);
    for (let k = 0; k < 3; k++) {
      x.lineCap = 'round'; x.lineJoin = 'round'; const c1 = cols[(r() * cols.length) | 0], c2 = cols[(r() * cols.length) | 0];
      x.strokeStyle = '#111'; x.lineWidth = 22; const pts = []; let px = 30 + r() * 60, py = 70 + k * 55 + r() * 20;
      for (let i = 0; i < 6; i++) { pts.push([px, py]); px += 20 + r() * 30; py += (r() - 0.5) * 50; }
      const path = () => { x.beginPath(); pts.forEach(([a, b], i) => (i ? x.lineTo(a, b) : x.moveTo(a, b))); x.stroke(); };
      path(); x.strokeStyle = c1; x.lineWidth = 14; path(); x.strokeStyle = c2; x.lineWidth = 4; path();
    }
    x.font = '900 46px Impact, Arial Black'; x.fillStyle = cols[(r() * 7) | 0]; x.strokeStyle = '#111'; x.lineWidth = 6;
    const words = ['RIO', 'PAZ', 'MORRO', 'CRIA', 'ZONA SUL', 'FÉ']; const wd = words[(r() * words.length) | 0];
    x.save(); x.translate(n / 2, n * 0.82); x.rotate((r() - 0.5) * 0.3); x.textAlign = 'center'; x.strokeText(wd, 0, 0); x.fillText(wd, 0, 0); x.restore();
  });
}
// marcas de tiro: furos com reboco lascado em volta (transparente)
function bulletTex(seed) {
  return TEX['bulletTex' + seed] ||= canvasTex(256, (x, n) => { const r = rnd(seed); x.clearRect(0, 0, n, n);
    const cx = n * (0.3 + r() * 0.4), cy = n * (0.3 + r() * 0.4), k = 8 + ((r() * 14) | 0);
    for (let i = 0; i < k; i++) { const px = cx + (r() - 0.5) * n * 0.7, py = cy + (r() - 0.5) * n * 0.6, rr = 5 + r() * 7;
      x.fillStyle = 'rgba(210,200,185,0.9)'; x.beginPath(); for (let j = 0; j < 9; j++) { const a = j / 9 * 6.28; x.lineTo(px + Math.cos(a) * rr * (0.7 + r() * 0.6), py + Math.sin(a) * rr * (0.7 + r() * 0.6)); } x.fill();
      x.fillStyle = 'rgba(120,110,100,0.9)'; x.beginPath(); x.arc(px, py, rr * 0.45, 0, 7); x.fill(); x.fillStyle = '#141210'; x.beginPath(); x.arc(px, py, rr * 0.22, 0, 7); x.fill(); }
  });
}
function brazilFlagTex() {
  return TEX.br ||= canvasTex(256, (x, n) => { x.fillStyle = '#1f9a3c'; x.fillRect(0, 0, n, n); x.fillStyle = '#f7d116'; x.beginPath(); x.moveTo(n * 0.08, n / 2); x.lineTo(n / 2, n * 0.12); x.lineTo(n * 0.92, n / 2); x.lineTo(n / 2, n * 0.88); x.fill();
    x.fillStyle = '#1d3b8f'; x.beginPath(); x.arc(n / 2, n / 2, n * 0.21, 0, 7); x.fill(); x.strokeStyle = '#fff'; x.lineWidth = 8; x.beginPath(); x.arc(n / 2, n * 0.75, n * 0.32, -2.35, -0.8); x.stroke();
    x.fillStyle = '#fff'; const r = rnd(4); for (let i = 0; i < 18; i++) { x.beginPath(); x.arc(n * 0.36 + r() * n * 0.28, n * 0.48 + r() * n * 0.16, 2, 0, 7); x.fill(); } });
}
// bandeiras de torcida genéricas (listras/cores, sem escudo de clube real)
function clubFlagTex(i) {
  const P = [['#c8102e', '#111111'], ['#111111', '#ffffff'], ['#0f7a3a', '#ffffff'], ['#8a1538', '#ffffff'], ['#1d3b8f', '#ffffff'], ['#c8102e', '#ffffff']];
  const [a, b] = P[i % P.length];
  return TEX['club' + i] ||= canvasTex(256, (x, n) => { const st = i % 2 ? 'v' : 'h'; for (let k = 0; k < 8; k++) { x.fillStyle = k % 2 ? b : a; if (st === 'h') x.fillRect(0, k * n / 8, n, n / 8); else x.fillRect(k * n / 8, 0, n / 8, n); }
    x.fillStyle = b; x.beginPath(); x.arc(n / 2, n / 2, n * 0.17, 0, 7); x.fill(); x.fillStyle = a; x.font = `900 ${n * 0.16}px Arial Black`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('★', n / 2, n / 2 + 2); });
}
function ballTex() {
  return TEX.ball ||= canvasTex(256, (x, n) => { x.fillStyle = '#f4f4f4'; x.fillRect(0, 0, n, n); x.fillStyle = '#111';
    for (let j = 0; j < 4; j++) for (let i = 0; i < 5; i++) { const px = (i + (j % 2) * 0.5) * n / 5 + 20, py = j * n / 4 + 32; x.beginPath(); for (let k = 0; k < 5; k++) { const a = k / 5 * 6.28 - 1.57; x.lineTo(px + Math.cos(a) * 15, py + Math.sin(a) * 15); } x.fill(); } });
}
function jerseyTex(color, num) {
  return TEX['js' + color + num] ||= canvasTex(128, (x, n) => { x.fillStyle = color; x.fillRect(0, 0, n, n); x.fillStyle = color === '#f7d116' ? '#1f9a3c' : '#ffffff'; x.font = '900 60px Arial Black'; x.textAlign = 'center'; x.fillText(String(num), n / 2, n * 0.72); });
}
// sujeira no chão: manchas, poças secas, papel e latinhas
function dirtTex(seed) {
  return TEX['dirtTex' + seed] ||= canvasTex(256, (x, n) => { const r = rnd(seed); x.clearRect(0, 0, n, n);
    for (let i = 0; i < 6; i++) { const g = x.createRadialGradient(0, 0, 0, 0, 0, 60); const px = r() * n, py = r() * n; x.save(); x.translate(px, py); x.scale(1 + r(), 0.6 + r() * 0.6); g.addColorStop(0, 'rgba(40,32,22,0.55)'); g.addColorStop(1, 'rgba(40,32,22,0)'); x.fillStyle = g; x.fillRect(-60, -60, 120, 120); x.restore(); }
    for (let i = 0; i < 40; i++) { x.fillStyle = ['#e8e2d0', '#c43a2f', '#2f6fb0', '#f2c230', '#5c5c5c', '#ffffff'][(r() * 6) | 0]; x.save(); x.translate(r() * n, r() * n); x.rotate(r() * 6); x.fillRect(-3, -2, 4 + r() * 9, 3 + r() * 6); x.restore(); }
  });
}
function courtTex() {
  return TEX.court ||= canvasTex(512, (x, n) => {
    x.fillStyle = '#2f6e8e'; x.fillRect(0, 0, n, n); x.fillStyle = '#3f8f4a'; x.fillRect(40, 70, n - 80, n - 140);
    const r = rnd(5); for (let i = 0; i < 3000; i++) { x.fillStyle = `rgba(0,0,0,${r() * 0.12})`; x.fillRect(r() * n, r() * n, 2, 2); }
    x.strokeStyle = '#f4f4f4'; x.lineWidth = 6; x.strokeRect(50, 80, n - 100, n - 160); x.beginPath(); x.moveTo(n / 2, 80); x.lineTo(n / 2, n - 80); x.stroke();
    x.beginPath(); x.arc(n / 2, n / 2, 60, 0, 7); x.stroke();
    for (const sx of [50, n - 50]) { x.beginPath(); x.arc(sx, n / 2, 90, sx < n / 2 ? -Math.PI / 2 : Math.PI / 2, sx < n / 2 ? Math.PI / 2 : Math.PI * 1.5); x.stroke(); }
  }, { srgb: true });
}
function waterNormal() {
  if (TEX.water) return TEX.water;
  const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'); const r = rnd(77);
  x.fillStyle = '#808080'; x.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 400; i++) { const g = x.createRadialGradient(0, 0, 0, 0, 0, 20); const px = r() * 256, py = r() * 256; x.save(); x.translate(px, py); x.scale(2.5, 1); g.addColorStop(0, `rgba(${r() < 0.5 ? 255 : 0},${r() < 0.5 ? 255 : 0},${r() < 0.5 ? 255 : 0},0.25)`); g.addColorStop(1, 'rgba(128,128,128,0)'); x.fillStyle = g; x.fillRect(-20, -20, 40, 40); x.restore(); }
  const t = heightToNormal(c, 3); t.repeat.set(30, 12); return (TEX.water = t);
}

// ---------- peças ----------
const M = {};
function mats() {
  if (M.ready) return; M.ready = true;
  M.carPaint = (c) => (M['p' + c] ||= new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.42, metalness: 0.35, clearcoat: 0.5, clearcoatRoughness: 0.35 }));
  M.burned = new THREE.MeshStandardMaterial({ color: 0x1e1a17, roughness: 0.95, metalness: 0.2 });
  M.rust = new THREE.MeshStandardMaterial({ color: 0x6b3b22, roughness: 0.9, metalness: 0.3 });
  M.glass = new THREE.MeshPhysicalMaterial({ color: 0x1a2630, roughness: 0.08, metalness: 0.1, transparent: true, opacity: 0.55 });
  M.tire = new THREE.MeshStandardMaterial({ color: 0x151515, roughness: 0.92 });
  M.rim = new THREE.MeshStandardMaterial({ color: 0x9aa0a4, roughness: 0.35, metalness: 0.85 });
  M.chrome = new THREE.MeshStandardMaterial({ color: 0xd6d9dc, roughness: 0.2, metalness: 1 });
  M.light = new THREE.MeshStandardMaterial({ color: 0xfff6dd, emissive: 0x333322, roughness: 0.2 });
  M.redLight = new THREE.MeshStandardMaterial({ color: 0xb01818, roughness: 0.3 });
  M.dark = new THREE.MeshStandardMaterial({ color: 0x141414, roughness: 0.8 });
  M.concrete = new THREE.MeshStandardMaterial({ color: 0xb9b6ad, roughness: 0.95 });
  M.sandbag = new THREE.MeshStandardMaterial({ color: 0xb59e72, roughness: 1 });
  M.wood = new THREE.MeshStandardMaterial({ color: 0x8a6a45, roughness: 0.9 });
  M.tank = new THREE.MeshStandardMaterial({ color: 0x2f74b8, roughness: 0.5 });
  M.rebar = new THREE.MeshStandardMaterial({ color: 0x5a3b28, roughness: 0.7, metalness: 0.6 });
  M.metal = new THREE.MeshStandardMaterial({ color: 0x8a8f94, roughness: 0.5, metalness: 0.7 });
  M.white = new THREE.MeshStandardMaterial({ color: 0xf2f2f2, roughness: 0.6 });
  M.windowDark = new THREE.MeshStandardMaterial({ color: 0x121416, roughness: 0.3, metalness: 0.2 });
  M.frame = new THREE.MeshStandardMaterial({ color: 0xece6da, roughness: 0.7 });
  M.ember = new THREE.MeshStandardMaterial({ color: 0x331000, emissive: 0xff5a10, emissiveIntensity: 2.2, roughness: 0.9 });
}
const box = (w, h, d, m) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
const put = (p, o, x, y, z) => { o.position.set(x, y, z); p.add(o); return o; };

function buildCar(kind, flipped) {
  mats();
  const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
  const burned = kind === 'burned', stripped = kind === 'stripped' || kind === 'stripped2';
  const paint = burned ? M.burned : stripped ? new THREE.MeshStandardMaterial({ map: rustyPaintTex(kind === 'stripped' ? '#3d6b8c' : '#8c8a83'), roughness: 0.85, metalness: 0.3 }) : M.carPaint({ taxi: 0xf2c400, red: 0xa3201c, blue: 0x2b4f8a, police: 0xf0f0f0, white: 0xe8e8e2 }[kind] || 0x777777);
  // carroceria em perfil extrudado (capô, para-brisa, teto, porta-malas)
  const s = new THREE.Shape(); const pts = [[-2.2, 0.35], [2.2, 0.35], [2.22, 0.75], [1.95, 0.88], [0.9, 0.92], [0.45, 1.38], [-0.9, 1.4], [-1.55, 0.95], [-2.15, 0.9], [-2.25, 0.6]];
  s.moveTo(...pts[0]); for (const p of pts.slice(1)) s.lineTo(...p);
  const geo = new THREE.ExtrudeGeometry(s, { depth: 1.7, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.05, bevelSegments: 2 }); geo.translate(0, 0, -0.85);
  const shell = new THREE.Mesh(geo, paint); body.add(shell);
  // vidros (escuros/quebrados) nas laterais e para-brisa
  for (const sz of [-0.88, 0.88]) { const w = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.38), M.glass); w.position.set(-0.2, 1.12, sz); if (sz < 0) w.rotation.y = Math.PI; body.add(w); }
  const ws = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 1.55), M.glass); ws.position.set(0.68, 1.14, 0); ws.rotation.set(0, Math.PI / 2, 0); ws.rotateX(-0.75); body.add(ws);
  // rodas (pneu + aro), para-choques, faróis, maçanetas, retrovisores
  for (const [wx, wz] of [[1.4, 0.82], [-1.4, 0.82], [1.4, -0.82], [-1.4, -0.82]]) {
    const missing = stripped || (burned && wx < 0 && wz > 0); // rodas roubadas: carro em cima de tijolos
    if (missing) { for (let k = 0; k < 2; k++) { const blk = box(0.2, 0.1, 0.3, new THREE.MeshStandardMaterial({ color: 0xb4572f, roughness: 0.9 })); blk.position.set(wx, 0.05 + k * 0.1, wz * 0.85); blk.rotation.y = k * 0.4; g.add(blk); } const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.12, 10), M.rust); hub.rotation.x = Math.PI / 2; hub.position.set(wx, 0.34, wz * 0.92); body.add(hub); continue; }
    const t = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.24, 20), burned ? M.burned : M.tire); t.rotation.x = Math.PI / 2; t.position.set(wx, 0.34, wz); body.add(t);
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.25, 12), burned ? M.rust : M.rim); rim.rotation.x = Math.PI / 2; rim.position.set(wx, 0.34, wz); body.add(rim);
  }
  for (const bx of [-2.28, 2.28]) put(body, box(0.1, 0.18, 1.75, burned ? M.rust : M.dark), bx, 0.45, 0);
  if (!burned) {
    for (const sz of [-0.6, 0.6]) { put(body, box(0.05, 0.12, 0.32, M.light), 2.25, 0.68, sz); put(body, box(0.05, 0.1, 0.3, M.redLight), -2.27, 0.72, sz); }
    for (const sz of [-0.9, 0.9]) put(body, box(0.18, 0.08, 0.06, M.dark), 0.55, 1.0, sz);
  }
  if (kind === 'taxi') { put(body, box(4.3, 0.12, 0.02, M.carPaint(0x1f5fbf)), 0, 0.72, 0.87); put(body, box(4.3, 0.12, 0.02, M.carPaint(0x1f5fbf)), 0, 0.72, -0.87); put(body, box(0.5, 0.14, 0.22, M.white), -0.2, 1.47, 0); }
  if (kind === 'police') { put(body, box(4.3, 0.18, 0.02, M.carPaint(0x1b2a5a)), 0, 0.68, 0.87); put(body, box(4.3, 0.18, 0.02, M.carPaint(0x1b2a5a)), 0, 0.68, -0.87);
    const bar = put(body, box(0.3, 0.1, 1.0, M.dark), -0.2, 1.46, 0); put(bar, box(0.28, 0.08, 0.4, new THREE.MeshStandardMaterial({ color: 0xff2020, emissive: 0x550000 })), 0, 0.04, 0.27); put(bar, box(0.28, 0.08, 0.4, new THREE.MeshStandardMaterial({ color: 0x2040ff, emissive: 0x000055 })), 0, 0.04, -0.27); }
  if (stripped) { // sem portas, capô aberto, motor e bancos arrancados, vidros quebrados no chão
    body.position.y = -0.14; const hood = put(body, box(1.1, 0.04, 1.6, paint), 1.6, 1.35, 0); hood.rotation.z = 1.1;
    for (const sz of [-0.9, 0.9]) put(body, box(1.0, 0.55, 0.03, M.dark), -0.1, 0.95, sz); // buracos das portas
    put(body, box(0.9, 0.3, 1.4, M.dark), 1.5, 0.75, 0);
    for (let i = 0; i < 14; i++) { const gl = box(0.06 + Math.random() * 0.1, 0.01, 0.06 + Math.random() * 0.1, M.glass); gl.position.set((Math.random() - 0.5) * 4.5, 0.01, (Math.random() - 0.5) * 3); g.add(gl); }
    const tag = put(body, new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.6), new THREE.MeshStandardMaterial({ map: graffitiTex(kind.length * 7), transparent: true, depthWrite: false })), -1.2, 0.95, 0.87);
  }
  if (burned) { // capô amassado aberto e fuligem
    const hood = put(body, box(1.1, 0.04, 1.6, M.burned), 1.55, 1.15, 0); hood.rotation.z = 0.9;
    for (let i = 0; i < 5; i++) put(body, box(0.4 + Math.random() * 0.4, 0.02, 0.3 + Math.random() * 0.4, M.rust), (Math.random() - 0.5) * 3, 1.4, (Math.random() - 0.5) * 1.2);
  }
  if (flipped) { body.rotation.z = Math.PI; body.position.y = 1.42; }
  g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return g;
}
function rustyPaintTex(base) {
  return TEX['rp' + base] ||= canvasTex(256, (x, n) => { const r = rnd(base.length * 31); x.fillStyle = base; x.fillRect(0, 0, n, n);
    for (let i = 0; i < 60; i++) { x.fillStyle = `rgba(${110 + r() * 40},${50 + r() * 20},${20},${0.35 + r() * 0.5})`; x.beginPath(); const px = r() * n, py = r() * n; for (let k = 0; k < 7; k++) x.lineTo(px + (r() - 0.5) * 30, py + (r() - 0.5) * 22); x.fill(); }
    for (let i = 0; i < 2500; i++) { x.fillStyle = `rgba(0,0,0,${r() * 0.12})`; x.fillRect(r() * n, r() * n, 2, 2); }
    // marcas de tiro na lataria
    for (let i = 0; i < 9; i++) { const px = r() * n, py = r() * n; x.fillStyle = '#d8d8d8'; x.beginPath(); x.arc(px, py, 4, 0, 7); x.fill(); x.fillStyle = '#111'; x.beginPath(); x.arc(px, py, 2, 0, 7); x.fill(); } });
}

function buildBus() {
  mats(); const g = new THREE.Group();
  const shell = box(2.5, 2.7, 7.6, M.burned); shell.position.y = 1.55; g.add(shell);
  for (let i = 0; i < 6; i++) for (const sx of [-1.26, 1.26]) put(g, box(0.02, 0.9, 1.0, M.windowDark), sx, 2.1, -3 + i * 1.2);
  put(g, box(2.4, 1.0, 0.02, M.windowDark), 0, 2.1, 3.81);
  for (const [x, z] of [[1.1, 2.6], [-1.1, 2.6], [1.1, -2.4], [-1.1, -2.4]]) { const r = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.25, 16), M.rust); r.rotation.z = Math.PI / 2; r.position.set(x, 0.5, z); g.add(r); }
  for (let i = 0; i < 10; i++) put(g, box(0.6, 0.04, 0.6, M.rust), (Math.random() - 0.5) * 2, 2.92, (Math.random() - 0.5) * 7); // teto derretido
  const stripe = box(2.52, 0.25, 7.62, M.rust); stripe.position.y = 1.0; g.add(stripe);
  g.traverse((o) => { if (o.isMesh) o.castShadow = o.receiveShadow = true; });
  return g;
}
function buildTires(n, burning) {
  mats(); const g = new THREE.Group();
  for (let i = 0; i < n; i++) { const t = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.13, 10, 22), burning && i === n - 1 ? M.ember : M.tire); t.rotation.x = Math.PI / 2; t.position.set((Math.random() - 0.5) * 0.08, 0.12 + i * 0.24, (Math.random() - 0.5) * 0.08); g.add(t); }
  g.traverse((o) => { if (o.isMesh) o.castShadow = o.receiveShadow = true; }); return g;
}
function buildJersey(len) {
  mats(); const s = new THREE.Shape(); s.moveTo(-0.3, 0); s.lineTo(0.3, 0); s.lineTo(0.3, 0.08); s.lineTo(0.12, 0.3); s.lineTo(0.09, 0.85); s.lineTo(-0.09, 0.85); s.lineTo(-0.12, 0.3); s.lineTo(-0.3, 0.08);
  const geo = new THREE.ExtrudeGeometry(s, { depth: len, bevelEnabled: false }); geo.translate(0, 0, -len / 2);
  const m = new THREE.Mesh(geo, M.concrete); m.castShadow = m.receiveShadow = true;
  const g = new THREE.Group(); g.add(m);
  for (let i = 0; i < Math.floor(len / 1.2); i++) { const st = box(0.62, 0.1, 0.25, new THREE.MeshStandardMaterial({ color: i % 2 ? 0xd62020 : 0xf0f0f0, roughness: 0.8 })); st.position.set(0, 0.62, -len / 2 + 0.6 + i * 1.2); g.add(st); }
  return g;
}
function buildSandbags(w, d, h) {
  mats(); const g = new THREE.Group(), along = w > d, L = Math.max(w, d), rows = Math.round(h / 0.22);
  for (let r = 0; r < rows; r++) for (let i = 0; i < Math.ceil(L / 0.55); i++) {
    const b = new THREE.Mesh(new THREE.CapsuleGeometry(0.13, 0.32, 4, 8), M.sandbag); b.rotation.z = Math.PI / 2; b.scale.set(1, 1, 0.75 + Math.random() * 0.15);
    const o = -L / 2 + 0.28 + i * 0.55 + (r % 2) * 0.27; if (o > L / 2 - 0.2) continue;
    if (along) b.position.set(o, 0.12 + r * 0.21, 0); else { b.rotation.set(0, Math.PI / 2, Math.PI / 2); b.position.set(0, 0.12 + r * 0.21, o); }
    b.castShadow = b.receiveShadow = true; g.add(b);
  }
  return g;
}
function buildKiosk(color, big) {
  mats(); const g = new THREE.Group(), W = big ? 3.2 : 2.6;
  put(g, box(W, 1.1, W, M.white), 0, 0.55, 0);
  put(g, box(W + 0.1, 0.08, W + 0.1, M.wood), 0, 1.12, 0); // balcão
  for (const [x, z] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) put(g, box(0.1, 1.5, 0.1, M.metal), x * W * 0.45, 1.85, z * W * 0.45);
  const roof = put(g, new THREE.Mesh(new THREE.ConeGeometry(W * 0.95, 0.7, 4), new THREE.MeshStandardMaterial({ color, roughness: 0.6 })), 0, 2.95, 0); roof.rotation.y = Math.PI / 4;
  const sign = put(g, box(W * 0.9, 0.35, 0.05, M.white), 0, 2.45, -W / 2 - 0.05);
  const tex = canvasTex(256, (x, n) => { x.fillStyle = '#fff'; x.fillRect(0, 0, n, n); x.fillStyle = '#' + color.toString(16).padStart(6, '0'); x.font = '900 70px Arial Black'; x.textAlign = 'center'; x.fillText(big ? 'QUIOSQUE' : 'COCO', n / 2, n * 0.42); x.font = '700 50px Arial'; x.fillText(big ? 'DO ZÉ' : 'GELADO', n / 2, n * 0.72); });
  sign.material = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.6 });
  for (let i = 0; i < 6; i++) { const c = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), new THREE.MeshStandardMaterial({ color: 0x4e8a2e, roughness: 0.7 })); c.position.set(-W * 0.3 + i * 0.18, 1.25, W * 0.3); g.add(c); }
  // cadeiras e mesa de plástico
  for (let i = 0; i < 2; i++) { const t = new THREE.Group(); put(t, new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.04, 16), new THREE.MeshStandardMaterial({ color: 0xe6e6e6, roughness: 0.6 })), 0, 0.7, 0); put(t, new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.05, 0.7, 6), M.white), 0, 0.35, 0); t.position.set(-W * 0.9 + i * W * 1.8, 0, W * 0.1); if (i) t.rotation.z = 1.4; g.add(t); }
  g.traverse((o) => { if (o.isMesh) o.castShadow = o.receiveShadow = true; }); return g;
}
function buildStreetLight() {
  mats(); const g = new THREE.Group();
  put(g, new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.13, 7, 8), M.metal), 0, 3.5, 0);
  const arm = put(g, box(0.08, 0.08, 1.6, M.metal), 0, 6.9, 0.7);
  put(g, box(0.35, 0.12, 0.55, M.metal), 0, 6.82, 1.45); put(g, box(0.28, 0.02, 0.45, M.light), 0, 6.75, 1.45);
  return g;
}
function buildLifeguard() {
  mats(); const g = new THREE.Group();
  for (const [x, z] of [[0.8, 0.8], [-0.8, 0.8], [0.8, -0.8], [-0.8, -0.8]]) put(g, box(0.15, 2.2, 0.15, M.wood), x, 1.1, z);
  put(g, box(2, 0.12, 2, M.wood), 0, 2.2, 0); put(g, box(2, 0.9, 0.06, M.white), 0, 2.7, 1); put(g, box(0.06, 0.9, 2, M.white), 1, 2.7, 0);
  const roof = put(g, box(2.3, 0.08, 2.3, new THREE.MeshStandardMaterial({ color: 0xd62a20 })), 0, 3.7, 0); for (const [x, z] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) put(g, box(0.06, 1.4, 0.06, M.metal), x, 2.95, z);
  const flag = put(g, box(0.02, 0.4, 0.6, new THREE.MeshStandardMaterial({ color: 0xe53b2c, side: THREE.DoubleSide })), -1.05, 4.5, -0.8); put(g, box(0.04, 1.6, 0.04, M.metal), -1.05, 4.0, -1.1);
  g.traverse((o) => { if (o.isMesh) o.castShadow = o.receiveShadow = true; }); return g;
}
function buildBoat() {
  mats(); const g = new THREE.Group(), s = new THREE.Shape();
  s.moveTo(-2.2, 0.5); s.quadraticCurveTo(-1.6, -0.1, 0, -0.1); s.quadraticCurveTo(1.8, -0.1, 2.3, 0.7); s.lineTo(2.1, 0.75); s.quadraticCurveTo(1.2, 0.35, 0, 0.4); s.lineTo(-2.2, 0.62);
  const geo = new THREE.ExtrudeGeometry(s, { depth: 1.4, bevelEnabled: false }); geo.translate(0, 0.15, -0.7);
  const hull = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: 0x2f86b8, roughness: 0.6, side: THREE.DoubleSide })); g.add(hull);
  put(g, box(0.25, 0.06, 1.3, M.wood), 0, 0.5, 0); put(g, box(0.25, 0.06, 1.3, M.wood), -1.1, 0.5, 0);
  g.rotation.z = 0.12; g.traverse((o) => { if (o.isMesh) o.castShadow = o.receiveShadow = true; }); return g;
}
function buildUmbrella(color) {
  const g = new THREE.Group();
  put(g, new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 2.3, 6), M.white), 0, 1.15, 0);
  const top = put(g, new THREE.Mesh(new THREE.ConeGeometry(1.3, 0.5, 12, 1, true), new THREE.MeshStandardMaterial({ color, roughness: 0.7, side: THREE.DoubleSide })), 0, 2.2, 0);
  const chair = put(g, box(0.55, 0.04, 1.2, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6 })), 0.9, 0.3, 0.3); chair.rotation.x = -0.3;
  const towel = put(g, box(0.8, 0.01, 1.6, new THREE.MeshStandardMaterial({ color: 0xf28a2e })), -0.8, 0.01, 0.4); towel.rotation.y = 0.3;
  g.rotation.z = 0.08; g.traverse((o) => { if (o.isMesh) o.castShadow = true; }); return g;
}
function buildDumpster(color) {
  mats(); const g = new THREE.Group(), m = new THREE.MeshStandardMaterial({ color, roughness: 0.7, metalness: 0.4 });
  const s = new THREE.Shape(); s.moveTo(-1.2, 0.1); s.lineTo(1.2, 0.1); s.lineTo(1.4, 1.3); s.lineTo(-1.4, 1.3); s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, { depth: 1.1, bevelEnabled: false }); geo.translate(0, 0, -0.55); g.add(new THREE.Mesh(geo, m));
  for (let i = 0; i < 8; i++) { const r = put(g, box(0.3 + Math.random() * 0.5, 0.2 + Math.random() * 0.3, 0.3 + Math.random() * 0.4, i % 2 ? M.concrete : M.wood), (Math.random() - 0.5) * 2, 1.35 + Math.random() * 0.2, (Math.random() - 0.5) * 0.8); r.rotation.set(Math.random(), Math.random(), Math.random()); }
  g.traverse((o) => { if (o.isMesh) o.castShadow = o.receiveShadow = true; }); return g;
}

// detalhes de cada casa: janelas com moldura e grade, portas, caixa d'água, ferros na laje, varal, antena, pichação, ar-condicionado
function decorateHouse(group, b, rng) {
  mats();
  const w = b.maxX - b.minX, h = b.maxY - b.minY, d = b.maxZ - b.minZ, cx = (b.minX + b.maxX) / 2, cz = (b.minZ + b.maxZ) / 2;
  const floors = Math.max(1, Math.round(h / 3.1));
  const faces = [{ ax: 'z', at: b.minZ - 0.02, a: b.minX, b: b.maxX, n: -1 }, { ax: 'z', at: b.maxZ + 0.02, a: b.minX, b: b.maxX, n: 1 }, { ax: 'x', at: b.minX - 0.02, a: b.minZ, b: b.maxZ, n: -1 }, { ax: 'x', at: b.maxX + 0.02, a: b.minZ, b: b.maxZ, n: 1 }];
  const geos = { win: [], frame: [], grate: [], door: [] };
  for (const f of faces) {
    const len = f.b - f.a, n = Math.max(1, Math.floor(len / 2.6));
    for (let fl = 0; fl < floors; fl++) for (let i = 0; i < n; i++) {
      if (rng() < 0.25 || b.noWin) continue;
      const c = f.a + (i + 0.5) * len / n + (rng() - 0.5) * 0.4, y = fl * 3.1 + 1.7, isDoor = fl === 0 && i === Math.floor(n / 2) && rng() < 0.7;
      const ww = isDoor ? 0.9 : 0.8 + rng() * 0.4, hh = isDoor ? 2.05 : 0.9 + rng() * 0.3, yy = isDoor ? 1.03 : y;
      const mk = (gw, gh, gd, off) => { const g = new THREE.BoxGeometry(f.ax === 'z' ? gw : gd, gh, f.ax === 'z' ? gd : gw); g.translate(f.ax === 'z' ? c : f.at + f.n * off, yy, f.ax === 'z' ? f.at + f.n * off : c); return g; };
      geos[isDoor ? 'door' : 'win'].push(mk(ww, hh, 0.05, 0));
      geos.frame.push(mk(ww + 0.14, 0.07, 0.1, 0.02).translate(0, hh / 2, 0), mk(ww + 0.14, 0.09, 0.14, 0.03).translate(0, -hh / 2, 0));
      if (!isDoor && rng() < 0.55) for (let k = 0; k < 5; k++) { const gb = mk(0.02, hh, 0.02, 0.06); gb.translate(f.ax === 'z' ? -ww / 2 + (k + 0.5) * ww / 5 : 0, 0, f.ax === 'z' ? 0 : -ww / 2 + (k + 0.5) * ww / 5); geos.grate.push(gb); }
      if (!isDoor && rng() < 0.12) { const ac = mk(0.6, 0.38, 0.45, 0.22); ac.translate(0, -hh / 2 - 0.3, 0); geos.frame.push(ac); } // ar-condicionado
    }
  }
  const add = (list, m) => { if (!list.length) return; const mm = new THREE.Mesh(mergeGeos(list), m); mm.castShadow = true; mm.receiveShadow = true; group.add(mm); };
  add(geos.win, M.windowDark); add(geos.frame, M.frame); add(geos.grate, M.metal);
  add(geos.door, new THREE.MeshStandardMaterial({ color: [0x6b4226, 0x2c5d8f, 0x7a2a22, 0x3c6b3a][b.seed % 4], roughness: 0.7 }));
  // laje: mureta, caixa d'água, ferros de espera, antena/parabólica, varal
  const top = b.maxY;
  const rim = box(w + 0.1, 0.35, d + 0.1, b.material === 'brick' ? M.concrete : M.frame); rim.position.set(cx, top + 0.17, cz); rim.castShadow = true; group.add(rim);
  if (rng() < 0.75) { const tk = new THREE.Group(); put(tk, new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.52, 0.95, 18), M.tank), 0, 0.48, 0); put(tk, new THREE.Mesh(new THREE.CylinderGeometry(0.66, 0.66, 0.08, 18), M.tank), 0, 0.98, 0); tk.position.set(b.minX + 0.9 + rng() * (w - 1.8), top, b.minZ + 0.9 + rng() * (d - 1.8)); tk.traverse((o) => { if (o.isMesh) o.castShadow = true; }); group.add(tk); }
  const rebar = []; for (const [x, z] of [[b.minX + 0.15, b.minZ + 0.15], [b.maxX - 0.15, b.minZ + 0.15], [b.minX + 0.15, b.maxZ - 0.15], [b.maxX - 0.15, b.maxZ - 0.15]]) for (let k = 0; k < 4; k++) { const r = new THREE.CylinderGeometry(0.012, 0.012, 0.9 + rng() * 0.5, 4); r.rotateZ((rng() - 0.5) * 0.3); r.translate(x + (k % 2) * 0.08, top + 0.6, z + ((k / 2) | 0) * 0.08); rebar.push(r); }
  add(rebar, M.rebar);
  if (rng() < 0.4) { const dish = new THREE.Mesh(new THREE.SphereGeometry(0.4, 14, 8, 0, Math.PI * 2, 0, 0.9), M.white); dish.rotation.x = -1.1; dish.position.set(cx + (rng() - 0.5) * w * 0.5, top + 0.8, cz + (rng() - 0.5) * d * 0.5); group.add(dish); }
  if (rng() < 0.5) { // varal com roupas coloridas
    const x0 = b.minX + 0.4, x1 = b.maxX - 0.4, z = cz + (rng() - 0.5) * d * 0.4, yy = top + 1.3;
    const line = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, x1 - x0, 4), M.dark); line.rotation.z = Math.PI / 2; line.position.set((x0 + x1) / 2, yy, z); group.add(line);
    for (let i = 0; i < Math.floor((x1 - x0) / 0.7); i++) { const cl = new THREE.Mesh(new THREE.PlaneGeometry(0.45, 0.55 + rng() * 0.3), new THREE.MeshStandardMaterial({ color: [0xe84a3c, 0x2f8fd8, 0xf2c230, 0xffffff, 0x3db36b][(rng() * 5) | 0], side: THREE.DoubleSide, roughness: 0.9 })); cl.position.set(x0 + 0.35 + i * 0.7, yy - 0.3, z); group.add(cl); }
  }
  // ---- barraco: toldos de telha ondulada sobre as portas, botijão de gás, saco de lixo, cadeira, vaso; marcas de tiro; bandeiras ----
  for (const f of faces) {
    const len = f.b - f.a; if (len < 2) continue;
    const c = f.a + len * (0.25 + rng() * 0.5), place = (o, y, off) => { if (f.ax === 'z') { o.position.set(c, y, f.at + f.n * off); o.rotation.y = f.n < 0 ? Math.PI : 0; } else { o.position.set(f.at + f.n * off, y, c); o.rotation.y = f.n * Math.PI / 2; } group.add(o); return o; };
    if (rng() < 0.45) { // toldo de telha de zinco ondulada
      const tw = 1.6 + rng() * 1.4, tg = new THREE.PlaneGeometry(tw, 1.1, 24, 1); const pa = tg.attributes.position; for (let i = 0; i < pa.count; i++) pa.setZ(i, Math.sin(pa.getX(i) * 40) * 0.015); tg.computeVertexNormals();
      const roof = new THREE.Mesh(tg, M.zinc ||= new THREE.MeshStandardMaterial({ color: 0x9aa1a6, roughness: 0.55, metalness: 0.6, side: THREE.DoubleSide })); roof.castShadow = true;
      const o = new THREE.Group(); roof.rotation.x = -Math.PI / 2 + 0.25; roof.position.set(0, 0, 0.5); o.add(roof); place(o, 2.55, 0);
    }
    if (rng() < 0.25) bulletMarks(group, f, c, 0.6 + rng() * 1.6, rng);
    if (rng() < 0.18) { const fl = new THREE.Mesh(flagGeo(1.3, 0.9), new THREE.MeshStandardMaterial({ map: rng() < 0.45 ? brazilFlagTex() : clubFlagTex((rng() * 6) | 0), side: THREE.DoubleSide, roughness: 0.9 })); place(fl, Math.min(h - 0.8, 4.6), 0.06); }
    if (h < 4.5 && rng() < 0.3) { const gas = new THREE.Group(); put(gas, new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.45, 12), new THREE.MeshStandardMaterial({ color: 0xc8102e, roughness: 0.5, metalness: 0.3 })), 0, 0.25, 0); put(gas, new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.015, 6, 12), M.metal), 0, 0.52, 0).rotation.x = Math.PI / 2; place(gas, 0, 0.25); }
  }
  if (h < 4 && rng() < 0.5) { // barraco de madeirite em cima da laje
    const sw = Math.min(w - 0.6, 2.2 + rng() * 1.2), sd = Math.min(d - 0.6, 2 + rng()), shack = new THREE.Group();
    const ply = new THREE.MeshStandardMaterial({ map: plankTex(), roughness: 0.9 });
    put(shack, box(sw, 2.1, sd, ply), 0, 1.05, 0); const rf = new THREE.PlaneGeometry(sw + 0.4, sd + 0.4, 30, 1); const pa = rf.attributes.position; for (let i = 0; i < pa.count; i++) pa.setZ(i, Math.sin(pa.getX(i) * 40) * 0.015); rf.computeVertexNormals();
    const r2 = put(shack, new THREE.Mesh(rf, M.zinc ||= new THREE.MeshStandardMaterial({ color: 0x9aa1a6, roughness: 0.55, metalness: 0.6, side: THREE.DoubleSide })), 0, 2.2, 0); r2.rotation.x = -Math.PI / 2 + 0.08;
    for (let k = 0; k < 3; k++) put(shack, new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.13, 8, 16), M.tire), (rng() - 0.5) * sw * 0.6, 2.33, (rng() - 0.5) * sd * 0.6).rotation.x = Math.PI / 2; // pneus em cima da telha
    put(shack, box(0.7, 1.9, 0.03, M.windowDark), 0.2, 0.95, -sd / 2 - 0.02);
    shack.position.set(b.minX + 0.3 + sw / 2 + rng() * (w - sw - 0.6), top, b.minZ + 0.3 + sd / 2 + rng() * (d - sd - 0.6)); shack.traverse((o) => { if (o.isMesh) o.castShadow = o.receiveShadow = true; }); group.add(shack);
  }
  if (rng() < 0.35) { // pichação numa face
    const f = faces[(rng() * 4) | 0], len = f.b - f.a, gw = Math.min(len - 0.4, 2.6);
    const p = new THREE.Mesh(new THREE.PlaneGeometry(gw, gw * 0.75), new THREE.MeshStandardMaterial({ map: graffitiTex(1 + (b.seed % 8) * 13), transparent: true, roughness: 0.8, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
    const c = (f.a + f.b) / 2; if (f.ax === 'z') { p.position.set(c, 1.2 + gw * 0.2, f.at + f.n * 0.03); if (f.n < 0) p.rotation.y = Math.PI; } else { p.position.set(f.at + f.n * 0.03, 1.2 + gw * 0.2, c); p.rotation.y = f.n * Math.PI / 2; }
    group.add(p);
  }
}

let mergeGeos;
export function buildRioExtras(group, def, h) {
  mats(); mergeGeos = h.mergeGeometries; const rng = rnd(1234);
  // ----- chão: asfalto da avenida, faixas, meio-fio, calçadão de ondas, morro de concreto, mar e espuma -----
  const plane = (w, d, x, z, m, y = 0.015) => { const p = new THREE.Mesh(new THREE.PlaneGeometry(w, d), m); p.rotation.x = -Math.PI / 2; p.position.set(x, y, z); p.receiveShadow = true; group.add(p); return p; };
  plane(220, 11, 0, -9.5, new THREE.MeshStandardMaterial({ map: asphaltTex(), roughness: 0.92 }));
  const yellow = new THREE.MeshStandardMaterial({ color: 0xf0c020, roughness: 0.8 }), whiteM = new THREE.MeshStandardMaterial({ color: 0xeeeeee, roughness: 0.8 });
  plane(90, 0.12, 0, -9.85, yellow, 0.02); plane(90, 0.12, 0, -10.15, yellow, 0.02);
  for (let x = -44; x < 44; x += 6) { plane(3, 0.14, x, -7, whiteM, 0.02); plane(3, 0.14, x, -12.6, whiteM, 0.02); }
  for (let i = 0; i < 8; i++) plane(0.5, 3, -30 + i * 0.9, -9.5 + 0, whiteM, 0.021).position.x = -24 + i * 0.9; // faixa de pedestre
  const curb = (z) => { const c = box(220, 0.16, 0.3, M.concrete); c.position.set(0, 0.08, z); c.receiveShadow = true; group.add(c); };
  curb(-15); curb(-4.1);
  const wv = waveTex(); plane(220, 4, 0, -17, new THREE.MeshStandardMaterial({ map: wv.map, normalMap: wv.normalMap, roughness: 0.75 }));
  plane(220, 6.6, 0, -0.8 + 0, new THREE.MeshStandardMaterial({ color: 0x9b968d, roughness: 0.95 }), 0.012).scale.set(1, 1, 1);
  plane(220, 40, 0, 12, new THREE.MeshStandardMaterial({ color: 0x8f8a80, roughness: 0.95 }), 0.01).position.z = 15;
  const court = plane(15, 10, 25, 17.5, new THREE.MeshStandardMaterial({ map: courtTex(), roughness: 0.85 }), 0.02);
  // mar com ondas em movimento + espuma na beira
  const wn = waterNormal();
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(900, 400), new THREE.MeshPhysicalMaterial({ color: 0x1c6f8c, roughness: 0.12, metalness: 0.05, normalMap: wn, normalScale: new THREE.Vector2(0.6, 0.6), clearcoat: 0.6, transparent: true, opacity: 0.94 }));
  sea.rotation.x = -Math.PI / 2; sea.position.set(0, -0.12, -229.5); group.add(sea);
  var slope = new THREE.Mesh(new THREE.PlaneGeometry(520, 6), new THREE.MeshStandardMaterial({ color: 0x9c8a66, roughness: 0.6 })); slope.rotation.x = -Math.PI / 2 - 0.04; slope.position.set(0, -0.12, -32.5); group.add(slope);
  const shore = plane(220, 3, 0, -30.2, new THREE.MeshStandardMaterial({ color: 0x5aa7b8, roughness: 0.2, transparent: true, opacity: 0.6 }), 0.0);
  const foam = plane(220, 0.8, 0, -29.2, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, transparent: true, opacity: 0.8 }), 0.02);
  const wet = plane(220, 2.5, 0, -27.8, new THREE.MeshStandardMaterial({ color: 0x9c8a66, roughness: 0.3, transparent: true, opacity: 0.55 }), 0.012);
  group.userData.update = (dt, t) => { wn.offset.x += dt * 0.006; wn.offset.y += dt * 0.012; const k = Math.sin(t * 0.6); foam.position.z = -29.2 + k * 0.9; foam.material.opacity = 0.55 + 0.3 * Math.sin(t * 0.6 + 1); shore.position.z = -30.2 + k * 0.6; };

  // ----- casas (detalhes) -----
  const paint = paintTex(), brick = brickTex(), houseMats = {};
  for (const b of def.solids) if (b.tag === 'house') decorateHouse(group, b, rng);

  // ----- peças decorativas -----
  for (const dd of def.deco) {
    let o = null;
    if (dd.type === 'car') { o = buildCar(dd.kind, dd.flipped); o.position.set(dd.x, 0, dd.z); o.rotation.y = dd.yaw; }
    else if (dd.type === 'bus') { o = buildBus(); o.position.set(dd.x, 0, dd.z); o.rotation.y = 0.03; }
    else if (dd.type === 'tires') { o = buildTires(dd.n, dd.burning); o.position.set(dd.x, 0, dd.z); }
    else if (dd.type === 'jersey') { const along = dd.x1 - dd.x0 > dd.z1 - dd.z0; o = buildJersey(Math.max(dd.x1 - dd.x0, dd.z1 - dd.z0)); o.position.set((dd.x0 + dd.x1) / 2, 0, (dd.z0 + dd.z1) / 2); if (along) o.rotation.y = Math.PI / 2; }
    else if (dd.type === 'sandbags') { o = buildSandbags(dd.x1 - dd.x0, dd.z1 - dd.z0, dd.h); o.position.set((dd.x0 + dd.x1) / 2, 0, (dd.z0 + dd.z1) / 2); }
    else if (dd.type === 'kiosk') { o = buildKiosk(dd.color, dd.big); o.position.set(dd.x, 0, dd.z); }
    else if (dd.type === 'streetlight') { o = buildStreetLight(); o.position.set(dd.x, 0, dd.z); }
    else if (dd.type === 'lifeguard') { o = buildLifeguard(); o.position.set(dd.x, 0, dd.z); }
    else if (dd.type === 'boat') { o = buildBoat(); o.position.set(dd.x, 0, dd.z); }
    else if (dd.type === 'umbrella') { o = buildUmbrella(dd.color); o.position.set(dd.x, 0, dd.z); }
    else if (dd.type === 'dumpster') { o = buildDumpster(dd.color); o.position.set(dd.x, 0, dd.z); if (dd.rot) o.rotation.y = Math.PI / 2; }
    else if (dd.type === 'pole') { o = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 8, 8), M.wood); o.position.set(dd.x, 4, dd.z); o.castShadow = true;
      const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.6, 10), M.metal); tr.position.set(0.25, 2.8, 0); o.add(tr); } // transformador
    else if (dd.type === 'volley') { o = new THREE.Group(); put(o, box(0.06, 0.9, 4, new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.6, wireframe: true })), 0, 1.9, 0); o.position.set(dd.x, 0, dd.z); }
    else if (dd.type === 'wires') o = buildWires(dd.poles, rng);
    if (o) group.add(o);
  }
  // traves da quadra (metal) e alambrado alto atrás dos gols
  for (const gx of [18.8, 31.2]) { const g = new THREE.Group(); for (const z of [-1.5, 1.5]) put(g, new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2, 8), M.white), 0, 1, z); const bar = put(g, new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 3.05, 8), M.white), 0, 2, 0); bar.rotation.x = Math.PI / 2;
    put(g, box(0.9, 2, 3, new THREE.MeshStandardMaterial({ color: 0xffffff, wireframe: true, transparent: true, opacity: 0.35 })), gx < 25 ? -0.45 : 0.45, 1, 0); g.position.set(gx, 0, 17.5); group.add(g); }
  for (const b of def.solids) if (b.tag === 'fence') { const net = box(b.maxX - b.minX, 3.2, b.maxZ - b.minZ, new THREE.MeshStandardMaterial({ color: 0x9aa0a4, wireframe: true, transparent: true, opacity: 0.5 })); net.position.set((b.minX + b.maxX) / 2, 1.6, (b.minZ + b.maxZ) / 2); group.add(net); }
  // bandeirinhas de festa sobre o beco e a quadra
  for (const [x0, z0, x1, z1] of [[17.5, 13.5, 32.5, 22], [-7, 6, 7, 6]]) {
    const n = 14; for (let i = 0; i <= n; i++) { const t = i / n, f = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.38), new THREE.MeshStandardMaterial({ color: [0xe84a3c, 0xf2c230, 0x2f8fd8, 0x3db36b][i % 4], side: THREE.DoubleSide })); f.position.set(x0 + (x1 - x0) * t, 5.2 - Math.sin(t * Math.PI) * 0.8, z0 + (z1 - z0) * t); f.rotation.y = Math.atan2(x1 - x0, z1 - z0) + Math.PI / 2; group.add(f); }
  }
  addFavelaClutter(group, def, rng);
  addLandmarks(group);
  optimizeStatic(group, new Set([sea, shore, foam, wet, slope]));
  // luzes quentes nos becos (lâmpada pendurada)
  const bulbMat = new THREE.MeshStandardMaterial({ color: 0xffe2a8, emissive: 0xffc870, emissiveIntensity: 3 });
  for (const [x, z] of [[-22.75, 10], [7.25, 17]]) { const l = new THREE.PointLight(0xffc27a, 4, 9, 1.6); l.position.set(x, 3.4, z); group.add(l); const bb = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), bulbMat); bb.position.set(x, 3.45, z); group.add(bb); }
}

function plankTex() {
  return TEX.plank ||= canvasTex(256, (x, n) => { const r = rnd(61); for (let i = 0; i < 8; i++) { const v = r(); x.fillStyle = `rgb(${150 + v * 50 | 0},${110 + v * 40 | 0},${70 + v * 30 | 0})`; x.fillRect(i * 32, 0, 31, n); for (let k = 0; k < 20; k++) { x.fillStyle = `rgba(60,40,20,${r() * 0.25})`; x.fillRect(i * 32 + r() * 30, 0, 1, n); } x.fillStyle = '#3a2a1a'; x.fillRect(i * 32 + 31, 0, 1, n); }
    for (let i = 0; i < 12; i++) { x.fillStyle = '#2a2a2a'; x.beginPath(); x.arc(r() * n, r() * n, 1.6, 0, 7); x.fill(); } });
}
// bandeira com ondulação (geometria) pendurada na parede
function flagGeo(w, h) { const g = new THREE.PlaneGeometry(w, h, 16, 4); const pa = g.attributes.position; for (let i = 0; i < pa.count; i++) { const x = pa.getX(i); pa.setZ(i, Math.sin(x * 5) * 0.05 + 0.04); } g.computeVertexNormals(); return g; }
function bulletMarks(group, f, c, y, rng) {
  const s = 0.9 + rng() * 0.8, p = new THREE.Mesh(new THREE.PlaneGeometry(s, s), new THREE.MeshStandardMaterial({ map: bulletTex(1 + ((rng() * 6) | 0)), transparent: true, depthWrite: false, roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -3 }));
  if (f.ax === 'z') { p.position.set(c, y + s / 2, f.at + f.n * 0.025); if (f.n < 0) p.rotation.y = Math.PI; } else { p.position.set(f.at + f.n * 0.025, y + s / 2, c); p.rotation.y = f.n * Math.PI / 2; }
  group.add(p);
}

// sujeira, lixo, entulho, bolas, gols improvisados, varais com camisas, bandeirão no beco
function addFavelaClutter(group, def, rng) {
  const ground = (w, d, x, z, tex, rot = 0) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshStandardMaterial({ map: tex, transparent: true, depthWrite: false, roughness: 1, polygonOffset: true, polygonOffsetFactor: -2 })); m.rotation.set(-Math.PI / 2, 0, rot); m.position.set(x, 0.03, z); m.receiveShadow = true; group.add(m); };
  // pontos livres de becos e ruas (onde dá para deixar coisas sem bloquear passagem)
  const spots = [];
  for (let z = -2; z <= 19; z += 1.6) for (const x of [-22.75, -6.75, 7.25, 34]) spots.push([x, z]);
  for (let x = -42; x <= 32; x += 1.8) spots.push([x, 5.5 + (rng() - 0.5) * 2]);
  for (let x = -40; x <= 16; x += 1.8) spots.push([x, 21.25 + (rng() - 0.5) * 1.4]);
  for (const [x, z] of spots) if (rng() < 0.55) ground(1.5 + rng() * 2, 1.5 + rng() * 2, x + (rng() - 0.5) * 0.6, z, dirtTex(1 + (((x * 13 + z * 7) | 0) & 7)), rng() * 6);
  for (let i = 0; i < 40; i++) ground(2.5 + rng() * 3, 2 + rng() * 2, -40 + rng() * 80, -14.5 + rng() * 10, dirtTex(1 + (i & 7)), rng() * 6); // avenida suja
  // sacos de lixo pretos e entulho junto às paredes (sem colisão: pequenos)
  const bagMat = new THREE.MeshStandardMaterial({ color: 0x1d1f22, roughness: 0.55, metalness: 0.05 }), brickMat = new THREE.MeshStandardMaterial({ color: 0xb4572f, roughness: 0.9 });
  const bagGeos = [], debris = [];
  for (const [x, z] of spots) {
    if (rng() < 0.3) for (let k = 0; k < 2 + ((rng() * 3) | 0); k++) { const g = new THREE.SphereGeometry(0.15 + rng() * 0.08, 9, 7); g.scale(1 + rng() * 0.3, 0.65 + rng() * 0.2, 0.9 + rng() * 0.3); g.translate(x + (rng() - 0.5) * 0.9, 0.18, z + (rng() - 0.5) * 0.9); bagGeos.push(g); }
    if (rng() < 0.2) for (let k = 0; k < 10; k++) { const g = new THREE.BoxGeometry(0.19, 0.09, 0.09); g.rotateY(rng() * 3); g.rotateX((rng() - 0.5) * 0.6); g.translate(x + (rng() - 0.5) * 0.8, 0.05 + rng() * 0.15, z + (rng() - 0.5) * 0.8); debris.push(g); }
  }
  for (let i = 0; i < 70; i++) { const g = new THREE.CylinderGeometry(0.033, 0.033, 0.12, 8); g.rotateZ(Math.PI / 2); g.rotateY(rng() * 6); g.translate(-42 + rng() * 84, 0.035, -26 + rng() * 47); debris.push(g); } // latinhas
  if (bagGeos.length) { const m = new THREE.Mesh(mergeGeos(bagGeos), bagMat); m.castShadow = true; group.add(m); }
  if (debris.length) { const m = new THREE.Mesh(mergeGeos(debris), brickMat); m.castShadow = true; group.add(m); }
  // bolas de futebol: na quadra, nos becos e na praia
  const ballM = new THREE.MeshStandardMaterial({ map: ballTex(), roughness: 0.5 });
  for (const [x, z] of [[25.4, 18.2], [21, 15], [30.6, 17.2], [-22.5, 14.5], [7, 2], [-6.2, 9], [-12, -24.5], [3, -21.2], [13, 21.5]]) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.11, 18, 12), ballM); b.position.set(x, 0.11, z); b.rotation.set(rng() * 6, rng() * 6, 0); b.castShadow = true; group.add(b); }
  // gol improvisado de chinelos e tijolos no beco + traves de bambu na praia
  for (const [x, z] of [[-22.2, 3.2], [-23.3, 3.2], [-22.2, 9.5], [-23.3, 9.5]]) { const s = box(0.11, 0.03, 0.26, new THREE.MeshStandardMaterial({ color: [0x2f6fb0, 0xe8e2d0][(x * 10 | 0) % 2 ? 0 : 1] })); s.position.set(x, 0.015, z); group.add(s); }
  for (const x of [-16, -8]) { const g = new THREE.Group(); for (const dz of [-1.2, 1.2]) put(g, new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.6, 8), new THREE.MeshStandardMaterial({ color: 0xc8b070 })), 0, 0.8, dz); const bar = put(g, new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 2.4, 8), new THREE.MeshStandardMaterial({ color: 0xc8b070 })), 0, 1.6, 0); bar.rotation.x = Math.PI / 2; g.position.set(x, 0, -21.5); group.add(g); }
  // varal atravessando o beco com camisas de futebol (amarela 10, verde-e-branca, listradas)
  for (const [x0, z0, x1, z1] of [[-24, 12, -21.5, 12.6], [6, 9.5, 8.5, 10.2], [-8, 16, -5.5, 16.5], [33, 1, 35, 1.4]]) {
    const n = 4; const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(x0, 3.3, z0), new THREE.Vector3((x0 + x1) / 2, 3.1, (z0 + z1) / 2), new THREE.Vector3(x1, 3.3, z1)]), new THREE.LineBasicMaterial({ color: 0x222222 })); group.add(line);
    for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, cols = ['#f7d116', '#0f7a3a', '#c8102e', '#ffffff', '#1d3b8f'];
      const j = new THREE.Mesh(jerseyGeo(), new THREE.MeshStandardMaterial({ map: jerseyTex(cols[(rng() * cols.length) | 0], [10, 9, 7, 11, 5][(rng() * 5) | 0]), side: THREE.DoubleSide, roughness: 0.9 }));
      j.position.set(x0 + (x1 - x0) * t, 2.85, z0 + (z1 - z0) * t); j.rotation.y = Math.atan2(x1 - x0, z1 - z0) + Math.PI / 2; group.add(j); }
  }
  // bandeirão do Brasil atravessando a Rua do Morro e faixas de torcida na quadra
  const big = new THREE.Mesh(flagGeo(3.2, 2.1), new THREE.MeshStandardMaterial({ map: brazilFlagTex(), side: THREE.DoubleSide, roughness: 0.9 })); big.position.set(-14, 5.6, 5.5); big.rotation.y = Math.PI / 2; group.add(big);
  for (const [i, x, z, ry] of [[0, 17.06, 8.6, Math.PI / 2], [1, 17.06, 11.2, Math.PI / 2], [2, 34.94, 10, -Math.PI / 2], [3, 34.94, 12.6, -Math.PI / 2]]) { const fl = new THREE.Mesh(flagGeo(2.2, 1.2), new THREE.MeshStandardMaterial({ map: clubFlagTex(i), side: THREE.DoubleSide, roughness: 0.9 })); fl.position.set(x, 2.5, z); fl.rotation.y = ry; group.add(fl); }
  // mural de futebol pintado no muro do fundo da quadra
  const mural = new THREE.Mesh(new THREE.PlaneGeometry(9, 2.6), new THREE.MeshStandardMaterial({ map: muralTex(), roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -2 })); mural.position.set(25, 2.1, 26.58); mural.rotation.y = Math.PI; group.add(mural);
  // cadeiras de plástico e caixotes de cerveja na esquina (bar)
  const chairM = new THREE.MeshStandardMaterial({ color: 0xf0f0f0, roughness: 0.6 }), crateM = new THREE.MeshStandardMaterial({ color: 0xd4a017, roughness: 0.6 });
  for (const [x, z, r] of [[16.5, 5.2, 0.4], [17.6, 6.3, 2.2], [-3.5, 5.0, 1], [33.6, -0.3, 2]]) { const c = new THREE.Group(); put(c, box(0.42, 0.04, 0.42, chairM), 0, 0.45, 0); put(c, box(0.42, 0.45, 0.04, chairM), 0, 0.7, -0.2); for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) put(c, box(0.03, 0.45, 0.03, chairM), a * 0.18, 0.22, b * 0.18); c.position.set(x, 0, z); c.rotation.y = r; group.add(c); }
  for (const [x, z] of [[18.6, 5.0], [18.6, 5.4]]) { const cr = put(group, box(0.45, 0.3, 0.32, crateM), x, 0.15, z); cr.castShadow = true; }
}
function jerseyGeo() { const s = new THREE.Shape(); s.moveTo(-0.22, -0.32); s.lineTo(0.22, -0.32); s.lineTo(0.22, 0.12); s.lineTo(0.36, 0.04); s.lineTo(0.42, 0.18); s.lineTo(0.2, 0.3); s.lineTo(0.08, 0.28); s.lineTo(0, 0.22); s.lineTo(-0.08, 0.28); s.lineTo(-0.2, 0.3); s.lineTo(-0.42, 0.18); s.lineTo(-0.36, 0.04); s.lineTo(-0.22, 0.12); s.closePath(); const g = new THREE.ShapeGeometry(s); const uv = g.attributes.uv, pa = g.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, pa.getX(i) / 0.84 + 0.5, pa.getY(i) / 0.62 + 0.5); return g; }
function muralTex() {
  if (TEX.mural) return TEX.mural;
  const c = document.createElement('canvas'); c.width = 1024; c.height = 296; const x = c.getContext('2d'), n = 296, W = 1024;
  const g = x.createLinearGradient(0, 0, W, 0); g.addColorStop(0, '#1f9a3c'); g.addColorStop(0.5, '#f7d116'); g.addColorStop(1, '#1d3b8f'); x.fillStyle = g; x.fillRect(0, 0, W, n);
  x.fillStyle = '#fff'; x.beginPath(); x.arc(150, n / 2, 95, 0, 7); x.fill(); x.fillStyle = '#111'; for (let k = 0; k < 6; k++) { x.beginPath(); for (let j = 0; j < 5; j++) { const a = j / 5 * 6.28 + k; const px = 150 + (k ? Math.cos(k * 1.05) * 58 : 0), py = n / 2 + (k ? Math.sin(k * 1.05) * 58 : 0); x.lineTo(px + Math.cos(a) * 20, py + Math.sin(a) * 20); } x.fill(); }
  x.textAlign = 'center'; x.lineWidth = 12; x.strokeStyle = '#111'; x.font = '900 104px Impact, Arial Black'; x.fillStyle = '#fff'; x.strokeText('FUTEBOL É VIDA', 625, 185); x.fillText('FUTEBOL É VIDA', 625, 185);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return (TEX.mural = t);
}
function muralTexOld() {
  return TEX.muralOld ||= canvasTex(512, (x, n) => { const g = x.createLinearGradient(0, 0, n, 0); g.addColorStop(0, '#1f9a3c'); g.addColorStop(0.5, '#f7d116'); g.addColorStop(1, '#1d3b8f'); x.fillStyle = g; x.fillRect(0, 0, n, n);
    x.fillStyle = '#fff'; x.beginPath(); x.arc(n * 0.2, n * 0.5, n * 0.14, 0, 7); x.fill(); x.fillStyle = '#111'; for (let k = 0; k < 5; k++) { x.beginPath(); x.arc(n * 0.2 + Math.cos(k * 1.25) * 30, n * 0.5 + Math.sin(k * 1.25) * 30, 14, 0, 7); x.fill(); }
    x.font = '900 120px Impact, Arial Black'; x.textAlign = 'center'; x.lineWidth = 10; x.strokeStyle = '#111'; x.fillStyle = '#fff'; x.strokeText('FUTEBOL', n * 0.62, n * 0.45); x.fillText('FUTEBOL', n * 0.62, n * 0.45);
    x.font = '900 80px Impact, Arial Black'; x.fillStyle = '#f7d116'; x.strokeText('É VIDA', n * 0.62, n * 0.75); x.fillText('É VIDA', n * 0.62, n * 0.75); });
}

// junta malhas estáticas: deduplica materiais equivalentes e funde a geometria por material (centenas → dezenas de draw calls)
function optimizeStatic(group, keep) {
  const canon = new Map(), key = (m) => [m.type, m.color?.getHex(), m.map?.uuid, m.normalMap?.uuid, m.roughnessMap?.uuid, m.transparent, m.opacity, m.side, m.wireframe, m.emissive?.getHex(), m.emissiveIntensity, m.roughness, m.metalness, m.depthWrite, m.polygonOffset, m.vertexColors, m.fog, m.clearcoat].join('|');
  group.traverse((o) => { if (!o.isMesh || Array.isArray(o.material)) return; const k = key(o.material); if (!canon.has(k)) canon.set(k, o.material); o.material = canon.get(k); });
  const stat = new THREE.Group(); stat.name = 'rio-static';
  for (const c of [...group.children]) if (!keep.has(c) && c.name !== 'keep' && !c.isLight && !c.isLine && !c.isLineSegments) stat.add(c);
  flattenMerge(stat); group.add(stat);
  stat.traverse((o) => { if (o.isMesh) { o.receiveShadow = true; const t = o.material.transparent; if (t) o.castShadow = false; } });
}

// fios emaranhados entre os postes (catenária com folga e "gatos" para as casas)
function buildWires(poles, rng) {
  const g = new THREE.Group(), mat = new THREE.LineBasicMaterial({ color: 0x111111 }), seg = [];
  const link = (a, b, sag) => { let p0 = null; for (let i = 0; i <= 16; i++) { const t = i / 16, p = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - Math.sin(t * Math.PI) * sag, a[2] + (b[2] - a[2]) * t]; if (p0) seg.push(...p0, ...p); p0 = p; } };
  const sorted = [...poles].sort((p, q) => p[1] - q[1] || p[0] - q[0]);
  for (let i = 0; i < sorted.length; i++) for (let j = i + 1; j < sorted.length; j++) {
    const [ax, az] = sorted[i], [bx, bz] = sorted[j]; const d = Math.hypot(ax - bx, az - bz); if (d > 18) continue;
    for (let k = 0; k < 4; k++) link([ax, 7.2 - k * 0.25, az], [bx, 7.1 - k * 0.3 + rng() * 0.2, bz], 0.4 + rng() * 0.9);
  }
  for (const [x, z] of poles) for (let k = 0; k < 4; k++) { const tx = x + (rng() - 0.5) * 12, tz = z + (rng() < 0.5 ? -1 : 1) * (2 + rng() * 3); link([x, 6.6, z], [tx, 3.4 + rng() * 2.5, tz], 0.3 + rng() * 0.5); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(seg, 3)); g.add(new THREE.LineSegments(geo, mat));
  return g;
}

// Pão de Açúcar com bondinho e o Corcovado com o Cristo Redentor, morros verdes ao redor
function addLandmarks(group) {
  // longe: sem neblina do jogo, com bruma azulada própria (perspectiva atmosférica)
  const rock = new THREE.MeshStandardMaterial({ color: 0x9a9ea2, roughness: 1, fog: false }), green = new THREE.MeshStandardMaterial({ color: 0x4f7a52, roughness: 1, fog: false });
  // Pão de Açúcar: perfil de "pão" (lathe) inclinado, com mata na base; Morro da Urca mais baixo ao lado
  const loaf = (x, z, r, h, lean) => {
    const pts = []; for (let i = 0; i <= 16; i++) { const t = i / 16; pts.push(new THREE.Vector2(r * Math.pow(Math.sin((1 - t) * Math.PI / 2), 0.55) + 0.01, t * h)); }
    const m = new THREE.Mesh(new THREE.LatheGeometry(pts, 28), rock); m.position.set(x, -2, z); m.scale.set(1, 1, 0.8); m.rotation.z = lean; group.add(m);
    const skirt = new THREE.Mesh(new THREE.LatheGeometry(pts.map((p) => new THREE.Vector2(p.x * 1.12, p.y * 0.32)), 28), green); skirt.position.set(x, -2, z); skirt.scale.set(1, 1, 0.85); group.add(skirt);
  };
  loaf(230, -260, 42, 150, -0.12); loaf(165, -215, 46, 70, 0.05);
  // cabo do bondinho e o carrinho
  group.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(165, 68, -215), new THREE.Vector3(198, 92, -238), new THREE.Vector3(228, 146, -258)]), new THREE.LineBasicMaterial({ color: 0x222222, fog: false })));
  const cab = new THREE.Mesh(new THREE.BoxGeometry(4, 3, 3.2), new THREE.MeshStandardMaterial({ color: 0xd9d9d9, fog: false })); cab.position.set(198, 89.5, -238); group.add(cab);
  // Corcovado (noroeste) com o Cristo
  const corc = new THREE.Mesh(new THREE.ConeGeometry(90, 170, 9), green); corc.position.set(-110, 80, 260); corc.scale.set(1, 1, 0.7); group.add(corc);
  const peak = new THREE.Mesh(new THREE.ConeGeometry(16, 34, 7), rock); peak.position.set(-110, 168, 260); group.add(peak);
  const stone = new THREE.MeshStandardMaterial({ color: 0xeeeae0, roughness: 0.8, fog: false }), C = new THREE.Group();
  put(C, new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.8, 4, 10), stone), 0, 2, 0);       // pedestal
  put(C, new THREE.Mesh(new THREE.CylinderGeometry(1.1, 2.3, 16, 10), stone), 0, 12, 0);     // túnica
  put(C, new THREE.Mesh(new THREE.BoxGeometry(18, 1.5, 1.6), stone), 0, 18.5, 0);             // braços abertos
  put(C, new THREE.Mesh(new THREE.SphereGeometry(1.3, 12, 10), stone), 0, 21, 0);             // cabeça
  C.position.set(-110, 184, 260); C.scale.setScalar(1.4); C.rotation.y = 0.6; group.add(C);
  // morros verdes com casinhas ao longe (outras favelas) e prédios da orla
  const r = rnd(99);
  const hill = (x, z) => { const zz = z - 36, edge = Math.max(0, Math.abs(x) - 52); const base = Math.max(0, zz) * 0.3 + edge * 0.2 * (z > -20 ? 1 : 0); return base + Math.sin(x * 0.05) * 4 * Math.min(1, base / 10) + Math.sin(x * 0.013 + z * 0.02) * 6 * Math.min(1, base / 20); };
  const tg = new THREE.PlaneGeometry(520, 300, 90, 50); tg.rotateX(-Math.PI / 2); tg.translate(0, 0, 120);
  { const pa = tg.attributes.position; for (let i = 0; i < pa.count; i++) { const x = pa.getX(i), z = pa.getZ(i); const inside = Math.abs(x) < 46 && z < 30; pa.setY(i, inside ? -1 : hill(x, z) - 0.6); } tg.computeVertexNormals(); }
  const terr = new THREE.Mesh(tg, new THREE.MeshStandardMaterial({ color: 0x5c7d4a, roughness: 1 })); terr.receiveShadow = true; group.add(terr);
  const geos = [], cols = []; const tmp = new THREE.Color();
  for (let i = 0; i < 420; i++) { const x = (r() - 0.5) * 300, z = 34 + r() * 110; if (Math.abs(x) < 47 && z < 31) continue; const w = 2.5 + r() * 3, h = 3 + r() * 4; const g = new THREE.BoxGeometry(w, h + 2, w * (0.8 + r() * 0.5)); g.translate(x, h / 2 + hill(x, z) - 1.5, z);
    tmp.setHex([0xe8a0b4, 0xf1d26a, 0x7fb6d8, 0xc87a50, 0xe9e4d6, 0x9fd18b, 0xb06a44][(r() * 7) | 0]); const n = g.attributes.position.count, c = new Float32Array(n * 3); for (let k = 0; k < n; k++) { c[k * 3] = tmp.r; c[k * 3 + 1] = tmp.g; c[k * 3 + 2] = tmp.b; } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); geos.push(g); }
  for (let i = 0; i < 40; i++) { const x = -160 + i * 8 + r() * 3, h = 25 + r() * 35, g = new THREE.BoxGeometry(6 + r() * 4, h, 8); g.translate(x < -60 ? x : x + 220, h / 2, -40 - r() * 15); const n = g.attributes.position.count, c = new Float32Array(n * 3).fill(0.85); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); geos.push(g); } // prédios da orla nas pontas
  const city = new THREE.Mesh(mergeGeos(geos), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 })); city.receiveShadow = true; city.name = 'keep'; group.add(city);
}
