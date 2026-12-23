import { describe, expect, it } from 'vitest';
import { combinations, round2, search } from '../../../demos/sum-combination-finder/search';

describe('sum_combination_finder', () => {
  it('builds every combination, smallest sizes first, like itertools', () => {
    expect(combinations(3)).toEqual([[], [0], [1], [2], [0, 1], [0, 2], [1, 2], [0, 1, 2]]);
    expect(combinations(9)).toHaveLength(512);
  });

  it('stops at the same try as the Python script', () => {
    const result = search([250.0, 2569.7, 241.84, 259.92, 25.3, 689.42, 2751.24, 4853, 45.26], 8364.22);
    expect(result.tries).toBe(382);
    expect(result.combos[result.found].map((i) => result.numbers[i])).toEqual([25.3, 689.42, 2751.24, 4853, 45.26]);
  });

  it('tries everything when nothing matches', () => {
    const result = search([18.5, 42, 7.25, 63.4, 29.1, 11.35, 35.9, 54.75, 23, 8.6], 100);
    expect(result.found).toBe(-1);
    expect(result.tries).toBe(1024);
  });

  it('matches the empty combination for a target of zero', () => {
    expect(search([1, 2], 0).tries).toBe(1);
  });

  it('rounds sums to two decimals like Python', () => {
    expect(round2(0.1 + 0.2)).toBe(0.3);
    expect(round2(0.125)).toBe(0.12);
    expect(round2(0.375)).toBe(0.38);
    expect(round2(2.675)).toBe(2.67);
  });
});
