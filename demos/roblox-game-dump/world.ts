/**
 * Port of the two Luau files. `managerGeneration` runs on the server: chunks of 20 x 20 columns are created in a disc
 * around the players, with a biome from three sines plus Perlin noise and a stack of cubes. `spreadBiome` is kept
 * aside in the repository: nothing calls it. Roblox's Random is replaced by a seeded generator of the same ranges.
 */
import { random } from '../_kit/random';

export const CHUNK = 20;
export const BORDER = 100;
export const RADIUS = 6;

/** availableBiome, by id from 0; "blank" is -1. */
export const BIOMES = ['neige', 'forest', 'plain', 'lac', 'desert', 'basalt', 'montagne'] as const;

// Perlin noise, after Ken Perlin's reference, as transcribed in the file.
const PERMUTATION = [
  151, 160, 137, 91, 90, 15, 131, 13, 201, 95, 96, 53, 194, 233, 7, 225, 140, 36, 103, 30, 69, 142, 8, 99, 37, 240, 21, 10, 23,
  190, 6, 148, 247, 120, 234, 75, 0, 26, 197, 62, 94, 252, 219, 203, 117, 35, 11, 32, 57, 177, 33, 88, 237, 149, 56, 87, 174, 20, 125,
  136, 171, 168, 68, 175, 74, 165, 71, 134, 139, 48, 27, 166, 77, 146, 158, 231, 83, 111, 229, 122, 60, 211, 133, 230, 220, 105, 92,
  41, 55, 46, 245, 40, 244, 102, 143, 54, 65, 25, 63, 161, 1, 216, 80, 73, 209, 76, 132, 187, 208, 89, 18, 169, 200, 196, 135, 130,
  116, 188, 159, 86, 164, 100, 109, 198, 173, 186, 3, 64, 52, 217, 226, 250, 124, 123, 5, 202, 38, 147, 118, 126, 255, 82, 85, 212,
  207, 206, 59, 227, 47, 16, 58, 17, 182, 189, 28, 42, 223, 183, 170, 213, 119, 248, 152, 2, 44, 154, 163, 70, 221, 153, 101, 155,
  167, 43, 172, 9, 129, 22, 39, 253, 19, 98, 108, 110, 79, 113, 224, 232, 178, 185, 112, 104, 218, 246, 97, 228, 251, 34, 242, 193,
  238, 210, 144, 12, 191, 179, 162, 241, 81, 51, 145, 235, 249, 14, 239, 107, 49, 192, 214, 31, 181, 199, 106, 157, 184, 84, 204,
  176, 115, 121, 50, 45, 127, 4, 150, 254, 138, 236, 205, 93, 222, 114, 67, 29, 24, 72, 243, 141, 128, 195, 78, 66, 215, 61, 156, 180,
];
/** self.p, indexed from 1 as in Lua. */
const p = (k: number) => PERMUTATION[(k - 1) & 255];
const fade = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);
const lerp = (t: number, a: number, b: number) => a + t * (b - a);
function grad(hash: number, x: number, y: number, z: number) {
  const h = hash % 16;
  const u = h < 8 ? x : y;
  const v = h < 4 ? y : h === 12 || h === 14 ? x : z;
  return (h % 2 === 0 ? u : -u) + (h % 3 === 0 ? v : -v);
}

export function noise(x: number, y: number, z: number): number {
  const X = Math.floor(x) & 255;
  const Y = Math.floor(y) & 255;
  const Z = Math.floor(z) & 255;
  x -= Math.floor(x);
  y -= Math.floor(y);
  z -= Math.floor(z);
  const u = fade(x);
  const v = fade(y);
  const w = fade(z);
  const A = p(X + 1) + Y;
  const AA = p(A + 1) + Z;
  const AB = p(A + 2) + Z;
  const B = p(X + 2) + Y;
  const BA = p(B + 1) + Z;
  const BB = p(B + 2) + Z;
  // The lines of the far face differ from the reference; they are kept as written.
  return lerp(
    w,
    lerp(v, lerp(u, grad(p(AA + 1), x, y, z), grad(p(BA + 1), x - 1, y, z)), lerp(u, grad(p(AB + 1), x, y - 1, z), grad(p(BB + 1), x - 1, y - 1, z))),
    lerp(v, lerp(u, grad(p(AB + 2), x, y, z - 1), grad(p(BA + 2), x - 1, y, z - 1)), lerp(u, grad(p(AB + 2), x, y - 1, z - 1), grad(p(BB + 2), x - 1, y - 1, z - 1))),
  );
}

export interface Parameters {
  height: { ax: number; az: number; fx: number; fz: number; phase: number[] };
  biome: { amplitude: number; frequency: number; phase: number[] };
}

export interface Chunk {
  cx: number;
  cz: number;
  generator: boolean;
  /** Per column, indexed i * 20 + j (i along X, j along Z): biome id, and height of the top cube. */
  biome: Int8Array;
  top: Uint8Array;
  cubes: number;
}

export function getParameter(seed: number) {
  const rng = random(seed);
  const six = (draw: () => number) => Array.from({ length: 6 }, draw);
  const parameters: Parameters = {
    height: {
      ax: rng.int(1, 4), az: rng.int(1, 4),
      fx: rng.between(0.1, 0.5) / 3, fz: rng.between(0.1, 0.5) / 3,
      phase: six(() => rng.int(0, 20)),
    },
    biome: { amplitude: 1.2, frequency: 0.01, phase: six(() => rng.between(0, 0.01)) },
  };
  return { parameters, rng };
}

/** Biome and cube stack of one column of the world. */
export function column(I: number, J: number, { height, biome }: Parameters): { id: number; top: number } {
  const wave = (f: number, x: number, phase: number) => 3 * Math.sin(f * x + phase) + 3;
  const along = (x: number, first: number) =>
    (biome.amplitude * (wave(biome.frequency, x, biome.phase[first]) + wave(biome.frequency * 2, x, biome.phase[first + 1]) + wave(biome.frequency * 4, x, biome.phase[first + 2]))) / 3;
  const id = Math.max(0, Math.min(6, Math.floor((along(I, 0) + along(J, 3)) / 2 + noise(I / 15, J / 15, 1))));
  const n = noise(I / 10, J / 10, 0.5);
  const hill = (a: number, f: number, x: number, first: number) =>
    a * Math.sin(f * x + height.phase[first]) + (a / 2) * Math.sin(f * x * 2 + height.phase[first + 1]) + (a / 4) * Math.sin(f * x * 4 + height.phase[first + 2]);
  const top = Math.floor(((hill(height.ax, height.fx, I, 0) + hill(height.az, height.fz, J, 3)) / 2) * n * 5);
  return { id, top: Math.max(0, top) };
}

export const key = (cx: number, cz: number) => `${cx}/${cz}`;

export class World {
  readonly parameters: Parameters;
  private rng: ReturnType<typeof random>;
  readonly chunks = new Map<string, Chunk>();

  constructor(seed: number) {
    const set = getParameter(seed);
    this.parameters = set.parameters;
    this.rng = set.rng;
  }

  /** generateNewDataChunk: nothing outside the border. */
  generate(cx: number, cz: number): Chunk | null {
    if (!(-BORDER <= cx && cx < BORDER && -BORDER <= cz && cz < BORDER)) return null;
    const generator = this.rng.int(1, 100) < 20;
    const chunk: Chunk = { cx, cz, generator, biome: new Int8Array(CHUNK * CHUNK), top: new Uint8Array(CHUNK * CHUNK), cubes: 0 };
    for (let i = 0; i < CHUNK; i++)
      for (let j = 0; j < CHUNK; j++) {
        const { id, top } = column(i + cx * CHUNK, j + cz * CHUNK, this.parameters);
        chunk.biome[i * CHUNK + j] = id;
        chunk.top[i * CHUNK + j] = top;
        chunk.cubes += top + 1;
      }
    this.chunks.set(key(cx, cz), chunk);
    return chunk;
  }

  /** The chunks managerMapGeneration would create for a player in this chunk, in its order. */
  missing(px: number, pz: number): [number, number][] {
    const list: [number, number][] = [];
    for (let i = px - RADIUS; i <= px + RADIUS; i++)
      for (let j = pz - RADIUS; j <= pz + RADIUS; j++)
        if (RADIUS ** 2 >= (i - px) ** 2 + (j - pz) ** 2 && !this.chunks.has(key(i, j)) && -BORDER <= i && i < BORDER && -BORDER <= j && j < BORDER)
          list.push([i, j]);
    return list;
  }
}

/** A column that has not been coloured has id 0; a text id (written by mistake across chunks) is stored as 100 + id. */
export const BLANK = 0;
export const TEXT_ID = 100;
/** availableBiome ids the origin draw can pick: all but 0 and "blank". The weights are not in the repository. */
const ORIGINS = [1, 2, 3, 4, 5, 6];

interface Cells {
  cx: number;
  cz: number;
  id: Int16Array;
  /** The "name" field, as a biome id: the spread writes "biome" instead, so it rarely changes. */
  name: Uint8Array;
}

export interface SpreadState {
  chunks: Map<string, Cells>;
  passes: number;
  blank: number;
  text: number;
  /** While blank columns remain but no rule can reach them: the while loop never ends. */
  stuck: boolean;
}

const MID = CHUNK >> 1;

/** generateBiomeOrigin on the generator chunks, every other column left blank. */
export function spreadStart(world: World, seed: number): SpreadState {
  const rng = random(seed + 1);
  const chunks = new Map<string, Cells>();
  for (const [k, c] of world.chunks) {
    const origin = c.generator ? rng.pick(ORIGINS) : BLANK;
    chunks.set(k, { cx: c.cx, cz: c.cz, id: new Int16Array(CHUNK * CHUNK).fill(origin), name: new Uint8Array(CHUNK * CHUNK).fill(origin) });
  }
  const state: SpreadState = { chunks, passes: 0, blank: 0, text: 0, stuck: false };
  count(state);
  return state;
}

/** The cross-chunk targets of the code: one column of the neighbouring chunk. West uses Z + 1, as written. */
const ACROSS = [
  { dx: 1, dz: 0, at: MID },
  { dx: -1, dz: 0, at: (CHUNK - 1) * CHUNK + MID },
  { dx: 0, dz: 1, at: MID * CHUNK },
  { dx: 0, dz: 1, at: MID * CHUNK + CHUNK - 1 },
];

/** Where a coloured column at (i, j) can write, per direction N, S, E, W. */
function target(state: SpreadState, chunk: Cells, i: number, j: number, direction: number) {
  const inside = direction === 0 ? i + 1 < CHUNK : direction === 1 ? i > 0 : direction === 2 ? j + 1 < CHUNK : j > 0;
  if (inside) {
    const at = i * CHUNK + j + (direction === 0 ? CHUNK : direction === 1 ? -CHUNK : direction === 2 ? 1 : -1);
    return { cells: chunk, at, across: false };
  }
  const { dx, dz, at } = ACROSS[direction];
  const cells = state.chunks.get(key(chunk.cx + dx, chunk.cz + dz));
  return cells ? { cells, at, across: true } : null;
}

function count(state: SpreadState) {
  state.blank = state.text = 0;
  for (const c of state.chunks.values())
    for (const id of c.id) {
      if (id === BLANK) state.blank++;
      else if (id >= TEXT_ID) state.text++;
    }
  let open = false;
  search: for (const c of state.chunks.values())
    for (let i = 0; i < CHUNK; i++)
      for (let j = 0; j < CHUNK; j++) {
        if (c.id[i * CHUNK + j] === BLANK) continue;
        for (let d = 0; d < 4; d++) {
          const t = target(state, c, i, j, d);
          // West inside a chunk writes into the cube map: it never colours anything.
          if (t && !(d === 3 && !t.across) && t.cells.id[t.at] === BLANK) {
            open = true;
            break search;
          }
        }
      }
  state.stuck = state.blank > 0 && !open;
}

/** One turn of the `while flag_spread` loop. chance is chanceSpread, absent from the repository. */
export function spreadPass(state: SpreadState, chance: number, rng: ReturnType<typeof random>): number {
  let coloured = 0;
  for (const chunk of state.chunks.values())
    for (let i = 0; i < CHUNK; i++)
      for (let j = 0; j < CHUNK; j++) {
        const id = chunk.id[i * CHUNK + j];
        if (id === BLANK) continue;
        const name = chunk.name[i * CHUNK + j];
        for (let d = 0; d < 4; d++) {
          const t = target(state, chunk, i, j, d);
          if (!t || t.cells.id[t.at] !== BLANK) continue;
          // NextInteger(0, 100) north and across chunks, NextInteger(1, 100) elsewhere.
          const roll = rng.int(t.across || d === 0 ? 0 : 1, 100);
          if (roll >= chance || (d === 3 && !t.across)) continue;
          // Across chunks the id is written twice, the second time with the name.
          t.cells.id[t.at] = t.across ? TEXT_ID + name : id;
          coloured++;
        }
      }
  state.passes++;
  count(state);
  return coloured;
}
