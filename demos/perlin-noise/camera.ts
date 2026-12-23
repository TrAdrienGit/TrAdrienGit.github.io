/** Orbiting camera of the terrain: a square of side 2 on the ground plane, y up. Plain numbers, no WebGL. */
export type Vec3 = [number, number, number];

export interface View {
  /** Column-major view-projection matrix. */
  matrix: Float32Array;
  eye: Vec3;
}

const FOV = 0.42;

const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/**
 * pitch = PI / 2 looks straight down. The distance is the smallest one that keeps the whole block in the picture,
 * whatever its shape, and the picture is then centred vertically.
 */
export function view(yaw: number, pitch: number, aspect: number, low: number, high: number, zoom = 1): View {
  const forward: Vec3 = [-Math.sin(yaw) * Math.cos(pitch), -Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch)];
  const right: Vec3 = [Math.cos(yaw), 0, -Math.sin(yaw)];
  const up: Vec3 = [
    right[1] * forward[2] - right[2] * forward[1],
    right[2] * forward[0] - right[0] * forward[2],
    right[0] * forward[1] - right[1] * forward[0],
  ];
  const ty = Math.tan(FOV / 2);
  const tx = ty * aspect;
  const corners: Vec3[] = [];
  for (const x of [-1, 1]) for (const y of [low, high]) for (const z of [-1, 1]) corners.push([x, y, z]);
  const middle: Vec3 = [0, (low + high) / 2, 0];
  let distance = 0;
  for (const c of corners) {
    const p: Vec3 = [c[0] - middle[0], c[1] - middle[1], c[2] - middle[2]];
    const depth = dot(p, forward);
    distance = Math.max(distance, Math.abs(dot(p, right)) / tx - depth, Math.abs(dot(p, up)) / ty - depth);
  }
  distance *= 0.99 * zoom;
  const eye: Vec3 = [middle[0] - forward[0] * distance, middle[1] - forward[1] * distance, middle[2] - forward[2] * distance];
  const ys = corners.map((c) => {
    const p: Vec3 = [c[0] - eye[0], c[1] - eye[1], c[2] - eye[2]];
    return dot(p, up) / (dot(p, forward) * ty);
  });
  const shift = (Math.max(...ys) + Math.min(...ys)) / 2;

  const near = 0.1;
  const far = distance + 6;
  const a = (far + near) / (far - near);
  const b = (-2 * far * near) / (far - near);
  // Rows of the view matrix, then the perspective applied to them.
  const rows = [right, up, forward].map((axis) => [axis[0], axis[1], axis[2], -dot(axis, eye)]);
  const matrix = new Float32Array(16);
  for (let col = 0; col < 4; col++) {
    const w = rows[2][col];
    matrix[col * 4] = rows[0][col] / tx;
    matrix[col * 4 + 1] = rows[1][col] / ty - shift * w;
    matrix[col * 4 + 2] = a * w + (col === 3 ? b : 0);
    matrix[col * 4 + 3] = w;
  }
  return { matrix, eye };
}

/** Normalised device coordinates and depth of a point. */
export function project(v: View, x: number, y: number, z: number): Vec3 {
  const m = v.matrix;
  const w = m[3] * x + m[7] * y + m[11] * z + m[15];
  return [(m[0] * x + m[4] * y + m[8] * z + m[12]) / w, (m[1] * x + m[5] * y + m[9] * z + m[13]) / w, w];
}
