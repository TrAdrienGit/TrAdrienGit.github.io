import { describe, expect, it } from 'vitest';
import { player } from '../../../demos/level-up/data';
import { averages, axis, kda, select, toCsv, trend } from '../../../demos/level-up/stats';

describe('Level.Up demo', () => {
  it('gives the same games for the same name, and other games for another name', () => {
    expect(player('Kestrel', 'Korea').games).toEqual(player('kestrel', 'Korea').games);
    expect(player('Kestrel', 'Korea').games).not.toEqual(player('Orage', 'Korea').games);
  });

  it('filters by queue and champion together', () => {
    const { games } = player('Kestrel', 'Korea');
    const champion = games.find((g) => g.ranked)!.champion;
    const kept = select(games, { ranked: true, champion });
    expect(kept.length).toBeGreaterThan(0);
    expect(kept.every((g) => g.ranked && g.champion === champion)).toBe(true);
  });

  it('never divides by zero', () => {
    expect(kda({ kills: 4, deaths: 0, assists: 6 })).toBe(10);
    expect(averages([])).toMatchObject({ winrate: 0, kda: 0 });
  });

  it('finds the trend of a series, and none under three values', () => {
    expect(trend([1, 2, 3, 4])).toEqual({ start: 1, end: 4 });
    expect(trend([1, 2])).toBeNull();
  });

  it('rounds the axis up to a readable value', () => {
    expect(axis(100)).toEqual({ max: 100, steps: [0, 25, 50, 75, 100] });
    expect(axis(8.4).max).toBe(10);
  });

  it('exports one line per game', () => {
    const { games } = player('Kestrel', 'Korea');
    const lines = toCsv(games).trim().split('\n');
    expect(lines).toHaveLength(games.length + 1);
    expect(new Set(lines.map((l) => l.split(',').length))).toEqual(new Set([14]));
  });
});
