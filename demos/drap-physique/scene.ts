/** The scene without its picture: the cloth, the objects it falls on, the camera and the OBJ export. */
import { Cloth, type Collider, type Compliance, type Vec3 } from '@/bll/cloth/engine';

export type ObjectKind = 'sphere' | 'box' | 'cylinder' | 'cone';
export const OBJECTS: ObjectKind[] = ['sphere', 'box', 'cylinder', 'cone'];
export type Stiffness = 'soft' | 'canvas' | 'stiff';

export const SIZE = 3.45;
export const RESOLUTIONS = [24, 32, 44, 60];
/** Space kept between an object and the cloth, so that no corner of the object shows through. */
const PAD = 0.018;

export const COMPLIANCE: Record<Stiffness, Compliance> = {
  soft: { stretch: 2e-4, shear: 1.5e-3, bend: 3e-2 },
  canvas: { stretch: 1e-7, shear: 1e-5, bend: 8e-4 },
  stiff: { stretch: 0, shear: 1e-7, bend: 4e-6 },
};

/** Size of each object as it is drawn; it rests on the floor. */
export const SHAPES = {
  sphere: { radius: 0.75, height: 1.5 },
  box: { radius: 0.56, height: 1.05 },
  cylinder: { radius: 0.62, height: 1.1 },
  cone: { radius: 0.8, height: 1.3 },
} as const;

export interface Placed {
  kind: ObjectKind;
  x: number;
  z: number;
}

/** One object stands in the middle; several share the floor under the cloth. */
export function arrange(kinds: ObjectKind[]): Placed[] {
  const spots: [number, number][][] = [
    [],
    [[0, 0]],
    [[-0.85, 0], [0.85, 0]],
    [[-0.85, -0.5], [0.85, -0.5], [0, 0.85]],
    [[-0.82, -0.82], [0.82, -0.82], [-0.82, 0.82], [0.82, 0.82]],
  ];
  return kinds.map((kind, i) => ({ kind, x: spots[kinds.length][i][0], z: spots[kinds.length][i][1] }));
}

export function collider({ kind, x, z }: Placed): Collider {
  const { radius, height } = SHAPES[kind];
  const center: Vec3 = [x, height / 2, z];
  if (kind === 'sphere') return { kind, center, radius: radius + PAD };
  if (kind === 'box') return { kind, center, size: [radius * 2 + PAD * 2, height + PAD * 2, radius * 2 + PAD * 2] };
  return { kind, center, radius: radius + PAD, height: height + PAD * 2 };
}

/** Flat square, a little turned and above the highest object. v goes from the front edge to the back one. */
export function drop(u: number, v: number): Vec3 {
  const [x, z] = [(u - 0.5) * SIZE, (0.5 - v) * SIZE];
  const [c, s] = [Math.cos(0.3), Math.sin(0.3)];
  // A barely visible ripple, so that the folds are not perfectly symmetrical.
  const ripple = 0.006 * Math.sin(u * 11 + v * 4) + 0.004 * Math.sin(v * 17 - u * 5);
  return [x * c + z * s, 1.92 + ripple, z * c - x * s];
}

export function buildCloth(resolution: number, stiffness: Stiffness, place: (u: number, v: number) => Vec3 = drop): Cloth {
  return new Cloth({
    columns: resolution,
    rows: resolution,
    width: SIZE,
    height: SIZE,
    place,
    damping: 1.4,
    compliance: COMPLIANCE[stiffness],
    substeps: 5,
    floor: 0.022,
  });
}

/** Same cloth, same shape and same pins, with other springs. Speeds start again from zero. */
export function restiffen(cloth: Cloth, stiffness: Stiffness): Cloth {
  const n = cloth.columns;
  const next = buildCloth(n, stiffness, (u, v) => {
    const k = (Math.round(v * (n - 1)) * n + Math.round(u * (n - 1))) * 3;
    return [cloth.positions[k], cloth.positions[k + 1], cloth.positions[k + 2]];
  });
  next.fixed.set(cloth.fixed);
  return next;
}

export function corners(cloth: Cloth): number[] {
  const [x, y] = [cloth.columns - 1, cloth.rows - 1];
  return [cloth.index(0, 0), cloth.index(0, y), cloth.index(x, 0), cloth.index(x, y)];
}

/** As in the original: a "side" is held by its two corners, those of the last row. */
export function side(cloth: Cloth): number[] {
  return [cloth.index(0, cloth.rows - 1), cloth.index(cloth.columns - 1, cloth.rows - 1)];
}

export function hold(cloth: Cloth, points: number[], held: boolean): void {
  for (const i of points) (held ? cloth.pin(i) : cloth.unpin(i));
}

/** Number of springs the engine solves: neighbours, diagonals and every second point. */
export function linkCount(columns: number, rows: number): number {
  return (columns - 1) * rows + columns * (rows - 1) + 2 * (columns - 1) * (rows - 1) + (columns - 2) * rows + columns * (rows - 2);
}

/** Links drawn in the bare view: neighbours and diagonals (those over two points would hide everything). */
export function drawnLinks(cloth: Cloth): { pairs: Uint32Array; rest: Float32Array } {
  const { columns, rows } = cloth;
  const step = SIZE / (columns - 1);
  const pairs: number[] = [];
  const rest: number[] = [];
  const link = (a: number, b: number, length: number) => {
    pairs.push(a, b);
    rest.push(length);
  };
  for (let y = 0; y < rows; y++)
    for (let x = 0; x < columns; x++) {
      const i = y * columns + x;
      if (x + 1 < columns) link(i, i + 1, step);
      if (y + 1 < rows) link(i, i + columns, step);
      if (x + 1 < columns && y + 1 < rows) {
        link(i, i + columns + 1, step * Math.SQRT2);
        link(i + 1, i + columns, step * Math.SQRT2);
      }
    }
  return { pairs: Uint32Array.from(pairs), rest: Float32Array.from(rest) };
}

/** Among the points within `reach` of a ray, the one nearest to the eye: the cloth is taken on its visible face. */
export function pickFront(positions: Float32Array, origin: Vec3, direction: Vec3, reach: number): number {
  let best = -1;
  let nearest = Infinity;
  for (let i = 0; i < positions.length / 3; i++) {
    const x = positions[i * 3] - origin[0];
    const y = positions[i * 3 + 1] - origin[1];
    const z = positions[i * 3 + 2] - origin[2];
    const along = x * direction[0] + y * direction[1] + z * direction[2];
    if (along < 0 || along >= nearest) continue;
    if (x * x + y * y + z * z - along * along > reach * reach) continue;
    nearest = along;
    best = i;
  }
  return best;
}

/** Wavefront OBJ of one frame, as the original writes it: vertices, then faces counted from 1. */
export function toObj(positions: Float32Array, triangles: Uint32Array): string {
  const lines: string[] = [];
  const n = (v: number) => Number(v.toFixed(5));
  for (let i = 0; i < positions.length; i += 3) lines.push(`v ${n(positions[i])} ${n(positions[i + 1])} ${n(positions[i + 2])}`);
  for (let i = 0; i < triangles.length; i += 3) lines.push(`f ${triangles[i] + 1} ${triangles[i + 1] + 1} ${triangles[i + 2] + 1}`);
  return `${lines.join('\n')}\n`;
}

export interface Camera {
  yaw: number;
  pitch: number;
  distance: number;
  target: Vec3;
  /** Vertical field of view, in radians. */
  fov: number;
  aspect: number;
  /** Moves the picture up, in half screen heights, to leave room for the controls. */
  lift: number;
}

export function basis(camera: Camera) {
  const { yaw, pitch, distance, target } = camera;
  const forward: Vec3 = [-Math.sin(yaw) * Math.cos(pitch), -Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch)];
  const right: Vec3 = [Math.cos(yaw), 0, -Math.sin(yaw)];
  const up: Vec3 = [-Math.sin(yaw) * Math.sin(pitch), Math.cos(pitch), -Math.cos(yaw) * Math.sin(pitch)];
  const eye: Vec3 = [target[0] - forward[0] * distance, target[1] - forward[1] * distance, target[2] - forward[2] * distance];
  return { eye, forward, right, up };
}

/** Direction from the eye through a point of the picture; x and y go from -1 to 1, y upwards. */
export function ray(camera: Camera, x: number, y: number): Vec3 {
  const { forward, right, up } = basis(camera);
  const t = Math.tan(camera.fov / 2);
  const [a, b] = [x * t * camera.aspect, (y - camera.lift) * t];
  const d = [0, 1, 2].map((c) => forward[c] + right[c] * a + up[c] * b);
  const size = Math.hypot(...d);
  return [d[0] / size, d[1] / size, d[2] / size];
}

export interface Mesh {
  positions: Float32Array;
  normals: Float32Array;
  indices: Uint16Array;
}

/** Solid of one object, centred, at the size of SHAPES. */
export function mesh(kind: ObjectKind): Mesh {
  const { radius: r, height: h } = SHAPES[kind];
  const positions: number[] = [];
  const normals: number[] = [];
  const indices: number[] = [];
  const grid = (columns: number, rows: number, at: (u: number, v: number) => [Vec3, Vec3]) => {
    const first = positions.length / 3;
    for (let j = 0; j <= rows; j++)
      for (let i = 0; i <= columns; i++) {
        const [p, n] = at(i / columns, j / rows);
        positions.push(...p);
        normals.push(...n);
      }
    for (let j = 0; j < rows; j++)
      for (let i = 0; i < columns; i++) {
        const a = first + j * (columns + 1) + i;
        const b = a + columns + 1;
        indices.push(a, b, a + 1, a + 1, b, b + 1);
      }
  };
  const turn = (u: number): [number, number] => [Math.sin(u * Math.PI * 2), Math.cos(u * Math.PI * 2)];
  const cap = (y: number, radius: number, sign: number) =>
    grid(48, 1, (u, v) => {
      const [s, c] = turn(u);
      const k = sign > 0 ? v : 1 - v;
      return [[s * radius * k, y, c * radius * k], [0, sign, 0]];
    });
  if (kind === 'sphere')
    grid(48, 32, (u, v) => {
      const [s, c] = turn(u);
      const n: Vec3 = [s * Math.sin(v * Math.PI), Math.cos(v * Math.PI), c * Math.sin(v * Math.PI)];
      return [[n[0] * r, n[1] * r, n[2] * r], n];
    });
  else if (kind === 'box')
    for (let axis = 0; axis < 3; axis++)
      for (const sign of [-1, 1]) {
        const half = [r, h / 2, r];
        const [a, b] = [(axis + 1) % 3, (axis + 2) % 3];
        grid(1, 1, (u, v) => {
          const p: [number, number, number] = [0, 0, 0];
          const n: [number, number, number] = [0, 0, 0];
          p[axis] = sign * half[axis];
          p[a] = (u * 2 - 1) * half[a];
          p[b] = (v * 2 - 1) * half[b];
          n[axis] = sign;
          return [p, n];
        });
      }
  else {
    // A cone is a cylinder whose top closes, stopped just short of the tip so that it cannot pierce the cloth.
    const top = kind === 'cone' ? 0.13 : 1;
    const height = kind === 'cone' ? h * (1 - top) : h;
    const slant = Math.hypot(r, h);
    grid(48, 1, (u, v) => {
      const [s, c] = turn(u);
      const radius = kind === 'cone' ? r * (top + v * (1 - top)) : r;
      const n: Vec3 = kind === 'cone' ? [(s * h) / slant, r / slant, (c * h) / slant] : [s, 0, c];
      return [[s * radius, -h / 2 + height * (1 - v), c * radius], n];
    });
    cap(-h / 2 + height, kind === 'cone' ? r * top : r, 1);
    cap(-h / 2, r, -1);
  }
  return { positions: Float32Array.from(positions), normals: Float32Array.from(normals), indices: Uint16Array.from(indices) };
}
