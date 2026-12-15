// Texturas procedurais de tecido e equipamento (geradas uma vez, em canvas):
// trama de sarja para uniformes, nylon com MOLLE para coletes, couro/borracha para botas, poros para pele.
// Cada textura de "altura" vira normal map (relevo de verdade na luz) — nada de arquivos externos.
import * as THREE from 'three';

const cache = {};

function canvas(size) { const c = document.createElement('canvas'); c.width = c.height = size; return [c, c.getContext('2d')]; }

// altura (canvas em tons de cinza) -> normal map (Sobel)
function toNormal(src, strength = 2) {
  const w = src.width, h = src.height, s = src.getContext('2d').getImageData(0, 0, w, h).data;
  const [c, x] = canvas(w), out = x.createImageData(w, h), H = (i, j) => s[(((j + h) % h) * w + ((i + w) % w)) * 4] / 255;
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const dx = (H(i + 1, j) - H(i - 1, j)) * strength, dy = (H(i, j + 1) - H(i, j - 1)) * strength, l = Math.hypot(dx, dy, 1), k = (j * w + i) * 4;
    out.data[k] = (-dx / l * 0.5 + 0.5) * 255; out.data[k + 1] = (dy / l * 0.5 + 0.5) * 255; out.data[k + 2] = (1 / l * 0.5 + 0.5) * 255; out.data[k + 3] = 255;
  }
  x.putImageData(out, 0, 0);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}

function rng(seed) { let s = seed; return () => (s = (s * 16807) % 2147483647) / 2147483647; }

// sarja (diagonais finas) + costuras + ruído: uniforme de combate
export function twillNormal() {
  if (cache.twill) return cache.twill;
  const [c, x] = canvas(256), r = rng(5);
  x.fillStyle = '#808080'; x.fillRect(0, 0, 256, 256);
  for (let i = -256; i < 512; i += 4) { x.strokeStyle = i % 8 ? '#9a9a9a' : '#6a6a6a'; x.lineWidth = 1.6; x.beginPath(); x.moveTo(i, 0); x.lineTo(i + 256, 256); x.stroke(); }
  for (let i = 0; i < 2600; i++) { const v = 100 + r() * 60; x.fillStyle = `rgb(${v},${v},${v})`; x.fillRect(r() * 256, r() * 256, 1 + r() * 2, 1); }
  // rugas/dobras suaves
  for (let i = 0; i < 10; i++) { const g = x.createLinearGradient(0, r() * 256, 256, r() * 256); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.5, 'rgba(40,40,40,0.25)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, 256, 256); }
  // costuras
  x.strokeStyle = '#5a5a5a'; x.setLineDash([3, 3]); x.lineWidth = 1.2; for (const y of [60, 190]) { x.beginPath(); x.moveTo(0, y); x.lineTo(256, y); x.stroke(); }
  const t = toNormal(c, 2.2); t.repeat.set(3, 3); return (cache.twill = t);
}

// nylon 500D com fitas MOLLE horizontais (coletes, porta-carregadores)
export function molleNormal() {
  if (cache.molle) return cache.molle;
  const [c, x] = canvas(256), r = rng(11);
  x.fillStyle = '#7a7a7a'; x.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 4000; i++) { const v = 105 + r() * 40; x.fillStyle = `rgb(${v},${v},${v})`; x.fillRect(r() * 256, r() * 256, 2, 1); }
  for (let y = 16; y < 256; y += 40) {
    x.fillStyle = '#b4b4b4'; x.fillRect(0, y, 256, 16);                                   // fita levantada
    x.fillStyle = '#4a4a4a'; for (let k = 0; k < 256; k += 32) x.fillRect(k, y, 4, 16);   // pontos de costura da fita
    x.fillStyle = '#5c5c5c'; x.fillRect(0, y + 16, 256, 2);                               // sombra embaixo da fita
  }
  const t = toNormal(c, 3); t.repeat.set(1.5, 1.5); return (cache.molle = t);
}

// couro granulado / borracha (botas)
export function leatherNormal() {
  if (cache.leather) return cache.leather;
  const [c, x] = canvas(128), r = rng(23);
  x.fillStyle = '#808080'; x.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 700; i++) { const v = 90 + r() * 80; x.fillStyle = `rgb(${v},${v},${v})`; x.beginPath(); x.arc(r() * 128, r() * 128, 0.8 + r() * 2, 0, 7); x.fill(); }
  const t = toNormal(c, 1.6); t.repeat.set(2, 2); return (cache.leather = t);
}

// sola com cravos (relevo forte)
export function treadNormal() {
  if (cache.tread) return cache.tread;
  const [c, x] = canvas(64);
  x.fillStyle = '#555'; x.fillRect(0, 0, 64, 64); x.fillStyle = '#bbb';
  for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) x.fillRect(i * 16 + 3 + (j % 2) * 4, j * 16 + 3, 9, 9);
  const t = toNormal(c, 4); t.repeat.set(2, 4); return (cache.tread = t);
}

// pele: poros e variação leve (rugosidade)
export function skinNormal() {
  if (cache.skin) return cache.skin;
  const [c, x] = canvas(128), r = rng(31);
  x.fillStyle = '#808080'; x.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 1600; i++) { const v = 100 + r() * 50; x.fillStyle = `rgb(${v},${v},${v})`; x.fillRect(r() * 128, r() * 128, 1, 1); }
  const t = toNormal(c, 0.8); t.repeat.set(3, 3); return (cache.skin = t);
}

// grão de madeira (cor) para coronhas
export function woodGrain(base = '#5c3820') {
  if (cache.wood) return cache.wood;
  const [c, x] = canvas(256), r = rng(41);
  x.fillStyle = base; x.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 90; i++) {
    const y0 = r() * 256, a = 0.08 + r() * 0.18; x.strokeStyle = r() < 0.5 ? `rgba(30,15,5,${a})` : `rgba(140,90,50,${a})`; x.lineWidth = 0.6 + r() * 2.2;
    x.beginPath(); x.moveTo(0, y0); for (let k = 0; k <= 8; k++) x.lineTo(k * 32, y0 + Math.sin(k * 0.9 + y0) * 4 + (r() - 0.5) * 3); x.stroke();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(2, 2); return (cache.wood = t);
}

// pontilhado de polímero (empunhaduras) e desgaste do acabamento (rugosidade irregular)
export function stippleNormal() {
  if (cache.stipple) return cache.stipple;
  const [c, x] = canvas(128), r = rng(53);
  x.fillStyle = '#808080'; x.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 2200; i++) { const v = r() < 0.5 ? 60 : 200; x.fillStyle = `rgb(${v},${v},${v})`; x.beginPath(); x.arc(r() * 128, r() * 128, 0.7 + r() * 0.9, 0, 7); x.fill(); }
  const t = toNormal(c, 1.4); t.repeat.set(22, 22); return (cache.stipple = t);
}
export function wearRoughness() {
  if (cache.wear) return cache.wear;
  const [c, x] = canvas(256), r = rng(67);
  x.fillStyle = '#c8c8c8'; x.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 260; i++) { const v = 70 + r() * 70; x.strokeStyle = `rgba(${v},${v},${v},${0.3 + r() * 0.5})`; x.lineWidth = 0.5 + r(); const px = r() * 256, py = r() * 256, a = r() * 6, l = 4 + r() * 26; x.beginPath(); x.moveTo(px, py); x.lineTo(px + Math.cos(a) * l, py + Math.sin(a) * l); x.stroke(); }
  for (let i = 0; i < 40; i++) { const g = x.createRadialGradient(0, 0, 0, 0, 0, 14); const px = r() * 256, py = r() * 256; x.save(); x.translate(px, py); g.addColorStop(0, 'rgba(90,90,90,0.5)'); g.addColorStop(1, 'rgba(90,90,90,0)'); x.fillStyle = g; x.fillRect(-14, -14, 28, 28); x.restore(); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(9, 9); return (cache.wear = t);
}

// caixa com cantos arredondados (extrusão com chanfro) — coletes, bolsas, botas
export function roundBox(w, h, d, r = 0.012, seg = 1) {
  const key = `rb${w}|${h}|${d}|${r}`; if (cache[key]) return cache[key];
  r = Math.min(r, w / 2 - 1e-4, h / 2 - 1e-4, d / 2 - 1e-4);
  const s = new THREE.Shape(), x = w / 2 - r, y = h / 2 - r;
  s.moveTo(-x, -h / 2); s.lineTo(x, -h / 2); s.quadraticCurveTo(w / 2, -h / 2, w / 2, -y); s.lineTo(w / 2, y); s.quadraticCurveTo(w / 2, h / 2, x, h / 2);
  s.lineTo(-x, h / 2); s.quadraticCurveTo(-w / 2, h / 2, -w / 2, y); s.lineTo(-w / 2, -y); s.quadraticCurveTo(-w / 2, -h / 2, -x, -h / 2);
  const g = new THREE.ExtrudeGeometry(s, { depth: Math.max(1e-3, d - 2 * r), bevelEnabled: true, bevelThickness: r, bevelSize: r * 0.9, bevelSegments: seg, curveSegments: 2 });
  g.translate(0, 0, -(d - 2 * r) / 2);
  // UV simples em metros (para as texturas repetirem com escala parecida em todas as peças)
  const p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, (p.getX(i) + p.getZ(i)) * 4, p.getY(i) * 4);
  g.computeVertexNormals();
  return (cache[key] = g);
}
