/** Pure rules of the betrayal game, ported from the backend module of Phantasmon Events (package `trahison/rules`). */
import { random } from '../_kit/random';

export const COLORS = ['red', 'green', 'blue'] as const;
export type Color = (typeof COLORS)[number];
export type Status = 'pair' | 'solo';
export type Vote = 'ally' | 'betray';
export type Role = 'infiltrator' | 'ferryman' | 'guardian' | 'loner';
export type Ending = 'nobody' | 'solo' | 'some' | 'all';

export const SEATS = 9;
export const START_POINTS = 3;
export const WIN_POINTS = 9;
export const ROOM_PENALTY = -1;

export interface Placement { color: Color; status: Status }
/** One door mixes two colours; index order is red-green, red-blue, green-blue. */
export const DOORS: readonly (readonly [Color, Color])[] = [['red', 'green'], ['red', 'blue'], ['green', 'blue']];
export interface Group { door: number; pair: number[]; solo: number; pairColor: Color; soloColor: Color }
export interface History { paired: [number, number][]; faced: [number, number][] }

const seats = () => Array.from({ length: SEATS }, (_, i) => i);
export const pairOf = (a: Placement[], color: Color) => seats().filter((i) => a[i].color === color && a[i].status === 'pair');
export const soloOf = (a: Placement[], color: Color) => seats().find((i) => a[i].color === color && a[i].status === 'solo')!;

/** The two valid ways to send the nine bracelets through the three doors. Groups come in door order. */
export function validSplits(assignment: Placement[]): Group[][] {
  return [1, 2].map((offset) => {
    const groups: Group[] = [];
    COLORS.forEach((pairColor, i) => {
      const soloColor = COLORS[(i + offset) % 3];
      const door = DOORS.findIndex((d) => d.includes(pairColor) && d.includes(soloColor));
      groups[door] = { door, pairColor, soloColor, pair: pairOf(assignment, pairColor), solo: soloOf(assignment, soloColor) };
    });
    return groups;
  });
}

/** A door opens with a pair bracelet of one of its colours and a solo bracelet of the other. */
export function canOpen(door: number, assignment: Placement[], presented: number[]): boolean {
  const [a, b] = DOORS[door];
  const has = (color: Color, status: Status) => presented.some((i) => assignment[i].color === color && assignment[i].status === status);
  return (has(a, 'pair') && has(b, 'solo')) || (has(b, 'pair') && has(a, 'solo'));
}

/**
 * Draw of a round: every possible assignment is examined, the ones that repeat the fewest past pairs, then the fewest past
 * opponents, are kept, and the seed picks one of them.
 */
export function assign(seed: number, history: History): Placement[] {
  const matrix = (links: [number, number][]) => {
    const m = seats().map(() => new Array<boolean>(SEATS).fill(false));
    for (const [a, b] of links) m[a][b] = m[b][a] = true;
    return m;
  };
  const paired = matrix(history.paired);
  const faced = matrix(history.faced);
  const layout = new Array<number>(SEATS).fill(0);
  let best: number[][] = [];
  let bestCost = Infinity;

  const cost = () => {
    let repeats = 0;
    const split = [0, 0];
    for (let c = 0; c < 3; c++) {
      const a = layout[c * 3];
      const b = layout[c * 3 + 1];
      if (paired[a][b]) repeats++;
      for (let k = 0; k < 2; k++) {
        const solo = layout[((c + k + 1) % 3) * 3 + 2];
        split[k] += +faced[a][solo] + +faced[b][solo];
      }
    }
    return repeats * 10_000 + Math.min(...split) * 100 + Math.max(...split);
  };

  const search = (color: number, used: number) => {
    if (color === 3) {
      const value = cost();
      if (value < bestCost) {
        bestCost = value;
        best = [];
      }
      if (value === bestCost) best.push([...layout]);
      return;
    }
    const free = seats().filter((i) => !(used & (1 << i)));
    for (const a of free) {
      for (const b of free) {
        if (b <= a) continue;
        for (const solo of free) {
          if (solo === a || solo === b) continue;
          layout.splice(color * 3, 3, a, b, solo);
          search(color + 1, used | (1 << a) | (1 << b) | (1 << solo));
        }
      }
    }
  };
  search(0, 0);

  const picked = random(seed).pick(best);
  const out: Placement[] = [];
  picked.forEach((seat, i) => (out[seat] = { color: COLORS[Math.floor(i / 3)], status: i % 3 === 2 ? 'solo' : 'pair' }));
  return out;
}

const gain = (mine: Vote, theirs: Vote) => (mine === 'ally' ? (theirs === 'ally' ? 2 : -2) : theirs === 'ally' ? 3 : 0);

/** Points won or lost by each side of a door. A missing vote counts as "ally". */
export function resolve(pairVote: Vote | null, soloVote: Vote | null) {
  const pair = pairVote ?? 'ally';
  const solo = soloVote ?? 'ally';
  return { pair: gain(pair, solo), solo: gain(solo, pair) };
}

/** A bracelet never goes below zero. */
export const apply = (points: number, delta: number) => Math.max(0, points + delta);

export const canOpenFinalDoor = (points: number, alive: boolean) => alive && points >= WIN_POINTS;

export function ending(winners: number, players = SEATS): Ending {
  if (winners <= 0) return 'nobody';
  if (winners === 1) return 'solo';
  return winners >= players ? 'all' : 'some';
}

/** Draws `count` different roles for as many different seats, from the seed only. */
export function drawRoles(seed: number, count: number): Map<number, Role> {
  const r = random(seed ^ 0x7e57ed5);
  const roles = r.shuffle<Role>(['infiltrator', 'ferryman', 'guardian', 'loner']);
  const picked = r.shuffle(seats());
  return new Map(roles.slice(0, count).map((role, i) => [picked[i], role] as const));
}

/** Seats whose secret objective is met at the end. */
export function objectivesMet(roles: Map<number, Role>, alive: boolean[], winners: number[], infiltratorBetrayed: ReadonlySet<number>): number[] {
  const ghosts = alive.filter((a) => !a).length;
  return [...roles]
    .filter(([seat, role]) =>
      role === 'infiltrator' ? infiltratorBetrayed.has(seat)
      : role === 'ferryman' ? ghosts >= 2
      : role === 'guardian' ? winners.length >= 5
      : winners.length === 1 && winners[0] === seat)
    .map(([seat]) => seat)
    .sort((a, b) => a - b);
}
