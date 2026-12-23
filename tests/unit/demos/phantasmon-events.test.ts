import { describe, expect, it } from 'vitest';
import * as game from '../../../demos/phantasmon-events/game';
import { answer, connect, E, N, powered, secretCode, tiles, turned, wiring } from '../../../demos/phantasmon-events/puzzles';
import { apply, assign, canOpen, DOORS, ending, objectivesMet, pairOf, resolve, soloOf, validSplits, COLORS } from '../../../demos/phantasmon-events/rules';

const none = { paired: [] as [number, number][], faced: [] as [number, number][] };

describe('betrayal game rules', () => {
  it('deals one pair and one solo of each colour, the same for the same seed', () => {
    const a = assign(12, none);
    for (const color of COLORS) {
      expect(pairOf(a, color)).toHaveLength(2);
      expect(soloOf(a, color)).toBeGreaterThanOrEqual(0);
    }
    expect(assign(12, none)).toEqual(a);
  });

  it('has exactly two splits, and each door accepts its own group only with both kinds', () => {
    const a = assign(3, none);
    for (const split of validSplits(a)) {
      expect(new Set(split.flatMap((g) => [...g.pair, g.solo])).size).toBe(9);
      split.forEach((g, door) => {
        expect(g.door).toBe(door);
        expect(DOORS[door]).toContain(g.soloColor);
        expect(canOpen(door, a, [g.pair[0], g.solo])).toBe(true);
        expect(canOpen(door, a, g.pair)).toBe(false);
      });
    }
  });

  it('avoids pairing the same two players twice', () => {
    const first = assign(7, none);
    const paired = COLORS.map((c) => pairOf(first, c) as [number, number]);
    const second = assign(8, { paired, faced: [] });
    for (const color of COLORS) expect(paired).not.toContainEqual(pairOf(second, color));
  });

  it('scores a door as the table says, a missing vote counting as ally', () => {
    expect(resolve('ally', 'ally')).toEqual({ pair: 2, solo: 2 });
    expect(resolve('betray', 'ally')).toEqual({ pair: 3, solo: -2 });
    expect(resolve(null, 'betray')).toEqual({ pair: -2, solo: 3 });
    expect(resolve('betray', 'betray')).toEqual({ pair: 0, solo: 0 });
    expect(apply(1, -2)).toBe(0);
  });

  it('names the ending and checks the secret objectives', () => {
    expect([ending(0), ending(1), ending(4), ending(9)]).toEqual(['nobody', 'solo', 'some', 'all']);
    const roles = new Map([[0, 'loner'], [1, 'guardian'], [2, 'ferryman']] as const);
    expect(objectivesMet(roles, [true, true, true, true, true, true, true, false, false], [0], new Set())).toEqual([0, 2]);
  });
});

describe('betrayal game flow', () => {
  it('puts the visitor behind the chosen door only when the door accepts his colour', () => {
    const g = game.newGame(4821);
    const open = [0, 1, 2].filter((door) => game.splitThrough(g, door));
    expect(open).toHaveLength(2);
    const closed = [0, 1, 2].find((door) => !open.includes(door))!;
    expect(game.chooseDoor(g, closed)).toBe(false);
    expect(game.chooseDoor(g, open[0])).toBe(true);
    expect(game.groupOf(g, game.ME).door).toBe(open[0]);
  });

  it('costs one point for a room left unsolved, and never the last one', () => {
    const g = game.newGame(1);
    game.chooseDoor(g, [0, 1, 2].find((d) => game.splitThrough(g, d))!);
    g.points[game.ME] = 1;
    game.leaveRoom(g, false);
    expect(g.points[game.ME]).toBe(1);
    const mates = [...game.groupOf(g, game.ME).pair, game.groupOf(g, game.ME).solo].filter((s) => s !== game.ME);
    expect(mates.map((s) => g.points[s])).toEqual([2, 2]);
  });

  it('always reaches an end, whatever the votes', () => {
    for (let seed = 1; seed <= 25; seed++) {
      const g = game.newGame(seed);
      game.finish(g, 'random');
      expect(g.phase).toBe('ended');
      for (const seat of g.winners) expect(g.points[seat]).toBeGreaterThanOrEqual(9);
      // A dead bracelet keeps scoring, so only the living are sure to have points.
      g.alive.forEach((alive, seat) => expect(!alive || g.points[seat] > 0).toBe(true));
    }
  }, 60_000); // Every round examines all the possible draws: slow on a busy machine.

  it('lets three alliances in a row reach nine, and opens the final door once', () => {
    const g = game.newGame(9);
    g.roles.clear();
    for (let round = 0; round < 3; round++) {
      game.chooseDoor(g, [0, 1, 2].find((d) => game.splitThrough(g, d))!);
      game.leaveRoom(g, true);
      game.castVote(g, 'ally', 'ally');
      game.next(g);
    }
    expect(g.phase).toBe('final');
    game.openDoor(g);
    expect(g.winners).toHaveLength(9);
    game.voteAgain(g);
    expect(g.phase).toBe('ended');
  });
});

describe('room mechanisms', () => {
  it('drops every wire on a wrong full set and accepts any socket of the right colour', () => {
    const panel = wiring(5);
    const wrong = panel.scheme.map((color) => panel.right.findIndex((c) => c !== color));
    const sockets = [0, 1, 2, 3].sort((a, b) => Number(panel.right[a] === panel.scheme[0]) - Number(panel.right[b] === panel.scheme[0]));
    expect(wrong[0]).toBeGreaterThanOrEqual(0);
    sockets.forEach((to, from) => connect(panel, from, to));
    const used = new Set<number>();
    panel.scheme.forEach((color, from) => {
      if (panel.solved) return;
      const to = panel.right.findIndex((c, i) => c === color && !used.has(i));
      used.add(to);
      connect(panel, from, to);
    });
    expect(panel.solved).toBe(true);
  });

  it('counts well placed and misplaced symbols', () => {
    expect(answer([0, 1, 2], [0, 2, 4])).toMatchObject({ exact: 1, misplaced: 1 });
    expect(new Set(secretCode(3)).size).toBe(3);
  });

  it('draws circuits that start off and can always be solved', () => {
    expect(turned(N, 1)).toBe(E);
    for (let seed = 0; seed < 60; seed++) {
      const puzzle = tiles(seed);
      expect(powered(puzzle).lamp).toBe(false);
      for (const cell of puzzle.path) puzzle.tiles[cell].turns = 0;
      expect(powered(puzzle).lamp).toBe(true);
    }
  });
});
