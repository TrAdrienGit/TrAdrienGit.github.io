import { describe, expect, it } from 'vitest';
import { random } from '../../../demos/_kit/random';
import { BLANK, BORDER, CHUNK, column, getParameter, noise, spreadPass, spreadStart, TEXT_ID, World } from '../../../demos/roblox-game-dump/world';

const generated = (seed: number) => {
  const world = new World(seed);
  for (const c of world.missing(0, 0)) world.generate(...c);
  return world;
};

describe('port of managerGeneration', () => {
  it('has Perlin noise null on lattice points and repeating every 256', () => {
    expect(noise(3, 7, 1)).toBeCloseTo(0);
    expect(noise(0.3, 1.7, 0.5)).toBeCloseTo(noise(256.3, 1.7, 0.5));
  });

  it('draws the parameters in the ranges of getParameter', () => {
    const { parameters: p } = getParameter(0);
    expect(p.height.ax).toBeGreaterThanOrEqual(1);
    expect(p.height.ax).toBeLessThanOrEqual(4);
    expect(p.height.fz).toBeLessThanOrEqual(0.5 / 3);
    expect(p.biome.phase.every((v) => v >= 0 && v <= 0.01)).toBe(true);
  });

  it('creates the 113 chunks of the disc of radius 6, once', () => {
    const world = generated(0);
    expect(world.chunks.size).toBe(113);
    expect(world.missing(0, 0)).toHaveLength(0);
    expect(world.missing(1, 0)).toHaveLength(13);
  });

  it('stacks one cube per level with the biome of the column', () => {
    const world = generated(0);
    const chunk = world.chunks.get('1/-2')!;
    const c = column(20 + 3, -40 + 4, world.parameters);
    expect([chunk.biome[3 * CHUNK + 4], chunk.top[3 * CHUNK + 4]]).toEqual([c.id, c.top]);
    expect(chunk.cubes).toBe(chunk.top.reduce((sum, top) => sum + top + 1, 0));
    expect(chunk.biome.every((id) => id >= 0 && id <= 6)).toBe(true);
  });

  it('generates nothing outside the border', () => {
    const world = new World(0);
    expect(world.generate(BORDER, 0)).toBeNull();
    expect(world.generate(-BORDER, 0)).not.toBeNull();
  });
});

describe('port of spreadBiome', () => {
  const run = (chance: number) => {
    const state = spreadStart(generated(0), 0);
    const rng = random(2);
    for (let k = 0; k < 400 && !state.stuck && state.blank; k++) spreadPass(state, chance, rng);
    return state;
  };

  it('ends up stuck with blank columns, since nothing spreads west inside a chunk', () => {
    const state = run(60);
    expect(state.stuck).toBe(true);
    expect(state.blank).toBeGreaterThan(0);
    expect(spreadPass(state, 100, random(3))).toBe(0);
  });

  it('turns ids into names when it crosses a chunk', () => {
    const state = run(60);
    expect(state.text).toBeGreaterThan(0);
    expect([...state.chunks.values()].some((c) => c.id.some((id) => id >= TEXT_ID))).toBe(true);
  });

  it('colours nothing with a chance of zero', () => {
    const state = spreadStart(generated(0), 0);
    const before = state.blank;
    expect(spreadPass(state, 0, random(1))).toBe(0);
    expect(state.blank).toBe(before);
    expect(before).toBeGreaterThan(0);
    expect(state.chunks.values().next().value!.id[0]).toBeGreaterThanOrEqual(BLANK);
  });
});
