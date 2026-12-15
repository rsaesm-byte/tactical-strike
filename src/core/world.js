// Mundo físico simplificado: colisores AABB estáticos + raycast (slab method).
// Rápido, determinístico e testável em Node (sem dependência de renderização).

export class AABB {
  constructor(minX, minY, minZ, maxX, maxY, maxZ, material = 'concrete', tag = '') {
    this.minX = minX; this.minY = minY; this.minZ = minZ;
    this.maxX = maxX; this.maxY = maxY; this.maxZ = maxZ;
    this.material = material; this.tag = tag;
  }
  static fromCenter(x, y, z, w, h, d, material, tag) {
    return new AABB(x - w / 2, y, z - d / 2, x + w / 2, y + h, z + d / 2, material, tag);
  }
}

export class World {
  constructor() {
    this.boxes = [];
    this.groundMaterial = 'sand';
    this.bounds = { minX: -50, maxX: 50, minZ: -35, maxZ: 35 };
    // grade espacial simples para acelerar consultas
    this.cell = 8;
    this.grid = new Map();
  }

  add(box) {
    this.boxes.push(box);
    const c = this.cell;
    for (let gx = Math.floor(box.minX / c); gx <= Math.floor(box.maxX / c); gx++)
      for (let gz = Math.floor(box.minZ / c); gz <= Math.floor(box.maxZ / c); gz++) {
        const k = gx * 1000 + gz;
        if (!this.grid.has(k)) this.grid.set(k, []);
        this.grid.get(k).push(box);
      }
    return box;
  }

  query(minX, minZ, maxX, maxZ) {
    const c = this.cell, out = new Set();
    for (let gx = Math.floor(minX / c); gx <= Math.floor(maxX / c); gx++)
      for (let gz = Math.floor(minZ / c); gz <= Math.floor(maxZ / c); gz++) {
        const l = this.grid.get(gx * 1000 + gz);
        if (l) for (const b of l) out.add(b);
      }
    return out;
  }

  // Move um corpo (cilindro aproximado por AABB) resolvendo eixo a eixo.
  // body: {x,y,z (pés), vx,vy,vz, radius, height, onGround}
  moveBody(body, dt, stepHeight = 0.4) {
    const r = body.radius;
    const near = this.query(body.x - r - 2, body.z - r - 2, body.x + r + 2, body.z + r + 2);
    const overlaps = (x, y, z, b) =>
      x + r > b.minX && x - r < b.maxX && z + r > b.minZ && z - r < b.maxZ &&
      y + body.height > b.minY && y < b.maxY;

    // Eixo X e Z com tentativa de "degrau"
    for (const axis of ['x', 'z']) {
      const v = axis === 'x' ? body.vx : body.vz;
      if (v === 0) continue;
      const delta = v * dt;
      let nx = body.x + (axis === 'x' ? delta : 0);
      let nz = body.z + (axis === 'z' ? delta : 0);
      let blocked = null;
      for (const b of near) if (overlaps(nx, body.y, nz, b)) { blocked = b; break; }
      if (!blocked) { body.x = nx; body.z = nz; continue; }
      // degrau: se o topo do obstáculo está baixo, sobe
      const top = blocked.maxY;
      if (body.onGround && top - body.y <= stepHeight && top - body.y > 0) {
        let free = true;
        for (const b of near) if (overlaps(nx, top + 0.001, nz, b)) { free = false; break; }
        if (free) { body.x = nx; body.z = nz; body.y = top + 0.001; continue; }
      }
      // encosta na face
      if (axis === 'x') {
        body.x = delta > 0 ? blocked.minX - r - 0.001 : blocked.maxX + r + 0.001;
        body.vx = 0;
      } else {
        body.z = delta > 0 ? blocked.minZ - r - 0.001 : blocked.maxZ + r + 0.001;
        body.vz = 0;
      }
      // garantia: se ainda sobrepõe algo (cantos), desfaz
      for (const b of near) if (overlaps(body.x, body.y, body.z, b)) {
        if (axis === 'x') body.x -= delta; else body.z -= delta;
        break;
      }
    }

    // Eixo Y
    body.onGround = false;
    let ny = body.y + body.vy * dt;
    if (ny <= 0) { ny = 0; body.vy = Math.max(0, body.vy); body.onGround = true; }
    for (const b of near) {
      if (body.x + r > b.minX && body.x - r < b.maxX && body.z + r > b.minZ && body.z - r < b.maxZ &&
          ny + body.height > b.minY && ny < b.maxY) {
        if (body.vy <= 0 && body.y >= b.maxY - 0.05) { ny = b.maxY; body.vy = 0; body.onGround = true; }
        else if (body.vy > 0) { ny = b.minY - body.height - 0.001; body.vy = 0; }
      }
    }
    body.y = ny;

    // limites do mapa
    const B = this.bounds;
    body.x = Math.min(B.maxX - r, Math.max(B.minX + r, body.x));
    body.z = Math.min(B.maxZ - r, Math.max(B.minZ + r, body.z));
  }

  // Verifica se cabe um corpo de altura h na posição (para levantar do agachamento)
  fits(x, y, z, r, h) {
    for (const b of this.query(x - r, z - r, x + r, z + r))
      if (x + r > b.minX && x - r < b.maxX && z + r > b.minZ && z - r < b.maxZ && y + h > b.minY && y < b.maxY) return false;
    return true;
  }

  // Raycast contra caixas e chão. Retorna {t, x,y,z, nx,ny,nz, material, box} ou null.
  raycast(ox, oy, oz, dx, dy, dz, maxDist = 500) {
    let best = null;
    // chão
    if (dy < -1e-6) {
      const t = -oy / dy;
      if (t >= 0 && t <= maxDist) best = { t, nx: 0, ny: 1, nz: 0, material: this.groundMaterial, box: null };
    }
    const ex = ox + dx * maxDist, ez = oz + dz * maxDist;
    const cand = this.query(Math.min(ox, ex), Math.min(oz, ez), Math.max(ox, ex), Math.max(oz, ez));
    for (const b of cand) {
      const h = rayAABB(ox, oy, oz, dx, dy, dz, b, best ? best.t : maxDist);
      if (h) best = { ...h, material: b.material, box: b };
    }
    if (best) { best.x = ox + dx * best.t; best.y = oy + dy * best.t; best.z = oz + dz * best.t; }
    return best;
  }

  lineOfSight(ax, ay, az, bx, by, bz) {
    const dx = bx - ax, dy = by - ay, dz = bz - az;
    const len = Math.hypot(dx, dy, dz);
    if (len < 1e-4) return true;
    const hit = this.raycast(ax, ay, az, dx / len, dy / len, dz / len, len);
    return !hit || hit.t >= len - 0.05;
  }
}

export function rayAABB(ox, oy, oz, dx, dy, dz, b, maxT) {
  let tmin = 0, tmax = maxT, nAxis = -1, nSign = 0;
  const o = [ox, oy, oz], d = [dx, dy, dz];
  const mn = [b.minX, b.minY, b.minZ], mx = [b.maxX, b.maxY, b.maxZ];
  for (let i = 0; i < 3; i++) {
    if (Math.abs(d[i]) < 1e-9) {
      if (o[i] < mn[i] || o[i] > mx[i]) return null;
    } else {
      const inv = 1 / d[i];
      let t1 = (mn[i] - o[i]) * inv, t2 = (mx[i] - o[i]) * inv, s = -1;
      if (t1 > t2) { const tt = t1; t1 = t2; t2 = tt; s = 1; }
      if (t1 > tmin) { tmin = t1; nAxis = i; nSign = s; }
      if (t2 < tmax) tmax = t2;
      if (tmin > tmax) return null;
    }
  }
  if (nAxis < 0) return null; // origem dentro da caixa
  return { t: tmin, nx: nAxis === 0 ? nSign : 0, ny: nAxis === 1 ? nSign : 0, nz: nAxis === 2 ? nSign : 0 };
}

// Interseção raio x esfera (para hitbox da cabeça)
export function raySphere(ox, oy, oz, dx, dy, dz, cx, cy, cz, r) {
  const lx = ox - cx, ly = oy - cy, lz = oz - cz;
  const b = lx * dx + ly * dy + lz * dz;
  const c = lx * lx + ly * ly + lz * lz - r * r;
  const disc = b * b - c;
  if (disc < 0) return null;
  const t = -b - Math.sqrt(disc);
  return t >= 0 ? t : null;
}
