/**
 * Port of LevelGenerator.cs: a house plan on a grid of tiles. The methods keep the names, the order and the loops of
 * Start(), quirks included. Two Unity behaviours are reproduced: Destroy() only removes a tile at the end of the
 * frame, so removed rooms stay in the array during the whole generation, and Random.Range(int, int) excludes its
 * upper bound. The random sequence itself is not Unity's.
 */
import { random } from '../_kit/random';

export const N = 0;
export const E = 1;
export const S = 2;
export const W = 3;

export enum Kind { None, Entrance, Room1, Room2, Room3, Room4, Deleted }

export interface Settings {
  seed: number;
  /** GrilleXInput, GrilleYInput: rooms across and up. */
  columns: number;
  rows: number;
  /** DecoupeSalle: tiles along the side of a room. */
  size: number;
}

/** Values written as defaults in the script. */
export const DEFAULTS = { columns: 5, rows: 5, size: 3 };

export interface Tile {
  i: number;
  j: number;
  room: number;
  localI: number;
  localJ: number;
  kind: Kind;
  borderOut: boolean;
  borderIn: boolean;
  wallOut: boolean[];
  wallIn: boolean[];
  door: boolean[];
  entry: boolean;
  mark: boolean;
  /** Destroy() was called: gone at the end of the frame. */
  destroyed: boolean;
}

interface Room {
  tiles: Tile[];
  kind: Kind;
}

export const METHODS = [
  'CreationGrille', 'SuppresionDesBordsInitials', 'AttributionDeLEspace', 'RemoveSomeSalle', 'DeterminationMurEX',
  'FusionSalle', 'DeterminationMurIN', 'CleaningMapArray', 'CheckUpMur', 'DeterminationPorte', 'DeterminationPorteDEntre',
  'CrawlerCheck', 'CreationMurEX', 'CreationMurIN', 'CreationPorteIN',
] as const;
export type Method = (typeof METHODS)[number];

export type Note =
  | { type: 'grid'; count: number }
  | { type: 'border' }
  | { type: 'space'; rooms: number }
  | { type: 'entrance' }
  | { type: 'kinds' }
  | { type: 'removed'; count: number }
  | { type: 'outer' }
  | { type: 'merge'; count: number }
  | { type: 'inner' }
  | { type: 'clean'; left: number }
  | { type: 'walls'; threeIn: number; threeOut: number; overlap: number }
  | { type: 'doors' }
  | { type: 'doubleDoor'; i: number; j: number }
  | { type: 'entryDoor' }
  | { type: 'noEntryDoor' }
  | { type: 'crawl'; reached: number; total: number }
  | { type: 'unreachable'; reached: number; total: number }
  | { type: 'newDoor'; i: number; j: number }
  | { type: 'valid'; total: number }
  | { type: 'loop' }
  | { type: 'crash' }
  | { type: 'built' };

/** One picture of the generation. Tiles: null outside the plan. */
export interface Step {
  method: Method;
  note: Note;
  tiles: (Tile | null)[];
  /** 0: walls not placed yet, 1: outer, 2: inner, 3: doors. */
  built: number;
}

export interface Result {
  width: number;
  height: number;
  steps: Step[];
  status: 'valid' | 'loop' | 'crash';
  addedDoors: number;
}

export function generate({ seed, columns, rows, size }: Settings): Result {
  const rng = random(seed);
  const range = (min: number, max: number) => (max === min ? min : max > min ? rng.int(min, max - 1) : rng.int(max + 1, min));
  const width = columns * size + 2;
  const height = rows * size + 2;
  const grid: (Tile | null)[] = new Array(width * height).fill(null);
  const at = (i: number, j: number) => (i < 0 || j < 0 || i >= width || j >= height ? null : grid[i * height + j]);
  const each = (fn: (tile: Tile) => void) => grid.forEach((tile) => tile && fn(tile));
  const rooms: Room[][] = [];
  const steps: Step[] = [];
  let built = 0;
  let addedDoors = 0;
  const step = (method: Method, note: Note) => {
    steps.push({
      method, note, built,
      tiles: grid.map((t) => t && { ...t, wallOut: t.wallOut.slice(), wallIn: t.wallIn.slice(), door: t.door.slice() }),
    });
  };
  const done = (status: Result['status']): Result => ({ width, height, steps, status, addedDoors });
  const allRooms = () => rooms.flat();
  const entrance = () => allRooms().filter((r) => r.kind === Kind.Entrance);

  // CreationGrille
  for (let i = 0; i < width; i++)
    for (let j = 0; j < height; j++)
      grid[i * height + j] = {
        i, j, room: -1, localI: 0, localJ: 0, kind: Kind.None, borderOut: false, borderIn: false,
        wallOut: [false, false, false, false], wallIn: [false, false, false, false], door: [false, false, false, false],
        entry: false, mark: false, destroyed: false,
      };
  step('CreationGrille', { type: 'grid', count: width * height });

  // SuppresionDesBordsInitials (the script sets these entries to null itself)
  for (let i = 0; i < width; i++)
    for (let j = 0; j < height; j++) if (i === 0 || i === width - 1 || j === 0 || j === height - 1) grid[i * height + j] = null;
  step('SuppresionDesBordsInitials', { type: 'border' });

  // AttributionDeLEspace
  let number = 0;
  for (let i = 1; i < width - size; i += size) {
    const column: Room[] = [];
    for (let j = 1; j < height - size; j += size) {
      number++;
      const tiles: Tile[] = [];
      for (let y = 0; y < size; y++)
        for (let z = 0; z < size; z++) {
          const tile = at(i + y, j + z)!;
          tile.room = number;
          tile.localI = y;
          tile.localJ = z;
          tiles.push(tile);
        }
      column.push({ tiles, kind: Kind.None });
    }
    rooms.push(column);
    step('AttributionDeLEspace', { type: 'space', rooms: number });
  }
  const setKind = (room: Room, kind: Kind) => {
    room.kind = kind;
    for (const tile of room.tiles) tile.kind = kind;
  };
  // The column of the entrance is picked from the number of rows.
  const front = Math.trunc(rooms[0].length / 2) + range(-1, 2);
  if (!rooms[front]) {
    step('AttributionDeLEspace', { type: 'crash' });
    return done('crash');
  }
  setKind(rooms[front][0], Kind.Entrance);
  step('AttributionDeLEspace', { type: 'entrance' });
  for (const column of rooms)
    for (const room of column) {
      const r = range(1, 5);
      if (room.kind === Kind.None) setKind(room, [Kind.Room1, Kind.Room2, Kind.Room3, Kind.Room4][r - 1]);
    }
  step('AttributionDeLEspace', { type: 'kinds' });

  // RemoveSomeSalle: only the first column and the first row can pass the test.
  let remaining = range(1, 4 + Math.trunc((columns + rows) / 8));
  let removed = 0;
  for (let guard = 0; remaining !== 0; guard++) {
    if (guard > 10000) {
      step('RemoveSomeSalle', { type: 'loop' });
      return done('loop');
    }
    const i = range(0, rooms.length);
    const j = range(0, rooms[0].length);
    if (i !== 0 && j !== 0) continue;
    const room = rooms[i][j];
    if (room.kind === Kind.Entrance) continue;
    if (room.tiles.length) removed++;
    setKind(room, Kind.Deleted);
    for (const tile of room.tiles) {
      tile.room = -1;
      tile.destroyed = true;
    }
    room.tiles = [];
    remaining--;
    step('RemoveSomeSalle', { type: 'removed', count: removed });
  }

  // DeterminationMurEX
  const outer = (room: Room, side: number) => {
    for (const tile of room.tiles) {
      const edge = side === W ? tile.localI === 0 : side === E ? tile.localI === size - 1 : side === S ? tile.localJ === 0 : tile.localJ === size - 1;
      if (edge) {
        tile.borderOut = true;
        tile.wallOut[side] = true;
      }
    }
  };
  for (let i = 0; i < rooms.length; i++)
    for (let j = 0; j < rooms[i].length; j++) {
      const room = rooms[i][j];
      if (i === 0) outer(room, W);
      if (i === rooms.length - 1) outer(room, E);
      if (j === 0) outer(room, S);
      if (j === rooms[0].length - 1) outer(room, N);
      if (rooms[i + 1]?.[j].kind === Kind.Deleted) outer(room, E);
      if (rooms[i][j + 1]?.kind === Kind.Deleted) outer(room, N);
      if (rooms[i - 1]?.[j].kind === Kind.Deleted) outer(room, W);
      if (rooms[i][j - 1]?.kind === Kind.Deleted) outer(room, S);
    }
  step('DeterminationMurEX', { type: 'outer' });

  // FusionSalle
  let merges = 0;
  for (let i = 0; i < rooms.length; i++)
    for (let j = 0; j < rooms[i].length; j++) {
      const room = rooms[i][j];
      for (const other of [rooms[i + 1]?.[j], rooms[i][j + 1], rooms[i - 1]?.[j], rooms[i][j - 1]]) {
        if (!other || other.kind !== room.kind) continue;
        const moved = other.tiles;
        for (const tile of moved) {
          room.tiles.push(tile);
          tile.room = room.tiles[0].room;
        }
        other.tiles = [];
        if (moved.length) step('FusionSalle', { type: 'merge', count: ++merges });
      }
    }

  // DeterminationMurIN
  const AROUND = [[1, 0, E], [-1, 0, W], [0, 1, N], [0, -1, S]] as const;
  for (let i = 0; i < width; i++) {
    let changed = false;
    for (let j = 0; j < height; j++) {
      const tile = at(i, j);
      if (!tile) continue;
      for (const [di, dj, side] of AROUND) {
        const next = at(i + di, j + dj);
        if (next && tile.room !== next.room && next.room !== -1) {
          tile.borderIn = true;
          tile.wallIn[side] = true;
          changed = true;
        }
      }
    }
    if (changed && i % 2 === 0) step('DeterminationMurIN', { type: 'inner' });
  }
  step('DeterminationMurIN', { type: 'inner' });

  // CleaningMapArray: removing while counting up skips the room that follows.
  for (const column of rooms) for (let j = 0; j < column.length; j++) if (column[j].tiles.length === 0) column.splice(j, 1);
  step('CleaningMapArray', { type: 'clean', left: allRooms().filter((r) => r.tiles.length).length });

  // CheckUpMur: only writes errors to the console.
  const check = { threeIn: 0, threeOut: 0, overlap: 0 };
  for (const room of allRooms())
    for (const tile of room.tiles) {
      if (tile.wallIn.filter(Boolean).length > 2) check.threeIn++;
      if (tile.wallOut.filter(Boolean).length > 2) check.threeOut++;
      check.overlap += tile.wallIn.filter((wall, d) => wall && tile.wallOut[d]).length;
    }
  step('CheckUpMur', { type: 'walls', ...check });

  // DeterminationPorte
  for (const room of allRooms()) {
    const walled = room.tiles.filter((t) => t.borderIn);
    const index = range(1, walled.length - 1);
    if (!walled.length) continue;
    const tile = walled[index];
    if (!tile) {
      step('DeterminationPorte', { type: 'crash' });
      return done('crash');
    }
    for (let d = 0; d < 4; d++)
      if (tile.wallIn[d]) {
        tile.door[d] = true;
        tile.wallIn[d] = false;
      }
    step('DeterminationPorte', { type: 'doors' });
  }

  // RegulationSpawnPorte, called in the middle of DeterminationPorte
  let doors = 0;
  let walledTiles = 0;
  for (const room of entrance())
    for (const tile of room.tiles) {
      doors += tile.door.filter(Boolean).length;
      if (tile.borderIn) walledTiles++;
    }
  let pick = range(1, walledTiles - 1);
  let once = true;
  if (doors <= 1) {
    for (const room of entrance())
      for (const tile of room.tiles) {
        if (tile.borderIn) pick--;
        if (pick === 0 && tile.borderIn)
          for (let d = 0; d < 4; d++)
            if (tile.wallIn[d] && once) {
              tile.door[d] = true;
              tile.wallIn[d] = false;
              once = false;
            }
      }
  }
  // Two doors side by side in the same room: the first one goes back to being a wall.
  const PAIRS = [[0, 1, N], [0, -1, S], [1, 0, E], [-1, 0, W]] as const;
  each((tile) => {
    if (!tile.door.some(Boolean)) return;
    const room = tile.room;
    for (const [di, dj, side] of PAIRS) {
      const next = at(tile.i + di, tile.j + dj);
      if (next && next.room === room && next.door[side]) {
        tile.door.fill(false);
        tile.wallIn[side] = true;
        step('DeterminationPorte', { type: 'doubleDoor', i: tile.i, j: tile.j });
      }
    }
  });
  // Both faces of each door.
  each((tile) => {
    for (const [di, dj, side, back] of [[1, 0, E, W], [-1, 0, W, E], [0, 1, N, S], [0, -1, S, N]] as const) {
      const next = tile.door[side] ? at(tile.i + di, tile.j + dj) : null;
      if (next) {
        next.door[back] = true;
        next.wallIn[back] = false;
      }
    }
  });
  step('DeterminationPorte', { type: 'doors' });

  // DeterminationPorteDEntre
  const front_ = entrance().flatMap((r) => r.tiles).filter((t) => t.borderOut);
  const count = front_.length;
  let countdown = count === size ? Math.trunc(count / 2) : count === size * 2 - 1 ? Math.trunc(count / 4) : count === size * 3 - 2 ? Math.trunc(count / 2) : 0;
  let shift = false;
  const open = (tile: Tile) => {
    tile.wallOut[S] = false;
    tile.entry = true;
  };
  const target = front_[countdown];
  if (target) {
    if (target.wallOut[S]) open(target);
    else if (target.wallOut[W]) shift = true;
  }
  if (shift) {
    countdown = Math.trunc(count / 4) + Math.trunc(count / 2);
    if (front_[countdown]?.wallOut[S]) open(front_[countdown]);
  }
  step('DeterminationPorteDEntre', { type: front_.some((t) => t.entry) ? 'entryDoor' : 'noEntryDoor' });

  // CrawlerCheck, which calls itself again after adding a door.
  const NEIGHBOURS = [[0, 1, N], [0, -1, S], [1, 0, E], [-1, 0, W]] as const;
  for (let attempt = 0; ; attempt++) {
    for (const room of entrance()) for (const tile of room.tiles) if (tile.borderOut && tile.entry) tile.mark = true;
    let total = 0;
    each(() => total++);
    let reached = 0;
    each((t) => reached += t.mark ? 1 : 0);
    let spreading = true;
    let shownAt = reached;
    while (spreading) {
      spreading = false;
      each((tile) => {
        if (!tile.mark) return;
        for (const [di, dj, side] of NEIGHBOURS) {
          const next = at(tile.i + di, tile.j + dj);
          if (!next || next.mark) continue;
          if (!next.borderIn || !tile.borderIn || tile.door[side] || next.room === tile.room) {
            next.mark = true;
            spreading = true;
            reached++;
            // Pictures of the first pass through the rule, a few tiles at a time.
            if (attempt === 0 && reached - shownAt >= Math.max(6, total / 30)) {
              shownAt = reached;
              step('CrawlerCheck', { type: 'crawl', reached, total });
            }
          }
        }
      });
    }
    if (reached === total) {
      step('CrawlerCheck', { type: 'valid', total });
      break;
    }
    step('CrawlerCheck', { type: 'unreachable', reached, total });

    // CreationPorteSiSalleExclu
    let free = true;
    let made = false;
    each((tile) => {
      if (!free || tile.mark || !tile.borderIn) return;
      for (const [di, dj, side] of NEIGHBOURS) {
        const next = at(tile.i + di, tile.j + dj);
        if (!next || !next.mark) continue;
        const back = (side + 2) % 4;
        tile.door[side] = next.door[back] = true;
        tile.wallIn[side] = next.wallIn[back] = false;
        free = false;
        made = true;
        addedDoors++;
        step('CrawlerCheck', { type: 'newDoor', i: tile.i, j: tile.j });
      }
    });
    each((t) => (t.mark = false));
    if (!made || attempt > 60) {
      // Nothing changed: CrawlerCheck would call itself for ever, until the stack overflows.
      step('CrawlerCheck', { type: 'loop' });
      return done('loop');
    }
  }

  // End of the frame: destroyed tiles disappear. Walls and doors are placed.
  grid.forEach((tile, k) => {
    if (tile?.destroyed) grid[k] = null;
  });
  built = 1;
  step('CreationMurEX', { type: 'built' });
  built = 2;
  step('CreationMurIN', { type: 'built' });
  built = 3;
  step('CreationPorteIN', { type: 'built' });
  return done('valid');
}
