// MAPA DE TREINO — estande fechado e pequeno (40 x 26 m). O jogador começa na linha de tiro (oeste);
// os bots-alvo ficam no campo (leste) andando, pulando e agachando, sem atirar. Marcas de distância no chão.
import * as THREE from 'three';
import { AABB } from '../core/world.js';

export function defineTreino() {
  const solids = [];
  const S = (x0, z0, x1, z1, h, mat, kind = 'block', y = 0) => { const b = new AABB(Math.min(x0, x1), y, Math.min(z0, z1), Math.max(x0, x1), y + h, Math.max(z0, z1), mat, kind); solids.push(b); return b; };
  // paredes externas
  S(-21, -14, 21, -13, 6, 'concrete', 'wall'); S(-21, 13, 21, 14, 6, 'concrete', 'wall');
  S(-21, -13, -20, 13, 6, 'concrete', 'wall'); S(20, -13, 21, 13, 6, 'concrete', 'wall');
  // linha de tiro: balcão baixo com aberturas (dá para atirar por cima e passar pelas aberturas)
  S(-14.4, -12, -14, -4, 1.05, 'wood', 'counter'); S(-14.4, -2, -14, 2, 1.05, 'wood', 'counter'); S(-14.4, 4, -14, 12, 1.05, 'wood', 'counter');
  // campo: coberturas baixas e altas para os bots passarem atrás (pratica mirar na cabeça)
  S(-2, -8, 0, -7.4, 1.0, 'concrete', 'low'); S(4, 3, 6, 3.6, 1.0, 'concrete', 'low'); S(10, -3, 12, -2.4, 1.0, 'concrete', 'low');
  S(-4, 7, -3, 8, 2.4, 'metal', 'pillar'); S(8, 9, 9, 10, 2.4, 'metal', 'pillar'); S(14, -10, 15, -9, 2.4, 'metal', 'pillar');
  const crate = (x, z, s = 1.1) => S(x - s / 2, z - s / 2, x + s / 2, z + s / 2, s, 'wood', 'crate');
  crate(2, -2); crate(16, 6); crate(16, 7.1); crate(-6, -10);

  const spawns = {
    atk: [[-18, 0], [-18, -3], [-18, 3], [-17, -6], [-17, 6], [-18.5, -9], [-18.5, 9], [-16.5, 0], [-16.5, -3], [-16.5, 3]],
    def: [[-6, -4], [-4, 4], [0, 0], [2, 8], [4, -6], [7, 1], [10, 9], [12, -8], [14, 2], [17, -4], [18, 10], [6, 11], [-8, 10], [9, -11]],
  };
  const waypoints = [{ name: 'Campo', x: 4, z: 0, w: 1 }, { name: 'Linha', x: -17, z: 0, w: 1 }];
  return { id: 'treino', name: 'Campo de Treino', solids, deco: [], spawns, waypoints, sites: [], routes: { campo: ['Campo'] }, holds: {},
    bounds: { minX: -20, maxX: 20, minZ: -13, maxZ: 13 },
    sun: { dir: [0.35, 0.8, 0.3], color: 0xfff2dc, intensity: 3.0 },
    fog: { color: 0xc9d2da, near: 60, far: 220 }, ground: 'concrete', groundKind: 'concrete', groundRect: [-30, 30, -22, 22],
    sky: { horizon: [0.8, 0.84, 0.88], zenith: [0.35, 0.52, 0.75] }, envGround: 0x8b8b88,
    groundAt: () => 'concrete', buildExtras: buildTreinoExtras, menuCam: { cx: 0, cz: 0, rx: 14, rz: 8, y: 4 } };
}

function canvasTex(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }

function buildTreinoExtras(group) {
  const flat = (w, d, x, z, mat, y = 0.012, rot = 0) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat); m.rotation.set(-Math.PI / 2, 0, rot); m.position.set(x, y, z); m.receiveShadow = true; group.add(m); return m; };
  const yellow = new THREE.MeshStandardMaterial({ color: 0xf2c230, roughness: 0.7 }), white = new THREE.MeshStandardMaterial({ color: 0xf2f2f2, roughness: 0.7 });
  // faixa amarela da linha de tiro e linhas de distância a cada 5 m (com número pintado)
  flat(0.25, 26, -14.6, 0, yellow, 0.014);
  for (let d = 5; d <= 30; d += 5) {
    const x = -14.6 + d; flat(0.1, 26, x, 0, white, 0.013);
    for (const z of [-11.5, 0.6, 11]) {
      const t = canvasTex(256, 128, (c, w, h) => { c.fillStyle = 'rgba(0,0,0,0)'; c.clearRect(0, 0, w, h); c.fillStyle = '#ffffff'; c.font = '900 92px Arial Black, Arial'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(`${d} m`, w / 2, h / 2); });
      flat(2, 1, x + 1.1, z, new THREE.MeshStandardMaterial({ map: t, transparent: true, depthWrite: false, roughness: 0.8 }), 0.015, Math.PI / 2);
    }
  }
  // faixas listradas de segurança nas paredes e painel "CAMPO DE TREINO"
  const stripes = canvasTex(256, 32, (c, w, h) => { for (let i = 0; i < 16; i++) { c.fillStyle = i % 2 ? '#111' : '#f2c230'; c.beginPath(); c.moveTo(i * 16, 0); c.lineTo(i * 16 + 16, 0); c.lineTo(i * 16, h); c.lineTo(i * 16 - 16, h); c.fill(); } });
  stripes.wrapS = THREE.RepeatWrapping; stripes.repeat.set(10, 1);
  const smat = new THREE.MeshStandardMaterial({ map: stripes, roughness: 0.7 });
  for (const [x, z, ry, w] of [[0, -12.98, 0, 40], [0, 12.98, Math.PI, 40], [19.98, 0, -Math.PI / 2, 26], [-19.98, 0, Math.PI / 2, 26]]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, 0.35), smat); m.position.set(x, 0.6, z); m.rotation.y = ry; group.add(m); }
  const sign = canvasTex(1024, 192, (c, w, h) => { c.fillStyle = '#1b2733'; c.fillRect(0, 0, w, h); c.fillStyle = '#f2c230'; c.fillRect(0, h - 18, w, 18); c.fillStyle = '#fff'; c.font = '900 110px Arial Black, Arial'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('CAMPO DE TREINO', w / 2, h / 2 - 6); });
  const sg = new THREE.Mesh(new THREE.PlaneGeometry(14, 2.6), new THREE.MeshStandardMaterial({ map: sign, roughness: 0.6 })); sg.position.set(19.97, 4.2, 0); sg.rotation.y = -Math.PI / 2; group.add(sg);
  // silhuetas de alvo pintadas na parede do fundo
  const tgt = canvasTex(256, 512, (c, w, h) => { c.clearRect(0, 0, w, h); c.fillStyle = '#2a2a2a'; c.beginPath(); c.arc(w / 2, 90, 60, 0, 7); c.fill(); c.beginPath(); c.moveTo(40, h); c.lineTo(50, 190); c.quadraticCurveTo(w / 2, 140, w - 50, 190); c.lineTo(w - 40, h); c.fill();
    c.strokeStyle = '#f2f2f2'; c.lineWidth = 6; for (const r of [30, 70, 110]) { c.beginPath(); c.arc(w / 2, 300, r, 0, 7); c.stroke(); } c.beginPath(); c.arc(w / 2, 90, 26, 0, 7); c.stroke(); });
  const tm = new THREE.MeshStandardMaterial({ map: tgt, transparent: true, roughness: 0.8 });
  for (const z of [-9, -4.5, 4.5, 9]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 2.4), tm); m.position.set(19.96, 1.6, z); m.rotation.y = -Math.PI / 2; group.add(m); }
  // luminárias no teto aberto (vigas) para dar cara de galpão de treino
  const beam = new THREE.MeshStandardMaterial({ color: 0x3a3f44, roughness: 0.5, metalness: 0.6 });
  for (let x = -16; x <= 16; x += 8) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.4, 27), beam); b.position.set(x, 6.2, 0); b.castShadow = true; group.add(b); }
}
