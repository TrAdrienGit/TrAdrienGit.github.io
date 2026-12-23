/** One game of nine bracelets: stages, simulated players and points. No DOM in here. */
import { hash } from '../_kit/emblem';
import { random } from '../_kit/random';
import {
  apply, assign, canOpenFinalDoor, drawRoles, objectivesMet, resolve, ROOM_PENALTY, SEATS, START_POINTS, validSplits,
  type Group, type History, type Placement, type Role, type Vote,
} from './rules';

export type Phase = 'doors' | 'room' | 'vote' | 'results' | 'final' | 'ended';
/** How the fake players of the real project vote; set by the game master. */
export type BotPolicy = 'ally' | 'betray' | 'random';

export interface Outcome { group: Group; pairVote: Vote; soloVote: Vote; pairDelta: number; soloDelta: number }

export interface Game {
  seed: number;
  round: number;
  /** Votes of the loop that follows the third round, while nobody opens the final door. */
  finalLoop: number;
  phase: Phase;
  points: number[];
  alive: boolean[];
  roles: Map<number, Role>;
  assignment: Placement[];
  history: History;
  groups: Group[];
  results: Outcome[];
  /** Votes revealed so far, per seat: what everybody knows about everybody. */
  votes: Vote[][];
  infiltratorBetrayed: Set<number>;
  winners: number[];
  /** Seat that opened the final door. */
  opener: number | null;
  /** Seats that lost their last point or died at the last results. */
  died: number[];
}

/** The visitor always wears the first bracelet. */
export const ME = 0;

export function newGame(seed: number): Game {
  const game: Game = {
    seed, round: 1, finalLoop: 0, phase: 'doors',
    points: new Array<number>(SEATS).fill(START_POINTS), alive: new Array<boolean>(SEATS).fill(true),
    roles: drawRoles(seed, 2), assignment: [], history: { paired: [], faced: [] }, groups: [], results: [],
    votes: Array.from({ length: SEATS }, () => []), infiltratorBetrayed: new Set(), winners: [], opener: null, died: [],
  };
  draw(game);
  return game;
}

function draw(game: Game) {
  game.assignment = assign(hash(`${game.seed}:${game.round}:${game.finalLoop}`), game.history);
}

export const groupOf = (game: Game, seat: number) => game.groups.find((g) => g.solo === seat || g.pair.includes(seat))!;

/** The split in which the visitor goes through this door, or nothing when the door refuses his colour. */
export function splitThrough(game: Game, door: number): Group[] | null {
  return validSplits(game.assignment).find((split) => [...split[door].pair, split[door].solo].includes(ME)) ?? null;
}

export function chooseDoor(game: Game, door: number): boolean {
  const split = game.phase === 'doors' && game.alive[ME] ? splitThrough(game, door) : null;
  if (!split) return false;
  enter(game, split);
  game.phase = 'room';
  return true;
}

function enter(game: Game, split: Group[]) {
  game.groups = split;
  for (const { pair, solo } of split) {
    game.history.paired.push([pair[0], pair[1]]);
    for (const seat of pair) game.history.faced.push([seat, solo]);
  }
}

/** A room that is not solved opens anyway and costs one point, which never kills. */
export function leaveRoom(game: Game, solved: boolean) {
  if (game.phase !== 'room') return;
  if (!solved) {
    const group = groupOf(game, ME);
    for (const seat of [...group.pair, group.solo]) {
      if (game.points[seat] >= 1) game.points[seat] = Math.max(1, game.points[seat] + ROOM_PENALTY);
    }
  }
  game.phase = 'vote';
}

export function botVote(game: Game, seat: number, policy: BotPolicy): Vote {
  if (game.roles.get(seat) === 'guardian') return 'ally';
  if (policy !== 'random') return policy;
  return random(hash(`${game.seed}:${game.round}:${game.finalLoop}:${seat}`)).next() < 0.5 ? 'betray' : 'ally';
}

/** The vote of one side, or null when nobody alive holds it: a dead bracelet always allies. */
function sideVote(game: Game, seats: number[], mine: Vote | null, policy: BotPolicy): Vote | null {
  const voters = seats.filter((s) => game.alive[s]);
  if (voters.includes(ME)) return mine;
  return voters.length ? botVote(game, voters[0], policy) : null;
}

export function castVote(game: Game, mine: Vote | null, policy: BotPolicy) {
  if (game.phase !== 'vote') return;
  const own = game.roles.get(ME) === 'guardian' ? 'ally' : mine;
  game.results = game.groups.map((group) => {
    const pairVote = sideVote(game, group.pair, own, policy) ?? 'ally';
    const soloVote = sideVote(game, [group.solo], own, policy) ?? 'ally';
    const delta = resolve(pairVote, soloVote);
    return { group, pairVote, soloVote, pairDelta: delta.pair, soloDelta: delta.solo };
  });
  for (const { group, pairVote, soloVote, pairDelta, soloDelta } of game.results) {
    for (const seat of [...group.pair, group.solo]) {
      const solo = seat === group.solo;
      const vote = solo ? soloVote : pairVote;
      let delta = solo ? soloDelta : pairDelta;
      if (game.round === 1 && !game.finalLoop && vote === 'betray' && game.roles.get(seat) === 'infiltrator') {
        game.infiltratorBetrayed.add(seat);
        delta += 1;
      }
      game.points[seat] = apply(game.points[seat], delta);
      game.votes[seat].push(vote);
    }
  }
  game.died = game.alive.flatMap((alive, seat) => (alive && game.points[seat] <= 0 ? [seat] : []));
  for (const seat of game.died) game.alive[seat] = false;
  game.phase = 'results';
}

export const openers = (game: Game) => game.points.flatMap((p, seat) => (canOpenFinalDoor(p, game.alive[seat]) ? [seat] : []));

/** After the results: the next round, or the final door once the third round is over. */
export function next(game: Game) {
  if (game.phase !== 'results') return;
  if (!game.alive.some(Boolean)) return close(game);
  if (!game.finalLoop && game.round < 3) {
    game.round++;
    game.phase = 'doors';
    draw(game);
    return;
  }
  game.phase = 'final';
  // A fake player who can open the door does it; the visitor who can is left to press the button.
  const able = openers(game);
  if (able.length && !able.includes(ME)) openDoor(game, able[0]);
}

/** The door opens once, for everyone whose own bracelet reads nine. */
export function openDoor(game: Game, seat: number = ME) {
  if (game.phase !== 'final' || !openers(game).includes(seat)) return;
  game.opener = seat;
  game.winners = openers(game);
  game.phase = 'ended';
}

/** Nobody can open: a new draw, no doors stage, the seed picks the split, and everybody votes again. */
export function voteAgain(game: Game) {
  if (game.phase !== 'final' || openers(game).length) return;
  game.finalLoop++;
  draw(game);
  enter(game, random(hash(`${game.seed}:final:${game.finalLoop}`)).pick(validSplits(game.assignment)));
  game.phase = 'vote';
}

/** The game master ends the game: nobody else gets out. */
export function close(game: Game) {
  game.winners = [];
  game.phase = 'ended';
}

/** Plays the rest without the visitor, once he is a ghost. */
export function finish(game: Game, policy: BotPolicy) {
  for (let step = 0; step < 40 && game.phase !== 'ended'; step++) {
    if (game.phase === 'doors') {
      enter(game, random(hash(`${game.seed}:${game.round}:ghost`)).pick(validSplits(game.assignment)));
      game.phase = 'vote';
    } else if (game.phase === 'room') game.phase = 'vote';
    else if (game.phase === 'vote') castVote(game, null, policy);
    else if (game.phase === 'results') next(game);
    else if (game.finalLoop < 4) voteAgain(game);
    else close(game);
  }
  if (game.phase !== 'ended') close(game);
}

export const met = (game: Game) => objectivesMet(game.roles, game.alive, game.winners, game.infiltratorBetrayed);
