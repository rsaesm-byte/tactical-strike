// MAPA 01 — DESERT COMPOUND (definição de dados, sem render).
// Complexo urbano desértico: mercado coberto central, becos ao norte, pátio ao sul.
// Unidades em metros. Atacantes nascem a oeste, defensores a leste.
import { AABB } from '../core/world.js';

export function defineDesertCompound() {
  const solids = [];     // colisores com visual (tipo => estilo visual)
  const deco = [];       // elementos só visuais
  const S = (x0, z0, x1, z1, h, mat, kind = 'block', y = 0) => {
    const b = new AABB(Math.min(x0, x1), y, Math.min(z0, z1), Math.max(x0, x1), y + h, Math.max(z0, z1), mat, kind);
    solids.push(b); return b;
  };
  const crate = (x, z, s = 1.1, y = 0, rot = 0) => S(x - s / 2, z - s / 2, x + s / 2, z + s / 2, s, 'wood', 'crate', y);
  const barrel = (x, z) => S(x - 0.32, z - 0.32, x + 0.32, z + 0.32, 1.0, 'metal', 'barrel');

  // Perímetro
  S(-46, 28, 46, 29.5, 6.5, 'plaster', 'wall');
  S(-46, -29.5, 46, -28, 6.5, 'plaster', 'wall');
  S(-46, -29.5, -44.5, 29.5, 6.5, 'plaster', 'wall');
  S(44.5, -29.5, 46, 29.5, 6.5, 'plaster', 'wall');

  // Mercado coberto central (paredes com portas)
  const t = 0.5, H = 4.4;
  S(-7, -6, -6.5, -1.6, H, 'stone', 'wall'); S(-7, 1.6, -6.5, 6, H, 'stone', 'wall');           // oeste
  S(6.5, -6, 7, -1.6, H, 'stone', 'wall'); S(6.5, 1.6, 7, 6, H, 'stone', 'wall');               // leste
  S(-7, 5.5, -1.6, 6, H, 'stone', 'wall'); S(1.6, 5.5, 7, 6, H, 'stone', 'wall');               // norte
  S(-7, -6, 1.8, -5.5, H, 'stone', 'wall'); S(5.0, -6, 7, -5.5, H, 'stone', 'wall');            // sul (porta deslocada)
  S(-7.4, -6.4, 7.4, 6.4, 0.35, 'stone', 'roof', H);                                            // teto
  // lintéis sobre as portas
  S(-7, -1.6, -6.5, 1.6, 1.2, 'stone', 'wall', H - 1.2); S(6.5, -1.6, 7, 1.6, 1.2, 'stone', 'wall', H - 1.2);
  S(-1.6, 5.5, 1.6, 6, 1.2, 'stone', 'wall', H - 1.2); S(1.8, -6, 5.0, -5.5, 1.2, 'stone', 'wall', H - 1.2);
  // bancas internas
  S(-4.5, 1.5, -2.0, 3.0, 0.95, 'wood', 'table'); S(2.0, -3.2, 4.5, -1.7, 0.95, 'wood', 'table');
  crate(-4.6, -3.8); crate(4.3, 3.9); crate(4.3, 3.9, 0.8, 1.1);

  // Bloco norte (prédios sólidos com becos)
  S(-31, 14, -19, 24.5, 7.2, 'plaster', 'building');
  S(-13, 15, -2.5, 24.5, 6.2, 'sandstone', 'building');
  S(5.5, 13, 16, 24.5, 8.4, 'plaster', 'building');
  S(21.5, 15, 32, 24.5, 6.0, 'sandstone', 'building');
  S(36, 12, 44.5, 20, 5.0, 'plaster', 'building');
  S(-44.5, 12, -37, 20, 5.0, 'sandstone', 'building');

  // Bloco sul
  S(-29, -24.5, -16.5, -13, 6.4, 'sandstone', 'building');
  S(-4.5, -24.5, 4.5, -17.5, 5.2, 'plaster', 'building');
  S(14, -24.5, 26, -14, 7.0, 'plaster', 'building');
  S(33, -28, 44.5, -21, 4.6, 'sandstone', 'building');
  S(-44.5, -28, -35, -21, 4.6, 'plaster', 'building');

  // Muretas de cobertura (pátio sul)
  S(-21, -8.4, -12.5, -7.8, 1.15, 'stone', 'lowwall');
  S(12.5, -8.4, 21, -7.8, 1.15, 'stone', 'lowwall');
  S(-9, -13.5, -8.4, -9, 1.15, 'stone', 'lowwall');
  S(8.4, -13.5, 9, -9, 1.15, 'stone', 'lowwall');

  // Portões de spawn (muros com passagem)
  S(-33, -12, -32.4, -3.5, 3.2, 'plaster', 'wall'); S(-33, 3.5, -32.4, 12, 3.2, 'plaster', 'wall');
  S(32.4, -12, 33, -3.5, 3.2, 'plaster', 'wall'); S(32.4, 3.5, 33, 12, 3.2, 'plaster', 'wall');

  // Caixas e barris — cobertura tática
  [[-22, 3], [-22, -3.2], [-23.1, -3.2], [-25, 8.5], [22, 3.2], [22, -3], [23.1, 3.2], [25, -8.5],
   [-15, 10.6], [15, 10.6], [-10.5, -18], [10.5, -19], [-34.5, 22], [34.5, -15], [0, 10.2], [-38, -16],
   [38, 16], [-12, 25.8], [12, 26], [28, -26]].forEach(([x, z]) => crate(x, z));
  crate(-22, -3.2, 0.9, 1.1); crate(22, 3.2, 0.9, 1.1); crate(0, 10.2, 0.8, 1.1);
  crate(28.6, 10.6); crate(29.7, 10.6); crate(29.2, 10.6, 0.9, 1.1); crate(31.5, -13.2); crate(27.2, -19.6, 1.2);
  [[-16.5, 10.4], [16.5, 10.3], [-27.5, -10.5], [27, 10.8], [1.2, 10.9], [-6.2, 26.5], [30, 26], [-30, -26.5], [40, -18]].forEach(([x, z]) => barrel(x, z));

  // Palmeiras (tronco é colisor)
  const palms = [[-26, -6], [26, 6], [-3, -10.5], [18, 18.5], [-17, 26], [36.5, 9], [-36.5, -9]];
  for (const [x, z] of palms) { S(x - 0.22, z - 0.22, x + 0.22, z + 0.22, 6, 'wood', 'palm'); deco.push({ type: 'palm', x, z }); }

  // Toldos de feira (decorativos, acima da cabeça)
  deco.push({ type: 'awning', x: -16, z: 11.8, w: 5, d: 2.4, color: 0x9c3b2a });
  deco.push({ type: 'awning', x: 16, z: 11.8, w: 5, d: 2.4, color: 0x2f5d7c });
  deco.push({ type: 'awning', x: 0, z: 11.8, w: 4, d: 2.4, color: 0xb88a2a });
  deco.push({ type: 'awning', x: -10, z: -15.6, w: 4, d: 2.2, color: 0x56743a });

  const spawns = {
    atk: [[-40, -5], [-40, -2.5], [-40, 0], [-40, 2.5], [-40, 5], [-38, -4], [-38, -1], [-38, 2], [-38, 5], [-41.5, 0]],
    def: [[40, -5], [40, -2.5], [40, 0], [40, 2.5], [40, 5], [38, -4], [38, -1], [38, 2], [38, 5], [41.5, 0]],
  };

  // Pontos estratégicos para a IA (nome, posição, peso de interesse)
  const waypoints = [
    { name: 'Mercado', x: 0, z: 0, w: 1.2 },
    { name: 'Rua Norte', x: -8, z: 11, w: 1 }, { name: 'Rua Norte Leste', x: 9, z: 11, w: 1 },
    { name: 'Beco 1', x: -16, z: 20, w: 0.7 }, { name: 'Beco 2', x: 1.5, z: 20, w: 0.7 }, { name: 'Beco 3', x: 19, z: 20, w: 0.7 },
    { name: 'Travessa Norte', x: 0, z: 26.3, w: 0.6 },
    { name: 'Pátio Sul', x: 0, z: -11, w: 1 }, { name: 'Mureta Oeste', x: -16, z: -10.5, w: 0.9 }, { name: 'Mureta Leste', x: 16, z: -10.5, w: 0.9 },
    { name: 'Travessa Sul', x: -10, z: -26, w: 0.5 }, { name: 'Travessa Sul Leste', x: 10, z: -26, w: 0.5 },
    { name: 'Portão Oeste', x: -30, z: 0, w: 0.8 }, { name: 'Portão Leste', x: 30, z: 0, w: 0.8 },
    { name: 'Caixas Oeste', x: -20, z: 0, w: 1 }, { name: 'Caixas Leste', x: 20, z: 0, w: 1 },
    { name: 'Bomb A', x: 26, z: 8, w: 1.2 }, { name: 'Bomb B', x: 29.5, z: -16.5, w: 1.2 },
  ];
  // bombsites (área circular onde a bomba pode ser plantada)
  const sites = [{ name: 'A', x: 26, z: 8, r: 4.5 }, { name: 'B', x: 29.5, z: -16.5, r: 4.2 }];

  return { id: 'desert_compound', name: 'Desert Compound', solids, deco, spawns, waypoints, sites,
    bounds: { minX: -44.5, maxX: 44.5, minZ: -28, maxZ: 28 },
    sun: { dir: [-0.55, 0.62, -0.35], color: 0xfff0d6, intensity: 3.2 },
    fog: { color: 0xd9c4a0, near: 40, far: 150 }, ground: 'sand' };
}
