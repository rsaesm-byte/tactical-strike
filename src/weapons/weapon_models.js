// Modelos procedurais originais de armas (placeholders de alta fidelidade feitos em código).
// Cada arma tem silhueta, cores e acessórios próprios. Frente da arma = -Z.
import * as THREE from 'three';

const M = {};
function mats() {
  if (M.ready) return M;
  M.gunmetal = new THREE.MeshStandardMaterial({ color: 0x3a3d40, metalness: 0.7, roughness: 0.42 });
  M.steel = new THREE.MeshStandardMaterial({ color: 0x8d9296, metalness: 0.9, roughness: 0.25 });
  M.polymer = new THREE.MeshStandardMaterial({ color: 0x1e1f21, metalness: 0.05, roughness: 0.72 });
  M.fde = new THREE.MeshStandardMaterial({ color: 0x9c8562, metalness: 0.05, roughness: 0.7 });
  M.olive = new THREE.MeshStandardMaterial({ color: 0x4d5536, metalness: 0.1, roughness: 0.65 });
  M.glass = new THREE.MeshStandardMaterial({ color: 0x223a44, metalness: 0.3, roughness: 0.05, emissive: 0x0a1418 });
  M.glove = new THREE.MeshStandardMaterial({ color: 0x2b2a26, roughness: 0.85 });
  M.sleeve = new THREE.MeshStandardMaterial({ color: 0x6b6450, roughness: 0.9 });
  M.skin = new THREE.MeshStandardMaterial({ color: 0xb98a68, roughness: 0.7 });
  M.blade = new THREE.MeshStandardMaterial({ color: 0xb8bdc2, metalness: 1, roughness: 0.18 });
  M.red = new THREE.MeshBasicMaterial({ color: 0xff2a2a });
  M.ready = true; return M;
}

function box(w, h, d, mat, x = 0, y = 0, z = 0, parent) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); parent?.add(m); return m; }
function cyl(r, len, mat, x, y, z, parent, seg = 14) { const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, seg), mat); m.rotation.x = Math.PI / 2; m.position.set(x, y, z); parent?.add(m); return m; }

export function buildWeaponModel(id) {
  mats();
  const g = new THREE.Group(), muzzle = new THREE.Object3D(), eject = new THREE.Object3D();
  let mag = null, slide = null;
  if (id === 'pistol') {
    slide = box(0.03, 0.032, 0.19, M.gunmetal, 0, 0.045, -0.06, g);
    box(0.031, 0.006, 0.17, M.steel, 0, 0.063, -0.06, g);            // serrilhado superior
    box(0.026, 0.026, 0.15, M.polymer, 0, 0.018, -0.05, g);         // armação
    const grip = box(0.028, 0.1, 0.045, M.polymer, 0, -0.04, 0.01, g); grip.rotation.x = 0.22;
    box(0.008, 0.03, 0.03, M.polymer, 0, -0.003, -0.01, g);         // guarda-mato
    cyl(0.007, 0.02, M.steel, 0, 0.046, -0.16, g);
    box(0.004, 0.008, 0.006, M.steel, 0, 0.066, -0.145, g);          // massa de mira
    mag = box(0.022, 0.03, 0.035, M.gunmetal, 0, -0.095, 0.02, g); mag.rotation.x = 0.22;
    muzzle.position.set(0, 0.046, -0.175); eject.position.set(0.02, 0.05, -0.04);
  } else if (id === 'rifle') {
    box(0.042, 0.05, 0.3, M.fde, 0, 0.02, -0.1, g);                  // receptor
    box(0.044, 0.012, 0.34, M.gunmetal, 0, 0.051, -0.12, g);         // trilho
    box(0.05, 0.055, 0.2, M.fde, 0, 0.018, -0.34, g);                // guarda-mão
    cyl(0.009, 0.2, M.gunmetal, 0, 0.022, -0.5, g);                  // cano
    cyl(0.014, 0.05, M.gunmetal, 0, 0.022, -0.6, g);                 // freio de boca
    const grip = box(0.03, 0.085, 0.04, M.polymer, 0, -0.04, 0.02, g); grip.rotation.x = 0.3;
    box(0.035, 0.05, 0.22, M.fde, 0, 0.0, 0.17, g);                  // coronha
    box(0.04, 0.08, 0.03, M.polymer, 0, -0.005, 0.28, g);
    mag = box(0.03, 0.12, 0.06, M.polymer, 0, -0.06, -0.1, g); mag.rotation.x = -0.18;
    // mira holográfica
    box(0.035, 0.035, 0.06, M.gunmetal, 0, 0.078, -0.08, g);
    const lens = box(0.026, 0.024, 0.004, M.glass, 0, 0.082, -0.11, g); lens.material = M.glass;
    box(0.003, 0.003, 0.001, M.red, 0, 0.082, -0.112, g);
    box(0.02, 0.03, 0.05, M.polymer, 0, -0.025, -0.36, g);           // empunhadura frontal
    muzzle.position.set(0, 0.022, -0.63); eject.position.set(0.025, 0.035, -0.05);
  } else if (id === 'sniper') {
    box(0.045, 0.055, 0.34, M.olive, 0, 0.015, -0.08, g);             // chassi
    cyl(0.012, 0.55, M.gunmetal, 0, 0.03, -0.5, g);                  // cano longo
    cyl(0.018, 0.07, M.gunmetal, 0, 0.03, -0.8, g);                  // supressor de clarão
    box(0.05, 0.05, 0.25, M.olive, 0, 0.0, -0.32, g);
    const grip = box(0.032, 0.09, 0.045, M.polymer, 0, -0.045, 0.06, g); grip.rotation.x = 0.35;
    box(0.04, 0.07, 0.26, M.olive, 0, -0.005, 0.24, g);              // coronha
    box(0.03, 0.03, 0.08, M.polymer, 0, 0.04, 0.27, g);              // apoio de bochecha
    mag = box(0.034, 0.06, 0.08, M.gunmetal, 0, -0.04, -0.06, g);
    // luneta
    cyl(0.022, 0.32, M.gunmetal, 0, 0.1, -0.08, g);
    cyl(0.03, 0.06, M.gunmetal, 0, 0.1, -0.26, g); cyl(0.027, 0.05, M.gunmetal, 0, 0.1, 0.09, g);
    const lens = cyl(0.025, 0.004, M.glass, 0, 0.1, -0.29, g);
    box(0.012, 0.03, 0.02, M.gunmetal, 0, 0.065, -0.15, g); box(0.012, 0.03, 0.02, M.gunmetal, 0, 0.065, 0.0, g);
    box(0.01, 0.01, 0.04, M.steel, 0.035, 0.03, 0.04, g);            // alavanca do ferrolho
    muzzle.position.set(0, 0.03, -0.84); eject.position.set(0.03, 0.04, -0.02);
  } else if (id === 'knife') {
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.03, 0.17), M.blade); blade.position.set(0, 0.01, -0.11);
    const pos = blade.geometry.attributes.position; for (let i = 0; i < pos.count; i++) if (pos.getZ(i) < -0.05 && pos.getY(i) < 0) pos.setY(i, pos.getY(i) + 0.02);
    g.add(blade);
    box(0.02, 0.008, 0.035, M.gunmetal, 0, 0.005, -0.02, g);
    box(0.022, 0.03, 0.11, M.polymer, 0, 0.0, 0.04, g);
    muzzle.position.set(0, 0.01, -0.2);
  }
  g.add(muzzle, eject);
  g.traverse((o) => { if (o.isMesh) { o.castShadow = true; } });
  return { group: g, muzzle, eject, mag, slide };
}

// Braços em primeira pessoa (luvas + mangas) — proporcionais à arma
export function buildArms(id) {
  mats();
  const arms = new THREE.Group();
  const mk = (side, hx, hy, hz) => {
    const hand = box(0.045, 0.04, 0.08, M.glove, hx, hy, hz, arms);
    const fore = box(0.06, 0.06, 0.26, M.sleeve, hx + side * 0.03, hy - 0.025, hz + 0.16, arms);
    fore.rotation.y = side * 0.25; fore.rotation.x = 0.2;
    box(0.065, 0.03, 0.04, M.skin, hx + side * 0.01, hy - 0.01, hz + 0.05, arms).visible = false;
    return hand;
  };
  if (id === 'pistol') { mk(1, 0.005, -0.03, 0.03); mk(-1, -0.03, -0.045, 0.02); }
  else if (id === 'knife') { mk(1, 0, -0.005, 0.05); }
  else if (id === 'sniper') { mk(1, 0.005, -0.04, 0.07); mk(-1, -0.02, -0.03, -0.32); }
  else { mk(1, 0.005, -0.04, 0.03); mk(-1, -0.015, -0.045, -0.36); }
  return arms;
}
