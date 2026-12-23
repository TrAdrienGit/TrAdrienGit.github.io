/**
 * Cloth simulation, adapted from Drap_Physique (C++): a grid of points stored as a structure of arrays, moved by
 * Verlet integration in substeps. The original turns springs into forces; here they are solved as constraints with a
 * compliance (XPBD), which stays stable at 60 frames per second whatever the stiffness.
 */
export type Vec3 = readonly [number, number, number];

export type Collider =
  | { kind: 'sphere'; center: Vec3; radius: number }
  | { kind: 'box'; center: Vec3; size: Vec3 }
  /** Vertical axis, centred. A disk is a very flat cylinder. */
  | { kind: 'cylinder'; center: Vec3; radius: number; height: number }
  /** Vertical axis, tip up; the centre is halfway up. */
  | { kind: 'cone'; center: Vec3; radius: number; height: number };

export interface Compliance {
  stretch: number;
  shear: number;
  bend: number;
}

export interface ClothOptions {
  columns: number;
  rows: number;
  /** Size of the cloth at rest. */
  width: number;
  height: number;
  /** Starting place of a point; u and v go from 0 to 1, v downwards. */
  place: (u: number, v: number) => Vec3;
  gravity?: Vec3;
  /** Share of the speed lost each second. */
  damping?: number;
  compliance?: Partial<Compliance>;
  substeps?: number;
  floor?: number;
}

export interface Wind {
  direction: Vec3;
  strength: number;
  /** Gusts per second; 0 for a steady wind. */
  frequency: number;
}

interface Grab {
  points: { index: number; weight: number; offset: Vec3 }[];
  target: [number, number, number];
}

const GAP = 0.02;

export class Cloth {
  readonly columns: number;
  readonly rows: number;
  readonly count: number;
  readonly positions: Float32Array;
  readonly normals: Float32Array;
  readonly uvs: Float32Array;
  readonly triangles: Uint32Array;
  readonly fixed: Uint8Array;

  gravity: Vec3;
  damping: number;
  substeps: number;
  floor: number;
  wind: Wind = { direction: [0, 0, 1], strength: 0, frequency: 0.3 };
  colliders: Collider[] = [];
  gravityOn = true;
  tensionOn = true;
  collisionOn = true;
  selfCollisionOn = false;
  time = 0;

  private readonly previous: Float32Array;
  private readonly home: Float32Array;
  private readonly forces: Float32Array;
  private readonly pairs: Uint32Array;
  private readonly lengths: Float32Array;
  private readonly soft: Float32Array;
  private grab: Grab | null = null;

  constructor(options: ClothOptions) {
    const { columns, rows, width, height, place } = options;
    if (columns < 2 || rows < 2) throw new RangeError('a cloth needs at least 2 x 2 points');
    this.columns = columns;
    this.rows = rows;
    this.count = columns * rows;
    this.gravity = options.gravity ?? [0, -9.81, 0];
    this.damping = options.damping ?? 0.6;
    this.substeps = options.substeps ?? 6;
    this.floor = options.floor ?? -Infinity;
    this.positions = new Float32Array(this.count * 3);
    this.normals = new Float32Array(this.count * 3);
    this.uvs = new Float32Array(this.count * 2);
    this.forces = new Float32Array(this.count * 3);
    this.fixed = new Uint8Array(this.count);

    for (let y = 0; y < rows; y++)
      for (let x = 0; x < columns; x++) {
        const i = this.index(x, y);
        const [u, v] = [x / (columns - 1), y / (rows - 1)];
        this.positions.set(place(u, v), i * 3);
        this.uvs.set([u, v], i * 2);
      }
    this.previous = this.positions.slice();
    this.home = this.positions.slice();

    const compliance = { stretch: 0, shear: 2e-5, bend: 6e-4, ...options.compliance };
    const [dx, dy] = [width / (columns - 1), height / (rows - 1)];
    const pairs: number[] = [];
    const lengths: number[] = [];
    const soft: number[] = [];
    const link = (x: number, y: number, ox: number, oy: number, value: number) => {
      const [x2, y2] = [x + ox, y + oy];
      if (x2 < 0 || x2 >= columns || y2 >= rows) return;
      pairs.push(this.index(x, y), this.index(x2, y2));
      lengths.push(Math.hypot(ox * dx, oy * dy));
      soft.push(value);
    };
    for (let y = 0; y < rows; y++)
      for (let x = 0; x < columns; x++) {
        link(x, y, 1, 0, compliance.stretch);
        link(x, y, 0, 1, compliance.stretch);
        link(x, y, 1, 1, compliance.shear);
        link(x, y, -1, 1, compliance.shear);
        link(x, y, 2, 0, compliance.bend);
        link(x, y, 0, 2, compliance.bend);
      }
    this.pairs = Uint32Array.from(pairs);
    this.lengths = Float32Array.from(lengths);
    this.soft = Float32Array.from(soft);

    const triangles: number[] = [];
    for (let y = 0; y < rows - 1; y++)
      for (let x = 0; x < columns - 1; x++) {
        const [a, b, c, d] = [this.index(x, y), this.index(x + 1, y), this.index(x, y + 1), this.index(x + 1, y + 1)];
        // Alternate the diagonal so that folds have no preferred side.
        if ((x + y) % 2) triangles.push(a, c, b, b, c, d);
        else triangles.push(a, c, d, a, d, b);
      }
    this.triangles = Uint32Array.from(triangles);
    this.computeNormals();
  }

  index(x: number, y: number): number {
    if (x < 0 || y < 0 || x >= this.columns || y >= this.rows) throw new RangeError(`no point at ${x}, ${y}`);
    return y * this.columns + x;
  }

  pin(index: number): void {
    this.fixed[index] = 1;
  }

  unpin(index: number): void {
    this.fixed[index] = 0;
  }

  reset(): void {
    this.positions.set(this.home);
    this.previous.set(this.home);
    this.grab = null;
    this.computeNormals();
  }

  /** Point closest to a ray, or -1 when none is within `reach`. */
  pick(origin: Vec3, direction: Vec3, reach: number): number {
    const p = this.positions;
    let best = -1;
    let bestDistance = reach * reach;
    for (let i = 0; i < this.count; i++) {
      const [x, y, z] = [p[i * 3] - origin[0], p[i * 3 + 1] - origin[1], p[i * 3 + 2] - origin[2]];
      const along = x * direction[0] + y * direction[1] + z * direction[2];
      if (along < 0) continue;
      const d = x * x + y * y + z * z - along * along;
      if (d < bestDistance) {
        bestDistance = d;
        best = i;
      }
    }
    return best;
  }

  /** Take the cloth by a point, with its neighbours inside `radius` so that the fabric does not spike. */
  grabAt(index: number, radius: number): void {
    const p = this.positions;
    const center: Vec3 = [p[index * 3], p[index * 3 + 1], p[index * 3 + 2]];
    const points: Grab['points'] = [];
    for (let i = 0; i < this.count; i++) {
      const offset: Vec3 = [p[i * 3] - center[0], p[i * 3 + 1] - center[1], p[i * 3 + 2] - center[2]];
      const distance = Math.hypot(...offset);
      if (distance < radius && !this.fixed[i]) points.push({ index: i, weight: (1 - distance / radius) ** 2, offset });
    }
    this.grab = { points, target: [...center] };
  }

  moveGrab(target: Vec3): void {
    if (this.grab) this.grab.target = [...target];
  }

  release(): void {
    this.grab = null;
  }

  get isGrabbed(): boolean {
    return this.grab !== null;
  }

  step(dt: number): void {
    const h = dt / this.substeps;
    this.computeNormals();
    this.computeForces();
    const keep = Math.exp(-this.damping * h);
    for (let s = 0; s < this.substeps; s++) {
      this.integrate(h, keep);
      // One sweep each way: a single direction would make the cloth lean to the side where it starts, and changing
      // direction between substeps would feed energy into it.
      if (this.tensionOn) {
        this.solve(h, true);
        this.solve(h, false);
      }
      if (this.grab) this.applyGrab();
      if (this.collisionOn) this.collide();
    }
    if (this.selfCollisionOn) this.separate();
    this.time += dt;
  }

  /** Gravity, and a wind that pushes each point along its normal. */
  private computeForces(): void {
    const { forces, normals, positions, wind, time } = this;
    const [gx, gy, gz] = this.gravityOn ? this.gravity : [0, 0, 0];
    const size = Math.hypot(...wind.direction) || 1;
    const [wx, wy, wz] = wind.direction.map((c) => c / size);
    const pulse = wind.frequency * Math.PI * 2;
    for (let i = 0; i < this.count; i++) {
      const k = i * 3;
      let push = 0;
      if (wind.strength > 0) {
        const [x, y] = [positions[k], positions[k + 1]];
        // Three travelling waves of unrelated lengths: gusts cross the cloth and never repeat visibly.
        const gust = pulse
          ? 0.45 + 0.35 * Math.sin(pulse * time - x * 0.55) + 0.2 * Math.sin(pulse * 2.3 * time - x * 1.1 + y * 0.9) +
            0.15 * Math.sin(pulse * 3.7 * time + x * 0.7 - y * 1.7)
          : 1;
        push = wind.strength * gust * (normals[k] * wx + normals[k + 1] * wy + normals[k + 2] * wz);
      }
      forces[k] = gx + normals[k] * push;
      forces[k + 1] = gy + normals[k + 1] * push;
      forces[k + 2] = gz + normals[k + 2] * push;
    }
  }

  private integrate(h: number, keep: number): void {
    const { positions: p, previous: q, forces: f, fixed } = this;
    const hh = h * h;
    for (let i = 0; i < this.count; i++) {
      const k = i * 3;
      if (fixed[i]) {
        q[k] = p[k];
        q[k + 1] = p[k + 1];
        q[k + 2] = p[k + 2];
        continue;
      }
      for (let c = k; c < k + 3; c++) {
        const now = p[c];
        p[c] = now + (now - q[c]) * keep + f[c] * hh;
        q[c] = now;
      }
      if (p[k + 1] < this.floor) {
        p[k + 1] = this.floor;
        q[k] = p[k];
        q[k + 2] = p[k + 2];
      }
    }
  }

  private solve(h: number, forward: boolean): void {
    // The busiest loop of the page, some 200,000 links per frame: plain variables only, nothing to allocate.
    const { positions: p, pairs, lengths, soft, fixed } = this;
    const n = lengths.length;
    const inverse = 1 / (h * h);
    const direction = forward ? 1 : -1;
    for (let s = 0, c = forward ? 0 : n - 1; s < n; s++, c += direction) {
      const a = pairs[c * 2];
      const b = pairs[c * 2 + 1];
      const wa = 1 - fixed[a];
      const wb = 1 - fixed[b];
      if (wa + wb === 0) continue;
      const i = a * 3;
      const j = b * 3;
      const x = p[j] - p[i];
      const y = p[j + 1] - p[i + 1];
      const z = p[j + 2] - p[i + 2];
      const distance = Math.sqrt(x * x + y * y + z * z);
      if (distance < 1e-6) continue;
      const pull = (distance - lengths[c]) / (distance * (wa + wb + soft[c] * inverse));
      if (wa) {
        p[i] += x * pull;
        p[i + 1] += y * pull;
        p[i + 2] += z * pull;
      }
      if (wb) {
        p[j] -= x * pull;
        p[j + 1] -= y * pull;
        p[j + 2] -= z * pull;
      }
    }
  }

  private applyGrab(): void {
    const { points, target } = this.grab!;
    const p = this.positions;
    for (const { index, weight, offset } of points)
      for (let c = 0; c < 3; c++) p[index * 3 + c] += (target[c] + offset[c] - p[index * 3 + c]) * weight * 0.35;
  }

  private collide(): void {
    const { positions: p, previous: q, fixed } = this;
    for (const collider of this.colliders)
      for (let i = 0; i < this.count; i++) {
        if (fixed[i]) continue;
        const k = i * 3;
        const out = pushOut(collider, p[k], p[k + 1], p[k + 2]);
        if (!out) continue;
        for (let c = 0; c < 3; c++) {
          p[k + c] += out[c];
          // Friction: a point that touches an object loses most of its sliding speed.
          q[k + c] += (p[k + c] - q[k + c]) * 0.6;
        }
      }
  }

  /** Spatial hash, as in the original: only points of neighbouring cells are compared. */
  private separate(): void {
    const { positions: p, fixed } = this;
    const gap = this.lengths[0] * 0.55;
    const cells = new Map<number, number[]>();
    const key = (x: number, y: number, z: number) => (x * 73856093) ^ (y * 19349663) ^ (z * 83492791);
    const cell = (v: number) => Math.floor(v / gap);
    for (let i = 0; i < this.count; i++) {
      const id = key(cell(p[i * 3]), cell(p[i * 3 + 1]), cell(p[i * 3 + 2]));
      const list = cells.get(id);
      if (list) list.push(i);
      else cells.set(id, [i]);
    }
    for (let i = 0; i < this.count; i++) {
      const [cx, cy, cz] = [cell(p[i * 3]), cell(p[i * 3 + 1]), cell(p[i * 3 + 2])];
      for (let ox = -1; ox <= 1; ox++)
        for (let oy = -1; oy <= 1; oy++)
          for (let oz = -1; oz <= 1; oz++)
            for (const j of cells.get(key(cx + ox, cy + oy, cz + oz)) ?? []) {
              if (j <= i) continue;
              const [x, y, z] = [p[j * 3] - p[i * 3], p[j * 3 + 1] - p[i * 3 + 1], p[j * 3 + 2] - p[i * 3 + 2]];
              const distance = Math.hypot(x, y, z);
              const total = Number(!fixed[i]) + Number(!fixed[j]);
              if (distance >= gap || distance < 1e-6 || !total) continue;
              const push = (gap - distance) / (distance * total);
              for (const [c, d] of [x, y, z].entries()) {
                if (!fixed[i]) p[i * 3 + c] -= d * push;
                if (!fixed[j]) p[j * 3 + c] += d * push;
              }
            }
    }
  }

  private computeNormals(): void {
    const { positions: p, normals: n, columns, rows } = this;
    for (let y = 0; y < rows; y++)
      for (let x = 0; x < columns; x++) {
        const l = (y * columns + Math.max(x - 1, 0)) * 3;
        const r = (y * columns + Math.min(x + 1, columns - 1)) * 3;
        const t = (Math.max(y - 1, 0) * columns + x) * 3;
        const b = (Math.min(y + 1, rows - 1) * columns + x) * 3;
        const [ax, ay, az] = [p[r] - p[l], p[r + 1] - p[l + 1], p[r + 2] - p[l + 2]];
        const [bx, by, bz] = [p[t] - p[b], p[t + 1] - p[b + 1], p[t + 2] - p[b + 2]];
        const [nx, ny, nz] = [ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx];
        const size = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
        const k = (y * columns + x) * 3;
        n[k] = nx / size;
        n[k + 1] = ny / size;
        n[k + 2] = nz / size;
      }
  }
}

/** Move that brings a point back to the surface of an object, or null when it is outside. */
export function pushOut(collider: Collider, px: number, py: number, pz: number): Vec3 | null {
  const [x, y, z] = [px - collider.center[0], py - collider.center[1], pz - collider.center[2]];
  switch (collider.kind) {
    case 'sphere': {
      const distance = Math.hypot(x, y, z);
      const depth = collider.radius + GAP - distance;
      if (depth <= 0) return null;
      return distance < 1e-6 ? [0, depth, 0] : [(x / distance) * depth, (y / distance) * depth, (z / distance) * depth];
    }
    case 'box': {
      const depth = [x, y, z].map((v, c) => collider.size[c] / 2 + GAP - Math.abs(v));
      if (depth.some((d) => d <= 0)) return null;
      const axis = depth.indexOf(Math.min(...depth));
      const out: [number, number, number] = [0, 0, 0];
      out[axis] = depth[axis] * (Math.sign([x, y, z][axis]) || 1);
      return out;
    }
    case 'cylinder': {
      const radial = Math.hypot(x, z);
      const side = collider.radius + GAP - radial;
      const cap = collider.height / 2 + GAP - Math.abs(y);
      if (side <= 0 || cap <= 0) return null;
      if (cap < side || radial < 1e-6) return [0, cap * (Math.sign(y) || 1), 0];
      return [(x / radial) * side, 0, (z / radial) * side];
    }
    case 'cone': {
      const { radius, height } = collider;
      const fromTip = height / 2 - y;
      if (fromTip < -GAP || fromTip > height + GAP) return null;
      const radial = Math.hypot(x, z);
      const slant = Math.hypot(radius, height);
      const side = (fromTip * radius - radial * height) / slant + GAP;
      if (side <= 0) return null;
      const under = height - fromTip + GAP;
      if (under < side) return [0, -under, 0];
      const [nx, nz] = radial < 1e-6 ? [0, 0] : [x / radial, z / radial];
      return [nx * side * (height / slant), side * (radius / slant), nz * side * (height / slant)];
    }
  }
}
