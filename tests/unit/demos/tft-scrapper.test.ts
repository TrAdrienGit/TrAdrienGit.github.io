import { describe, expect, it } from 'vitest';
import { run, type Options } from '../../../demos/tft-scrapper/run';
import { convertAugment, convertRegion, extractJson, formatFloat, means, OPEN, CLOSE, toCsv, type Match } from '../../../demos/tft-scrapper/scraper';

const options: Options = { region: 'All', players: 3, games: 4, changes: {}, separator: '.' };
const match = (placement: string, ...augments: (string | null)[]): Match => ({ id: 'x', region: 'euw', patch: '1', augments, placement });
const last = (changes: Options['changes']) => run({ ...options, changes }).at(-1)!;

describe('TFT augment scraper', () => {
  it('cuts the JSON out of the page between the two delimiters', () => {
    expect(extractJson(`<html>${OPEN}{"a":1}${CLOSE}`)).toBe('{"a":1}');
    expect(extractJson('<html>nothing</html>')).toBe('<html>nothing</html>');
  });

  it('converts region and augment names', () => {
    expect(convertRegion('euw1')).toBe('euw');
    expect(convertRegion('zz')).toBe('zz');
    expect(convertAugment('TFT9_Augment_Jeweled')).toBe('Jeweled');
    expect(() => convertAugment('TFT9_Boon_Jeweled')).toThrow(RangeError);
  });

  it('writes the average placement like a .NET float', () => {
    const rows = means([match('1', 'A_Augment_One', 'A_Augment_One'), match('4', 'A_Augment_One', null), match('8', 'A_Augment_One', 'A_Augment_Two')]);
    expect(rows.map((r) => [r.name, r.games])).toEqual([['One', 3], ['Two', 1]]);
    expect(toCsv(rows)).toBe('Augment name;Average placement\r\nOne;4.3333335\r\nTwo;8\r\n');
    expect(formatFloat(Math.fround(9 / 2), ',')).toBe('4,5');
  });

  it('runs from the leaderboard to the file', () => {
    const steps = run(options);
    expect(steps.filter((s) => s.kind === 'profile')).toHaveLength(3);
    expect(steps.filter((s) => s.kind === 'match')).toHaveLength(12);
    expect(last({}).kind).toBe('csv');
  });

  it('keeps only the players of the chosen region', () => {
    const players = run({ ...options, region: 'KR', players: 8 }).flatMap((s) => (s.kind === 'player' ? [s.player.region] : []));
    expect(players).toEqual(['kr', 'kr']);
  });

  it('fails the way the program does when the page changes', () => {
    expect(last({ newAttribute: true })).toMatchObject({ kind: 'crash', where: 'leaderboard' });
    expect(last({ extraScript: true })).toMatchObject({ kind: 'crash', where: 'leaderboard' });
    expect(last({ newNaming: true })).toMatchObject({ kind: 'crash', where: 'csv' });
    const renamed = run({ ...options, changes: { renamedKey: true } });
    expect(renamed.filter((s) => s.kind === 'nogames')).toHaveLength(3);
    expect(renamed.at(-1)).toMatchObject({ kind: 'csv', rows: [] });
    const missing = run({ ...options, changes: { missingPlacement: true } });
    expect(missing.filter((s) => s.kind === 'discard')).toHaveLength(3);
    expect(missing.filter((s) => s.kind === 'match')).toHaveLength(9);
  });
});
