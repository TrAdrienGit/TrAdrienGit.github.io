/** The three room mechanisms of the demo, with the rules of the backend (`trahison/room/mechanism`). */
import { random } from '../_kit/random';

// Wiring: every numbered terminal on the left goes to a socket of the colour that the scheme gives it.
export const WIRE_COLORS = ['red', 'green', 'blue'] as const;
export interface Wiring { scheme: string[]; right: string[]; links: number[]; wrong: number; solved: boolean }

export function wiring(seed: number, wires = 4): Wiring {
  const r = random(seed);
  const scheme: string[] = r.shuffle(WIRE_COLORS);
  while (scheme.length < wires) scheme.push(r.pick(WIRE_COLORS));
  const mixed = r.shuffle(scheme);
  return { scheme: mixed, right: r.shuffle(mixed), links: new Array<number>(wires).fill(-1), wrong: 0, solved: false };
}

/** A terminal holds one wire. When all wires are placed the panel checks them; a mistake drops every wire. */
export function connect(panel: Wiring, left: number, right: number): 'placed' | 'solved' | 'short' {
  panel.links = panel.links.map((to, from) => (from === left ? right : to === right ? -1 : to));
  if (panel.links.includes(-1)) return 'placed';
  if (panel.links.every((to, from) => panel.right[to] === panel.scheme[from])) {
    panel.solved = true;
    return 'solved';
  }
  panel.links = panel.links.map(() => -1);
  panel.wrong++;
  return 'short';
}

// Code breaker: a Mastermind terminal.
export interface Answer { entry: number[]; exact: number; misplaced: number }

export const secretCode = (seed: number, length = 3, alphabet = 5) => random(seed).shuffle(Array.from({ length: alphabet }, (_, i) => i)).slice(0, length);

export function answer(secret: number[], entry: number[]): Answer {
  const exact = entry.filter((token, i) => secret[i] === token).length;
  const common = [...new Set(entry)].reduce((sum, t) => sum + Math.min(entry.filter((x) => x === t).length, secret.filter((x) => x === t).length), 0);
  return { entry: [...entry], exact, misplaced: common - exact };
}

// Rotating tiles: the current enters on the left of the source row and must reach the lamp on the right.
export const N = 1;
export const E = 2;
export const S = 4;
export const W = 8;
/** Open sides of a tile, as a bit mask, after a number of quarter turns clockwise. */
export const turned = (mask: number, turns: number) => {
  const k = ((turns % 4) + 4) % 4;
  return ((mask << k) | (mask >> (4 - k))) & 15;
};
export interface Tile { mask: number; turns: number; fixed: boolean }
export interface Board { size: number; source: number; sink: number; tiles: Tile[] }

const STEPS: [number, number, number][] = [[N, 0, -1], [E, 1, 0], [S, 0, 1], [W, -1, 0]];
const opposite = (side: number) => turned(side, 2);

export function powered(board: Board): { cells: Set<number>; lamp: boolean } {
  const { size, tiles } = board;
  const open = (i: number) => turned(tiles[i].mask, tiles[i].turns);
  const start = board.source * size;
  const cells = new Set<number>(open(start) & W ? [start] : []);
  for (const i of cells) {
    for (const [side, dx, dy] of STEPS) {
      const x = (i % size) + dx;
      const y = Math.floor(i / size) + dy;
      if (x < 0 || y < 0 || x >= size || y >= size || !(open(i) & side)) continue;
      if (open(y * size + x) & opposite(side)) cells.add(y * size + x);
    }
  }
  const end = board.sink * size + size - 1;
  return { cells, lamp: cells.has(end) && !!(open(end) & E) };
}

/** Solvable by construction: a path is drawn first, then its tiles are turned at random until it no longer works. */
export function tiles(seed: number, size = 4, fixed = 3): Board & { path: number[] } {
  const r = random(seed);
  const source = r.int(0, size - 1);
  const sink = r.int(0, size - 1);
  const end = sink * size + size - 1;
  const path: number[] = [];
  const walk = (cell: number): boolean => {
    path.push(cell);
    if (cell === end) return true;
    for (const [, dx, dy] of r.shuffle(STEPS)) {
      const x = (cell % size) + dx;
      const y = Math.floor(cell / size) + dy;
      const to = y * size + x;
      if (x >= 0 && y >= 0 && x < size && y < size && !path.includes(to) && walk(to)) return true;
    }
    path.pop();
    return false;
  };
  walk(source * size);

  const sideTo = (a: number, b: number) => (b === a + 1 ? E : b === a - 1 ? W : b > a ? S : N);
  const board: Tile[] = Array.from({ length: size * size }, () => ({ mask: r.pick([N | S, N | E, N | E | S, N]), turns: r.int(0, 3), fixed: false }));
  path.forEach((cell, i) => {
    const from = i ? sideTo(cell, path[i - 1]) : W;
    const to = i < path.length - 1 ? sideTo(cell, path[i + 1]) : E;
    board[cell] = { mask: from | to, turns: 0, fixed: false };
  });
  const locked = new Set(r.shuffle(path).slice(0, Math.min(fixed, path.length - 1)));
  for (const cell of locked) board[cell].fixed = true;
  const result = { size, source, sink, tiles: board, path };
  do for (const cell of path) if (!locked.has(cell)) board[cell].turns = r.int(0, 3);
  while (powered(result).lamp);
  return result;
}
