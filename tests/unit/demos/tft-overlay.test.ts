import { describe, expect, it } from 'vitest';
import { COMPOSITION, STAGES, UNITS } from '../../../demos/tft-overlay/data';
import { fan, initial, insert, launch, move, reachesGame, run, VERTICES, ZONES, type Files } from '../../../demos/tft-overlay/program';

const list = ['a', 'b'];
const upToDate: Files = { wanted: list, compositions: ['b', 'a'], scrapped: ['a', 'b'] };

describe('TFT_Overlay demo', () => {
  it('downloads and computes only when the list of guides changed', () => {
    expect(launch(upToDate)).toEqual({ compute: false, scrape: false });
    expect(launch({ ...upToDate, compositions: null })).toEqual({ compute: true, scrape: false });
    expect(launch({ ...upToDate, wanted: ['a', 'b', 'c'] })).toEqual({ compute: true, scrape: true });
  });

  it('prints the steps and leaves the files up to date', () => {
    const first = run({ wanted: ['c'], compositions: null, scrapped: null });
    expect(first.log).toContain('Start of the scrapping ...');
    expect(first.log).toContain('Starting to filter data ...0');
    expect(run(first.files).log).toContain('Skip scrapping phase');
  });

  it('gives the mouse back to the game with the Insert key', () => {
    const start = initial();
    expect(reachesGame(start)).toBe(false);
    const off = insert(start);
    expect(off.log).toBe('Overlay Off');
    expect(reachesGame(off.overlay)).toBe(true);
    expect(insert(off.overlay).log).toBe('Overlay On');
    expect(reachesGame({ ...start, running: false })).toBe(true);
  });

  it('keeps the window on the screen', () => {
    expect(move(initial(), -50, 5000)).toMatchObject({ x: 0, y: 1040 });
  });

  it('draws the polygon as a fan, with the axis turned upside down', () => {
    expect(fan(VERTICES)).toHaveLength(VERTICES.length - 2);
    expect(fan(VERTICES)[0]).toBe('200,980 100,780 300,580');
  });

  it('keeps every zone inside a 1920 x 1080 screen', () => {
    expect(ZONES.filter((z) => z.group === 'shop')).toHaveLength(5);
    expect(ZONES.filter((z) => z.group === 'name')).toHaveLength(9);
    for (const z of ZONES) expect(z.x[0] < z.x[1] && z.y[0] < z.y[1] && z.x[1] <= 1920 && z.y[1] <= 1080).toBe(true);
  });

  it('has consistent invented data', () => {
    expect(COMPOSITION.formation).toHaveLength(28);
    for (const stage of STAGES) expect([...stage.shop, ...stage.bench, ...stage.board.map((b) => b[0])].every((i) => UNITS[i])).toBe(true);
  });
});
