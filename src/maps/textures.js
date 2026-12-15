// Texturas procedurais PBR (cor + normal + rugosidade) geradas em canvas.
// Originais deste projeto — sem assets externos. Ver docs/ASSET_LICENSES.md.
import * as THREE from 'three';

function mulberry(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

// value noise periódico (tileável)
function makeNoise(size, period, rng) {
  const g = new Float32Array(period * period);
  for (let i = 0; i < g.length; i++) g[i] = rng();
  return (x, y) => {
    const fx = x / size * period, fy = y / size * period;
    const x0 = Math.floor(fx), y0 = Math.floor(fy), tx = fx - x0, ty = fy - y0;
    const sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
    const p = (a, b) => g[((b % period + period) % period) * period + ((a % period + period) % period)];
    const a = p(x0, y0) + (p(x0 + 1, y0) - p(x0, y0)) * sx;
    const b = p(x0, y0 + 1) + (p(x0 + 1, y0 + 1) - p(x0, y0 + 1)) * sx;
    return a + (b - a) * sy;
  };
}
function fbmFactory(size, rng, base = 4, oct = 5) {
  const layers = []; for (let o = 0; o < oct; o++) layers.push(makeNoise(size, base << o, rng));
  return (x, y) => { let v = 0, amp = 0.5, tot = 0; for (const n of layers) { v += n(x, y) * amp; tot += amp; amp *= 0.5; } return v / tot; };
}

const SIZE = 512;

function finish(color, height, rough, strength, repeat) {
  const mk = (data) => {
    const c = document.createElement('canvas'); c.width = c.height = SIZE;
    const ctx = c.getContext('2d'); const img = ctx.createImageData(SIZE, SIZE);
    img.data.set(data); ctx.putImageData(img, 0, 0); return c;
  };
  const nrm = new Uint8ClampedArray(SIZE * SIZE * 4);
  for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
    const h = (xx, yy) => height[((yy + SIZE) % SIZE) * SIZE + ((xx + SIZE) % SIZE)];
    const dx = (h(x + 1, y) - h(x - 1, y)) * strength, dy = (h(x, y + 1) - h(x, y - 1)) * strength;
    const l = Math.hypot(dx, dy, 1), i = (y * SIZE + x) * 4;
    nrm[i] = (-dx / l * 0.5 + 0.5) * 255; nrm[i + 1] = (dy / l * 0.5 + 0.5) * 255; nrm[i + 2] = (1 / l * 0.5 + 0.5) * 255; nrm[i + 3] = 255;
  }
  const rgh = new Uint8ClampedArray(SIZE * SIZE * 4);
  for (let i = 0; i < SIZE * SIZE; i++) { const v = rough[i] * 255; rgh[i * 4] = v; rgh[i * 4 + 1] = v; rgh[i * 4 + 2] = v; rgh[i * 4 + 3] = 255; }
  const tex = (canvas, srgb) => {
    const t = new THREE.CanvasTexture(canvas); t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.repeat.set(repeat, repeat); return t;
  };
  return { map: tex(mk(color), true), normalMap: tex(mk(nrm), false), roughnessMap: tex(mk(rgh), false) };
}

function generate(kind, seed) {
  const rng = mulberry(seed);
  const n = fbmFactory(SIZE, rng, 4, 6), n2 = fbmFactory(SIZE, rng, 16, 4), n3 = fbmFactory(SIZE, rng, 2, 3);
  const color = new Uint8ClampedArray(SIZE * SIZE * 4), height = new Float32Array(SIZE * SIZE), rough = new Float32Array(SIZE * SIZE);
  const put = (i, r, g, b) => { color[i * 4] = r; color[i * 4 + 1] = g; color[i * 4 + 2] = b; color[i * 4 + 3] = 255; };
  let strength = 2.0;
  for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
    const i = y * SIZE + x, a = n(x, y), b = n2(x, y), c = n3(x, y);
    switch (kind) {
      case 'sand': {
        const rip = Math.sin((x * 0.09 + y * 0.03) + a * 9) * 0.5 + 0.5;
        const v = 0.78 + (a - 0.5) * 0.25 + (b - 0.5) * 0.12 + rip * 0.05 - (c > 0.62 ? (c - 0.62) * 0.6 : 0);
        put(i, 214 * v, 184 * v, 140 * v); height[i] = a * 0.6 + rip * 0.25 + b * 0.3; rough[i] = 0.95; strength = 3; break;
      }
      case 'plaster': {
        const blot = c < 0.4 ? (0.4 - c) * 0.8 : 0;
        const crack = Math.abs(b - 0.5) < 0.0035 && a > 0.62 && c > 0.45 ? 0.12 : 0;
        const v = 0.86 + (a - 0.5) * 0.18 + (b - 0.5) * 0.06 - blot - crack;
        put(i, 222 * v, 196 * v, 158 * v); height[i] = a * 0.5 + b * 0.5 - crack * 2; rough[i] = 0.9 - blot * 0.3; strength = 2.5; break;
      }
      case 'sandstone': {
        const bw = 128, bh = 64, row = Math.floor(y / bh), ox = (row % 2) * bw / 2;
        const lx = (x + ox) % bw, ly = y % bh;
        const mortar = lx < 5 || ly < 5;
        const brickId = Math.floor((x + ox) / bw) * 7 + row * 13;
        const tint = ((brickId * 2654435761) >>> 0) % 100 / 100 * 0.12;
        const v = mortar ? 0.62 + b * 0.1 : 0.8 + (a - 0.5) * 0.25 + tint - 0.06;
        put(i, 205 * v, 168 * v, 120 * v); height[i] = mortar ? 0.1 : 0.7 + b * 0.3 - (a < 0.35 ? 0.2 : 0); rough[i] = 0.92; strength = 4; break;
      }
      case 'stone': {
        const s = 128, lx = x % s, ly = y % s, edge = Math.min(lx, ly, s - lx, s - ly);
        const v = (edge < 4 ? 0.55 : 0.82) + (a - 0.5) * 0.22 + (b - 0.5) * 0.08;
        put(i, 196 * v, 178 * v, 150 * v); height[i] = edge < 4 ? 0 : 0.6 + a * 0.4; rough[i] = 0.85; strength = 3.5; break;
      }
      case 'concrete': {
        const speck = b > 0.72 ? 0.12 : 0;
        const v = 0.66 + (a - 0.5) * 0.2 - speck + (c - 0.5) * 0.1;
        put(i, 150 * v + 10, 148 * v + 8, 142 * v); height[i] = a * 0.4 + b * 0.6; rough[i] = 0.88; break;
      }
      case 'wood': {
        const plank = 64, py = y % plank, frame = x < 28 || x > SIZE - 28 || y < 28 || y > SIZE - 28;
        const grain = Math.sin(x * 0.05 + a * 14 + Math.floor(y / plank) * 3) * 0.5 + 0.5;
        const seam = py < 3 && !frame;
        const v = (frame ? 0.62 : 0.78) + grain * 0.12 + (b - 0.5) * 0.1 - (seam ? 0.35 : 0);
        put(i, 150 * v, 108 * v, 66 * v); height[i] = (seam ? 0 : 0.6 + grain * 0.2) + (frame ? 0.2 : 0); rough[i] = 0.78; strength = 3; break;
      }
      case 'metal': {
        const rust = c > 0.55 ? Math.min(1, (c - 0.55) * 5) * (0.6 + b * 0.4) : 0;
        const r = 70 * (1 - rust) + 128 * rust, g = 92 * (1 - rust) + 66 * rust, bl = 88 * (1 - rust) + 40 * rust;
        const v = 0.85 + (a - 0.5) * 0.2;
        put(i, r * v, g * v, bl * v); height[i] = rust * 0.5 + b * 0.2 + (y % 128 < 3 ? -0.5 : 0); rough[i] = 0.45 + rust * 0.5; break;
      }
      default: put(i, 128, 128, 128); height[i] = 0.5; rough[i] = 0.8;
    }
  }
  return { color, height, rough, strength };
}

const cache = {};
// repeat aqui é 1: UVs da geometria já vêm escaladas em metros (ver map_builder)
export function getMaterialTextures(kind) {
  if (cache[kind]) return cache[kind];
  const seeds = { sand: 11, plaster: 23, sandstone: 37, stone: 41, concrete: 53, wood: 67, metal: 79 };
  const g = generate(kind, seeds[kind] ?? 5);
  return (cache[kind] = finish(g.color, g.height, g.rough, g.strength, 1));
}

// metros por repetição da textura
export const TEXTURE_SCALE = { sand: 6, plaster: 4, sandstone: 3, stone: 2.5, concrete: 4, wood: 1.1, metal: 2 };
