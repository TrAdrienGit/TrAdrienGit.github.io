// Source.cpp rewritten: the cells between two points of a grid, and the constants of the window.

export const WINDOW_WIDTH = 1276;
export const WINDOW_HEIGHT = 715;
/** DECOUPAGE_GRILLE: side of a cell in pixels, followed by one pixel of black. */
export const CELL = 10;

export interface Point {
  x: number;
  y: number;
}
export interface Step {
  k: number;
  /** Point on the segment, before truncation (ListeDesPointsDecouper). */
  exact: Point;
  /** Cell coloured in red (ListeDesPointsDecouperRound). */
  cell: Point;
}

/** roundpoint: the cast to int drops the decimals. */
export const truncate = (p: Point): Point => ({ x: Math.trunc(p.x), y: Math.trunc(p.y) });

export function line(a: Point, b: Point) {
  const [ai, bi] = [truncate(a), truncate(b)];
  const count = Math.max(Math.abs(bi.x - ai.x), Math.abs(bi.y - ai.y));
  const steps: Step[] = [];
  // k = 1 weighs A by 1 / count: the cells come out from B towards A, as in the program.
  for (let k = 1; k < count; k++) {
    const exact = {
      x: ((ai.x + 0.5) * k + (bi.x + 0.5) * (count - k)) / count,
      y: ((ai.y + 0.5) * k + (bi.y + 0.5) * (count - k)) / count,
    };
    steps.push({ k, exact, cell: truncate(exact) });
  }
  return { ai, bi, count, steps };
}

/** Columns and rows that can be seen in the window. */
export const visible = (cell: number) => ({ x: Math.ceil(WINDOW_WIDTH / (cell + 1)), y: Math.ceil(WINDOW_HEIGHT / (cell + 1)) });

/** Xmax and Ymax as the program prints them: right for 10, wrong for most other sizes. */
export const announced = (cell: number) => ({
  x: Math.floor(WINDOW_WIDTH / (cell + 1)) - (WINDOW_WIDTH % (cell + 1)),
  y: Math.floor(WINDOW_HEIGHT / (cell + 1)) - (WINDOW_HEIGHT % (cell + 1)),
});

/** Cells drawn in cyan: the first row and column, and those that reach past the other two edges. */
export const isBorder = (i: number, j: number, cell: number) =>
  i === 0 || j === 0 || i * cell + i + 2 * cell > WINDOW_WIDTH || j * cell + j + 2 * cell > WINDOW_HEIGHT;

/** The two nested loops run over every pixel of the window, not over every cell. */
export const SQUARES_DRAWN = WINDOW_WIDTH * WINDOW_HEIGHT;

/** A number as std::cout writes it: six significant digits. */
export const cout = (value: number) => String(Number(value.toPrecision(6)));
