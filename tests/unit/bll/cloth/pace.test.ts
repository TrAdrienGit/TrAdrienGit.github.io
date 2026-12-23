import { expect, test } from 'vitest';
import { pacer } from '@/bll/cloth/pace';

const run = (next: (cost: number) => number, cost: number, times = 24) => Array.from({ length: times }, () => next(cost)).at(-1);

test('a fast device keeps every substep, even with a few pauses', () => {
  const next = pacer(6);
  expect(run(next, 3, 20)).toBe(6);
  expect(run(next, 80, 4)).toBe(6);
});

test('a slow device gets fewer substeps, never less than three', () => {
  const next = pacer(6);
  expect(run(next, 9)).toBe(4);
  expect(run(next, 40)).toBe(3);
  expect(run(next, 40)).toBe(3);
  expect(run(next, 1)).toBe(3);
});
