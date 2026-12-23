/**
 * Faithful port of PerlinNoise.py: a random walk of integers, joined by sine arcs, several periods averaged, then one
 * profile along x and one along y averaged into a height. Python's generator (MT19937) is ported too, so that the same
 * seed gives the same terrain as the script.
 */

/** random.seed(n), random.getrandbits and random.randrange of CPython, for a non-negative 32-bit seed. */
export class PyRandom {
  private mt = new Uint32Array(624);
  private index = 624;

  constructor(seed: number) {
    const mt = this.mt;
    mt[0] = 19650218;
    for (let i = 1; i < 624; i++) mt[i] = Math.imul(1812433253, mt[i - 1] ^ (mt[i - 1] >>> 30)) + i;
    // init_by_array with a key of one word.
    let i = 1;
    for (let k = 624; k; k--) {
      mt[i] = (mt[i] ^ Math.imul(mt[i - 1] ^ (mt[i - 1] >>> 30), 1664525)) + (seed >>> 0);
      if (++i >= 624) {
        mt[0] = mt[623];
        i = 1;
      }
    }
    for (let k = 623; k; k--) {
      mt[i] = (mt[i] ^ Math.imul(mt[i - 1] ^ (mt[i - 1] >>> 30), 1566083941)) - i;
      if (++i >= 624) {
        mt[0] = mt[623];
        i = 1;
      }
    }
    mt[0] = 0x80000000;
  }

  private word(): number {
    const mt = this.mt;
    if (this.index >= 624) {
      for (let i = 0; i < 624; i++) {
        const y = (mt[i] & 0x80000000) | (mt[(i + 1) % 624] & 0x7fffffff);
        mt[i] = mt[(i + 397) % 624] ^ (y >>> 1) ^ (y & 1 ? 0x9908b0df : 0);
      }
      this.index = 0;
    }
    let y = mt[this.index++];
    y ^= y >>> 11;
    y ^= (y << 7) & 0x9d2c5680;
    y ^= (y << 15) & 0xefc60000;
    return (y ^ (y >>> 18)) >>> 0;
  }

  /** random.randrange(start, stop) */
  randrange(start: number, stop: number): number {
    const n = stop - start;
    const bits = 32 - Math.clz32(n);
    let r = this.word() >>> (32 - bits);
    while (r >= n) r = this.word() >>> (32 - bits);
    return start + r;
  }
}

/** generation_data_set: steps of one, bounded, until the end can be joined back to the start. */
export function generationDataSet(seed: number, nbPoints: number, interval: number): number[] {
  const rng = new PyRandom(seed);
  const values = [rng.randrange(interval, interval + 1)];
  const first = values[0];
  let last = first;
  while (values.length <= nbPoints || (last !== first + 1 && last !== first - 1)) {
    let value = 0;
    if (last >= interval) value = interval - 1;
    else if (last <= -interval) value = -interval + 1;
    else {
      while (value === 0) value = rng.randrange(-1, 2);
      value += last;
    }
    values.push(value);
    last = value;
  }
  return values;
}

export type Point = [x: number, y: number];

export function sinInterpolation(x: number, p1: Point, p2: Point): number {
  if (p1[1] === p2[1]) return p1[1];
  const amplitude = (p2[1] - p1[1]) / 2;
  const frequency = 1 / (2 * (p2[0] - p1[0]));
  const offset = (p2[1] + p1[1]) / 2;
  const inAsin = Math.max(-1, Math.min(1, (p2[1] - offset) / amplitude));
  const rho = Math.asin(inAsin) - 2 * Math.PI * frequency * p2[0];
  return amplitude * Math.sin(2 * Math.PI * frequency * x + rho) + offset;
}

/** Index in the list: int() then wrapped around, as get_Y_data_set does. */
export function wrapIndex(x: number, length: number): number {
  const i = Math.trunc(x) % length;
  return i < 0 ? i + length : i;
}

/** Distance between two points of an octave: decoupe, then decoupe / (2 * octave - 2). */
export const fractionOf = (decoupe: number, octave: number) => (octave === 1 ? decoupe : decoupe / (octave * 2 - 2));

export interface Segment {
  fraction: number;
  p1: Point;
  p2: Point;
  i1: number;
  i2: number;
  value: number;
}

/** perlin_noise_1D, with the two points it used. */
export function segment(x: number, decoupe: number, octave: number, data: readonly number[]): Segment {
  const fraction = fractionOf(decoupe, octave);
  let low: number;
  let high: number;
  if (x >= 0) {
    low = fraction * Math.floor(x / fraction);
    high = low + fraction;
  } else {
    high = fraction * (Math.floor(x / fraction) + 1);
    low = high - fraction;
  }
  const i1 = wrapIndex(low / fraction, data.length);
  const i2 = wrapIndex(high / fraction, data.length);
  const p1: Point = [low, data[i1]];
  const p2: Point = [high, data[i2]];
  return { fraction, p1, p2, i1, i2, value: sinInterpolation(x, p1, p2) };
}

/** perlin_noise_1D_multi_octave: the plain mean of the octaves, all with the same amplitude. */
export function noise1D(x: number, decoupe: number, octaves: number, data: readonly number[]): number {
  let sum = 0;
  for (let octave = 1; octave <= octaves; octave++) sum += segment(x, decoupe, octave, data).value;
  return sum / octaves;
}

/** The second profile reads the same list further away. */
export const shiftY = (y: number, decoupe: number) => y + 4213 * decoupe;

/** perlin_noise_2D_multi_octave. The script fixes decoupe at 20. */
export function noise2D(x: number, y: number, octaves: number, data: readonly number[], decoupe = 20): number {
  return (noise1D(x, decoupe, octaves, data) + noise1D(shiftY(y, decoupe), decoupe, octaves, data)) / 2;
}

/** np.linspace */
export const linspace = (from: number, to: number, count: number) => Array.from({ length: count }, (_, i) => from + ((to - from) * i) / (count - 1));

/** The 100 x 100 grid of the script: z[i * count + j] is the height at x[i], y[j]. */
export function heightMap(data: readonly number[], octaves: number, decoupe: number, extent: number, count = 100): Float32Array {
  const axis = linspace(-extent, extent, count);
  const alongX = axis.map((x) => noise1D(x, decoupe, octaves, data));
  const alongY = axis.map((y) => noise1D(shiftY(y, decoupe), decoupe, octaves, data));
  const z = new Float32Array(count * count);
  for (let i = 0; i < count; i++) for (let j = 0; j < count; j++) z[i * count + j] = (alongX[i] + alongY[j]) / 2;
  return z;
}
