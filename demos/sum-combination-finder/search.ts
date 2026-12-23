/**
 * Port of sum_combinaison_finder.py: every combination is first built (itertools.combinations,
 * smallest sizes first), then they are summed one by one until a sum rounded to two decimals
 * equals the target.
 */

/** Python's round(x, 2): rounds the exact binary value, ties to even. */
export function round2(value: number): number {
  const scaled = value * 8;
  // The only exact ties at two decimals are odd multiples of 0.125.
  if (Number.isInteger(scaled) && scaled % 2 !== 0) {
    const low = Math.floor(value * 100);
    return (low % 2 === 0 ? low : low + 1) / 100;
  }
  return Number(value.toFixed(2));
}

/** Indexes of each combination, in the order of itertools.combinations for L from 0 to n. */
export function combinations(count: number): number[][] {
  const all: number[][] = [];
  for (let size = 0; size <= count; size++) {
    const picked = Array.from({ length: size }, (_, i) => i);
    for (;;) {
      all.push([...picked]);
      let i = size - 1;
      while (i >= 0 && picked[i] === i + count - size) i--;
      if (i < 0) break;
      picked[i]++;
      for (let j = i + 1; j < size; j++) picked[j] = picked[j - 1] + 1;
    }
  }
  return all;
}

export function summation(numbers: readonly number[], indexes: readonly number[]): number {
  let total = 0;
  for (const i of indexes) total += numbers[i];
  return round2(total);
}

export interface Search {
  numbers: number[];
  target: number;
  combos: number[][];
  sums: number[];
  /** Position of the first combination that matches, or -1. The script stops there. */
  found: number;
  /** Number of combinations the script sums before it stops. */
  tries: number;
}

export function search(numbers: readonly number[], target: number): Search {
  const combos = combinations(numbers.length);
  const sums = combos.map((c) => summation(numbers, c));
  const found = sums.indexOf(target);
  return { numbers: [...numbers], target, combos, sums, found, tries: found < 0 ? combos.length : found + 1 };
}
