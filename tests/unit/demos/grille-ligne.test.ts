import { describe, expect, it } from 'vitest';
import { announced, CELL, cout, isBorder, line, SQUARES_DRAWN, truncate, visible } from '../../../demos/grille-ligne/logic';

describe('Grille-Ligne demo', () => {
  it('truncates the typed coordinates', () => {
    expect(truncate({ x: 4.9, y: 2.1 })).toEqual({ x: 4, y: 2 });
  });

  it('colours one cell per step along the longer side, from B towards A', () => {
    const { steps, count } = line({ x: 0, y: 0 }, { x: 8, y: 3 });
    expect(count).toBe(8);
    expect(steps).toHaveLength(7);
    expect(steps.map((p) => p.cell.x)).toEqual([7, 6, 5, 4, 3, 2, 1]);
    expect(steps[0].exact).toEqual({ x: 7.5, y: 3.125 });
  });

  it('keeps neighbouring cells on a steep line', () => {
    const { steps, ai, bi } = line({ x: 2, y: 20 }, { x: 7, y: 1 });
    const cells = [bi, ...steps.map((p) => p.cell), ai];
    for (let i = 1; i < cells.length; i++) expect(Math.max(Math.abs(cells[i].x - cells[i - 1].x), Math.abs(cells[i].y - cells[i - 1].y))).toBe(1);
  });

  it('has nothing to colour between touching points', () => {
    expect(line({ x: 3, y: 3 }, { x: 3.9, y: 3.2 }).steps).toEqual([]);
    expect(line({ x: 3, y: 3 }, { x: 4, y: 4 }).steps).toEqual([]);
  });

  it('prints bounds that are only right for some cell sizes', () => {
    expect(announced(CELL)).toEqual({ x: 116, y: 65 });
    expect(visible(CELL)).toEqual({ x: 116, y: 65 });
    expect(announced(20)).not.toEqual(visible(20));
    expect(SQUARES_DRAWN).toBe(912340);
  });

  it('draws the border cells in cyan', () => {
    expect(isBorder(0, 5, CELL)).toBe(true);
    expect(isBorder(115, 5, CELL)).toBe(true);
    expect(isBorder(114, 63, CELL)).toBe(false);
    expect(isBorder(5, 64, CELL)).toBe(true);
  });

  it('writes numbers with six digits, as std::cout', () => {
    expect(cout(10 / 3)).toBe('3.33333');
    expect(cout(7.5)).toBe('7.5');
  });
});
