import { describe, expect, it } from 'vitest';
import { Cloth, pushOut, type Collider } from '@/bll/cloth/engine';

const hanging = () => {
  const cloth = new Cloth({ columns: 12, rows: 10, width: 4, height: 3, place: (u, v) => [(u - 0.5) * 4, -v * 3, 0] });
  for (let x = 0; x < cloth.columns; x++) cloth.pin(cloth.index(x, 0));
  return cloth;
};
const run = (cloth: Cloth, seconds: number) => {
  for (let t = 0; t < seconds; t += 1 / 60) cloth.step(1 / 60);
};
const at = (cloth: Cloth, i: number) => [...cloth.positions.subarray(i * 3, i * 3 + 3)];

describe('cloth', () => {
  it('keeps pinned points in place and barely stretches under its own weight', () => {
    const cloth = hanging();
    run(cloth, 4);
    expect(at(cloth, 0).map((v) => v + 0)).toEqual([-2, 0, 0]);
    const bottom = at(cloth, cloth.index(5, 9))[1];
    expect(bottom).toBeLessThan(-2.99);
    expect(bottom).toBeGreaterThan(-3.15);
  });

  it('stays finite in a strong wind and moves with it', () => {
    const cloth = hanging();
    cloth.wind = { direction: [0, 0, 1], strength: 60, frequency: 0.5 };
    run(cloth, 6);
    expect(cloth.positions.every(Number.isFinite)).toBe(true);
    expect(at(cloth, cloth.index(5, 9))[2]).toBeGreaterThan(0.2);
  });

  it('does not move without gravity nor wind', () => {
    const cloth = hanging();
    cloth.gravityOn = false;
    const before = at(cloth, 60);
    run(cloth, 1);
    at(cloth, 60).forEach((v, c) => expect(v).toBeCloseTo(before[c], 4));
  });

  it('follows the hand, then falls back when released', () => {
    const cloth = hanging();
    run(cloth, 1);
    const picked = cloth.pick([0, -2, 10], [0, 0, -1], 1);
    expect(picked).toBeGreaterThan(-1);
    cloth.grabAt(picked, 0.6);
    cloth.moveGrab([0, -1.5, 1.2]);
    run(cloth, 1);
    expect(at(cloth, picked)[2]).toBeGreaterThan(0.8);
    cloth.release();
    run(cloth, 5);
    expect(Math.abs(at(cloth, picked)[2])).toBeLessThan(0.3);
  });

  it('lies on an object instead of going through it', () => {
    const cloth = new Cloth({
      columns: 20, rows: 20, width: 4, height: 4, floor: -5, place: (u, v) => [(u - 0.5) * 4, 1.5, (v - 0.5) * 4],
    });
    cloth.colliders = [{ kind: 'sphere', center: [0, 0, 0], radius: 1 }];
    run(cloth, 3);
    let deepest = Infinity;
    for (let i = 0; i < cloth.count; i++) deepest = Math.min(deepest, Math.hypot(...(at(cloth, i) as [number, number, number])));
    expect(deepest).toBeGreaterThan(0.99);
  });

  it('misses the cloth when aiming beside it', () => expect(hanging().pick([9, 0, 10], [0, 0, -1], 1)).toBe(-1));
});

describe('collision shapes', () => {
  const shapes: Collider[] = [
    { kind: 'sphere', center: [1, 0, 0], radius: 1 },
    { kind: 'box', center: [1, 0, 0], size: [2, 2, 2] },
    { kind: 'cylinder', center: [1, 0, 0], radius: 1, height: 2 },
    { kind: 'cone', center: [1, 0, 0], radius: 1, height: 2 },
  ];
  it.each(shapes)('$kind pushes an inside point out, once', (shape) => {
    const inside = [1.2, -0.3, 0.1] as const;
    const out = pushOut(shape, ...inside)!;
    expect(out).not.toBeNull();
    const moved = inside.map((v, c) => v + out[c]) as [number, number, number];
    const again = pushOut(shape, ...moved);
    expect(again === null || Math.hypot(...again) < 1e-6).toBe(true);
    expect(pushOut(shape, 5, 5, 5)).toBeNull();
  });
});
