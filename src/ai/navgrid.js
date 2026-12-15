// NavigationManager — grade de navegação gerada a partir dos colisores + A* com suavização.
// Substitui NavigationMesh (Godot) no ambiente WebGL. Obstáculos são inflados pelo raio do agente.

export class NavGrid {
  constructor(world, { cell = 0.5, agentRadius = 0.42, maxClimb = 0.42 } = {}) {
    this.world = world;
    this.cell = cell;
    const B = world.bounds;
    this.ox = B.minX; this.oz = B.minZ;
    this.w = Math.ceil((B.maxX - B.minX) / cell);
    this.h = Math.ceil((B.maxZ - B.minZ) / cell);
    this.blocked = new Uint8Array(this.w * this.h);
    this.cost = new Float32Array(this.w * this.h).fill(1); // custos dinâmicos (áreas perigosas)
    for (const b of world.boxes) {
      if (b.maxY <= maxClimb || b.minY > 1.7) continue;
      const x0 = Math.floor((b.minX - agentRadius - this.ox) / cell);
      const x1 = Math.floor((b.maxX + agentRadius - this.ox) / cell);
      const z0 = Math.floor((b.minZ - agentRadius - this.oz) / cell);
      const z1 = Math.floor((b.maxZ + agentRadius - this.oz) / cell);
      for (let x = Math.max(0, x0); x <= Math.min(this.w - 1, x1); x++)
        for (let z = Math.max(0, z0); z <= Math.min(this.h - 1, z1); z++) this.blocked[z * this.w + x] = 1;
    }
    // bordas
    const m = Math.ceil(agentRadius / cell);
    for (let x = 0; x < this.w; x++) for (let z = 0; z < this.h; z++)
      if (x < m || z < m || x >= this.w - m || z >= this.h - m) this.blocked[z * this.w + x] = 1;
  }

  toCell(x, z) { return [Math.floor((x - this.ox) / this.cell), Math.floor((z - this.oz) / this.cell)]; }
  toWorld(cx, cz) { return [this.ox + (cx + 0.5) * this.cell, this.oz + (cz + 0.5) * this.cell]; }
  walkable(cx, cz) { return cx >= 0 && cz >= 0 && cx < this.w && cz < this.h && !this.blocked[cz * this.w + cx]; }
  walkableWorld(x, z) { const [cx, cz] = this.toCell(x, z); return this.walkable(cx, cz); }

  nearestWalkable(cx, cz, maxR = 12) {
    if (this.walkable(cx, cz)) return [cx, cz];
    for (let r = 1; r <= maxR; r++)
      for (let dx = -r; dx <= r; dx++) for (let dz = -r; dz <= r; dz++) {
        if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue;
        if (this.walkable(cx + dx, cz + dz)) return [cx + dx, cz + dz];
      }
    return null;
  }

  randomWalkable(rng = Math.random, region = null) {
    for (let i = 0; i < 400; i++) {
      let x, z;
      if (region) { x = region.minX + rng() * (region.maxX - region.minX); z = region.minZ + rng() * (region.maxZ - region.minZ); }
      else { x = this.ox + rng() * this.w * this.cell; z = this.oz + rng() * this.h * this.cell; }
      if (this.walkableWorld(x, z)) return [x, z];
    }
    return null;
  }

  // A* 8-direções. Retorna lista de pontos [x,z] no mundo (suavizada) ou null.
  findPath(sx, sz, tx, tz, maxIter = 40000) {
    let s = this.nearestWalkable(...this.toCell(sx, sz));
    let t = this.nearestWalkable(...this.toCell(tx, tz));
    if (!s || !t) return null;
    const W = this.w, start = s[1] * W + s[0], goal = t[1] * W + t[0];
    if (start === goal) return [this.toWorld(t[0], t[1])];
    const g = new Float32Array(W * this.h).fill(Infinity);
    const came = new Int32Array(W * this.h).fill(-1);
    const closed = new Uint8Array(W * this.h);
    const heap = new MinHeap();
    const hfn = (i) => { const dx = Math.abs((i % W) - t[0]), dz = Math.abs(((i / W) | 0) - t[1]); return (dx + dz) + (Math.SQRT2 - 2) * Math.min(dx, dz); };
    g[start] = 0; heap.push(start, hfn(start));
    const dirs = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, Math.SQRT2], [1, -1, Math.SQRT2], [-1, 1, Math.SQRT2], [-1, -1, Math.SQRT2]];
    let iter = 0;
    while (heap.size && iter++ < maxIter) {
      const cur = heap.pop();
      if (cur === goal) break;
      if (closed[cur]) continue;
      closed[cur] = 1;
      const cx = cur % W, cz = (cur / W) | 0;
      for (const [dx, dz, c] of dirs) {
        const nx = cx + dx, nz = cz + dz;
        if (!this.walkable(nx, nz)) continue;
        if (dx && dz && (!this.walkable(cx + dx, cz) || !this.walkable(cx, cz + dz))) continue; // sem cortar quinas
        const ni = nz * W + nx;
        const ng = g[cur] + c * this.cost[ni];
        if (ng < g[ni]) { g[ni] = ng; came[ni] = cur; heap.push(ni, ng + hfn(ni)); }
      }
    }
    if (came[goal] === -1) return null;
    const cells = [];
    for (let i = goal; i !== -1; i = came[i]) cells.push(i);
    cells.reverse();
    return this.smooth(cells.map((i) => this.toWorld(i % W, (i / W) | 0)));
  }

  // remove pontos intermediários quando há linha livre na grade
  smooth(pts) {
    if (pts.length < 3) return pts;
    const out = [pts[0]];
    let anchor = 0;
    for (let i = 2; i < pts.length; i++) {
      if (!this.gridLine(pts[anchor], pts[i])) { out.push(pts[i - 1]); anchor = i - 1; }
    }
    out.push(pts[pts.length - 1]);
    return out.slice(1);
  }

  gridLine(a, b) {
    const dist = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const steps = Math.ceil(dist / (this.cell * 0.5));
    for (let i = 0; i <= steps; i++) {
      const x = a[0] + (b[0] - a[0]) * i / steps, z = a[1] + (b[1] - a[1]) * i / steps;
      if (!this.walkableWorld(x, z)) return false;
    }
    return true;
  }

  // marca área com custo (fumaça/fogo futuros, ou zona de morte recente)
  setCostCircle(x, z, radius, value) {
    const [cx, cz] = this.toCell(x, z), rc = Math.ceil(radius / this.cell);
    for (let dx = -rc; dx <= rc; dx++) for (let dz = -rc; dz <= rc; dz++) {
      const nx = cx + dx, nz = cz + dz;
      if (nx < 0 || nz < 0 || nx >= this.w || nz >= this.h) continue;
      if (dx * dx + dz * dz <= rc * rc) this.cost[nz * this.w + nx] = value;
    }
  }
}

class MinHeap {
  constructor() { this.k = []; this.p = []; }
  get size() { return this.k.length; }
  push(key, pri) {
    const k = this.k, p = this.p; k.push(key); p.push(pri);
    let i = k.length - 1;
    while (i > 0) { const j = (i - 1) >> 1; if (p[j] <= p[i]) break; [k[i], k[j]] = [k[j], k[i]]; [p[i], p[j]] = [p[j], p[i]]; i = j; }
  }
  pop() {
    const k = this.k, p = this.p, top = k[0];
    const lk = k.pop(), lp = p.pop();
    if (k.length) {
      k[0] = lk; p[0] = lp; let i = 0;
      for (;;) {
        const l = 2 * i + 1, r = l + 1; let m = i;
        if (l < k.length && p[l] < p[m]) m = l;
        if (r < k.length && p[r] < p[m]) m = r;
        if (m === i) break;
        [k[i], k[m]] = [k[m], k[i]]; [p[i], p[m]] = [p[m], p[i]]; i = m;
      }
    }
    return top;
  }
}
