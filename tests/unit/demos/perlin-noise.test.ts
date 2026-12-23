import { describe, expect, it } from 'vitest';
import { generationDataSet, heightMap, linspace, noise2D, PyRandom, segment, sinInterpolation, wrapIndex } from '../../../demos/perlin-noise/noise';

// Reference values printed by the functions of PerlinNoise.py itself, run with CPython 3.13.
const POINTS: [number, number][] = [[-40, -40], [-13.7, 22.2], [0, 0], [39.19, 7.3], [10, -10], [3.3333333333333335, 1]];
const REFERENCE = [
  {
    seed: 1000, amplitude: 5, length: 2002, total: -1445,
    head: [5, 4, 5, 4, 3, 2, 1, 2, 1, 0, 1, 0, 1, 0, 1, 2, 1, 0, -1, 0, 1, 0, 1, 2], tail: [1, 2, 3, 4, 3, 4],
    heights: [
      [2.5, 3.6275241032618704, 3.5, 3.645100561458449, 2.9999999999995453, 3.4695842657972875],
      [1.75, 2.017091382613319, 2.25, 1.618911660022511, 1.9999999999997726, 2.166174197435431],
      [1.8333333333333335, 2.219491404353937, 3.1666666666666665, 1.8502803382446669, 2.666666666666515, 2.9698675478213863],
      [1.625, 2.160923601325092, 2.625, 1.131173007969382, 2.4999999999998863, 2.3524006608660395],
    ],
  },
  {
    seed: 42, amplitude: 8, length: 2002, total: 4117,
    head: [8, 7, 6, 7, 6, 5, 4, 5, 4, 5, 6, 7, 6, 7, 6, 5, 4, 3, 2, 3, 4, 3, 4, 3], tail: [6, 7, 8, 7, 8, 7],
    heights: [
      [4.5, 3.5979644877390635, 3.5, 2.6491422592382845, 3.5000000000004547, 3.4695842657972875],
      [4.25, 4.65302460219322, 4.25, 3.5362604752436395, 4.250000000000227, 4.178410068361857],
      [4.166666666666666, 4.69602236641909, 4.5, 3.274290676131113, 4.166666666666818, 4.311358128439004],
      [4.375, 4.518321822873957, 4.625, 3.2122552528124526, 4.125000000000114, 4.358518596329253],
    ],
  },
];

describe('port of PerlinNoise.py', () => {
  it.each(REFERENCE)('gives the same list and heights as the script, seed $seed', (ref) => {
    const data = generationDataSet(ref.seed, 2000, ref.amplitude);
    expect(data).toHaveLength(ref.length);
    expect(data.slice(0, 24)).toEqual(ref.head);
    expect(data.slice(-6)).toEqual(ref.tail);
    expect(data.reduce((a, b) => a + b, 0)).toBe(ref.total);
    ref.heights.forEach((expected, k) => POINTS.forEach(([x, y], i) => expect(noise2D(x, y, k + 1, data)).toBeCloseTo(expected[i], 9)));
  });

  it('walks by steps of one inside the interval and ends next to its start', () => {
    const data = generationDataSet(7, 500, 3);
    expect(data.length).toBeGreaterThan(500);
    data.slice(1).forEach((v, i) => expect(Math.abs(v - data[i])).toBe(1));
    expect(Math.max(...data.map(Math.abs))).toBeLessThanOrEqual(3);
    expect(Math.abs(data.at(-1)! - data[0])).toBe(1);
  });

  it('joins two points with a sine arc that goes through both', () => {
    expect(sinInterpolation(0, [0, 2], [10, 6])).toBeCloseTo(2);
    expect(sinInterpolation(5, [0, 2], [10, 6])).toBeCloseTo(4);
    expect(sinInterpolation(10, [0, 2], [10, 6])).toBeCloseTo(6);
    expect(sinInterpolation(3, [0, 4], [10, 4])).toBe(4);
  });

  it('wraps indices around the list, negative ones included', () => {
    expect(wrapIndex(2005.9, 2002)).toBe(3);
    expect(wrapIndex(-2, 2002)).toBe(2000);
    expect(segment(-5, 20, 1, [1, 2, 3]).p1).toEqual([-20, 3]);
  });

  it('builds the grid with the height of x[i], y[j]', () => {
    const data = generationDataSet(1000, 2000, 5);
    const grid = heightMap(data, 3, 20, 40, 11);
    const axis = linspace(-40, 40, 11);
    expect(grid[3 * 11 + 8]).toBeCloseTo(noise2D(axis[3], axis[8], 3, data), 5);
  });

  it('draws the same words as CPython for the same seed', () => {
    const rng = new PyRandom(1000);
    expect(Array.from({ length: 5 }, () => rng.randrange(0, 1000000))).toEqual([815117, 449815, 702363, 797306, 103955]);
  });
});
