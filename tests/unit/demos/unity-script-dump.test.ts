import { describe, expect, it } from 'vitest';
import { DEFAULTS, generate, Kind } from '../../../demos/unity-script-dump/generator';

const seeds = Array.from({ length: 300 }, (_, i) => i + 1);
const runs = seeds.map((seed) => ({ seed, ...generate({ seed, ...DEFAULTS }) }));

describe('port of LevelGenerator.cs', () => {
  it('gives the same plan for the same seed', () => {
    expect(generate({ seed: 12, ...DEFAULTS })).toEqual(generate({ seed: 12, ...DEFAULTS }));
  });

  it('builds a grid of rooms times size, plus a border that is removed', () => {
    const r = generate({ seed: 1, ...DEFAULTS });
    expect([r.width, r.height]).toEqual([17, 17]);
    expect(r.steps[1].tiles.filter(Boolean)).toHaveLength(15 * 15);
  });

  it('keeps destroyed tiles until the end of the frame, then drops them', () => {
    const r = runs.find((run) => run.status === 'valid')!;
    const before = r.steps.findLast((s) => s.built === 0)!;
    const after = r.steps.at(-1)!;
    expect(before.tiles.some((t) => t?.destroyed)).toBe(true);
    expect(after.tiles.some((t) => t?.destroyed)).toBe(false);
  });

  it('only removes rooms of the first column or the first row', () => {
    for (const run of runs.slice(0, 40)) {
      const ghosts = run.steps.findLast((s) => s.built === 0)!.tiles.filter((t) => t?.destroyed);
      expect(ghosts.length).toBeGreaterThan(0);
      for (const t of ghosts) expect(t!.i <= DEFAULTS.size || t!.j <= DEFAULTS.size).toBe(true);
    }
  });

  it('ends with every tile reached when the plan is valid', () => {
    for (const run of runs.filter((r) => r.status === 'valid')) {
      const last = run.steps.at(-1)!;
      expect(last.tiles.every((t) => !t || t.mark)).toBe(true);
      expect(last.tiles.some((t) => t?.entry && t.kind === Kind.Entrance)).toBe(true);
    }
  });

  it('can add a door after a failed check, and can loop without an entrance door', () => {
    const repaired = runs.filter((r) => r.status === 'valid' && r.addedDoors > 0);
    expect(repaired.length).toBeGreaterThan(0);
    expect(repaired[0].steps.some((s) => s.note.type === 'unreachable')).toBe(true);
    const loop = generate({ seed: 8, columns: 3, rows: 3, size: 4 });
    expect(loop.status).toBe('loop');
    expect(loop.steps.some((s) => s.note.type === 'noEntryDoor')).toBe(true);
    expect(loop.steps.at(-1)!.note.type).toBe('loop');
  });

  it('can fail on a grid that is not square, as the entrance column comes from the row count', () => {
    const results = seeds.slice(0, 30).map((seed) => generate({ seed, columns: 2, rows: 8, size: 3 }));
    expect(results.some((r) => r.status === 'crash')).toBe(true);
  });
});
