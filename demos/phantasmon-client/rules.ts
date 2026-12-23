import { abilities, BOXES, BOX_SIZE, items, moves, natures, species, STATS, TEAM_SIZE, TYPES, type Creature, type Lang, type Place, type Spread } from './data';

/** Rules of the mod and of its backend, with no display code. */

export const IV_MAX = 31;
export const EV_MAX = 252;
export const EV_TOTAL_MAX = 510;
export const NICKNAME_MAX = 20;

export const displayName = (c: Creature, lang: Lang) => c.nickname || species.get(c.species)![lang];
export const evTotal = (evs: Spread) => STATS.reduce((sum, s) => sum + Math.max(0, evs[s] || 0), 0);

const HIDDEN = ['fighting', 'flying', 'poison', 'ground', 'rock', 'bug', 'ghost', 'steel', 'fire', 'water', 'grass', 'electric', 'psychic', 'ice', 'dragon', 'dark'] as const;

/** Hidden Power is never stored: it follows from the parity of the six IVs. */
export function hiddenPower(ivs: Spread): (typeof HIDDEN)[number] {
  const bits = (ivs.hp & 1) + (ivs.atk & 1) * 2 + (ivs.def & 1) * 4 + (ivs.spe & 1) * 8 + (ivs.spa & 1) * 16 + (ivs.spd & 1) * 32;
  return HIDDEN[Math.floor((bits * 15) / 63)];
}

export type Refusal = { code: string; args?: Record<string, string | number> };

/** What the backend checks before writing: ranges, EV total and nickname length. Moves are checked by the client. */
export function legality(c: Pick<Creature, 'nickname' | 'ivs' | 'evs'>): Refusal | null {
  if (c.nickname.length > NICKNAME_MAX) return { code: 'ERROR_LEGALITY_NICKNAME_TOO_LONG', args: { max: NICKNAME_MAX } };
  for (const stat of STATS)
    if (!Number.isInteger(c.ivs[stat]) || c.ivs[stat] < 0 || c.ivs[stat] > IV_MAX) return { code: 'ERROR_LEGALITY_IV_OUT_OF_RANGE', args: { stat, value: c.ivs[stat] } };
  for (const stat of STATS)
    if (!Number.isInteger(c.evs[stat]) || c.evs[stat] < 0 || c.evs[stat] > EV_MAX) return { code: 'ERROR_LEGALITY_EV_OUT_OF_RANGE', args: { stat, value: c.evs[stat] } };
  const total = evTotal(c.evs);
  return total > EV_TOTAL_MAX ? { code: 'ERROR_LEGALITY_EV_TOTAL_EXCEEDED', args: { total, max: EV_TOTAL_MAX } } : null;
}

export const samePlace = (a: Place, b: Place) => ('team' in a ? 'team' in b && a.team === b.team : 'box' in b && a.box === b.box && a.slot === b.slot);
export const at = (list: readonly Creature[], place: Place) => list.find((c) => samePlace(c.place, place));

/** A move to an empty slot, or a swap with its occupant: the client only sends the destination. */
export function move(list: readonly Creature[], uuid: string, to: Place): Creature[] {
  const moving = list.find((c) => c.uuid === uuid);
  if (!moving || samePlace(moving.place, to)) return [...list];
  const occupant = at(list, to);
  return list.map((c) => (c === moving ? { ...c, place: to } : c === occupant ? { ...c, place: moving.place } : c));
}

/** First empty team slot, or null when the team is full. */
export function freeTeamSlot(list: readonly Creature[]): Place | null {
  for (let team = 1; team <= TEAM_SIZE; team++) if (!at(list, { team })) return { team };
  return null;
}

/** First empty PC slot, starting from the box on screen. */
export function freeBoxSlot(list: readonly Creature[], from = 0): Place | null {
  for (let i = 0; i < BOXES; i++) {
    const box = (from + i) % BOXES;
    for (let slot = 0; slot < BOX_SIZE; slot++) if (!at(list, { box, slot })) return { box, slot };
  }
  return null;
}

/** A row of a team box and the active team change places, column by column, one backend move at a time. */
export function swapRow(list: readonly Creature[], box: number, row: number): { list: Creature[]; moves: { uuid: string; to: Place }[] } {
  let next = [...list];
  const done: { uuid: string; to: Place }[] = [];
  for (let column = 0; column < TEAM_SIZE; column++) {
    const slot = { box, slot: row * TEAM_SIZE + column };
    const team = { team: column + 1 };
    const inRow = at(next, slot);
    const inTeam = at(next, team);
    const step = inRow ? { uuid: inRow.uuid, to: team as Place } : inTeam ? { uuid: inTeam.uuid, to: slot as Place } : null;
    if (!step) continue;
    next = move(next, step.uuid, step.to);
    done.push(step);
  }
  return { list: next, moves: done };
}

export const normalize = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

/** Every word must be found among the names, types, item, ability, nature and moves, accents and case aside. */
export function matches(c: Creature, search: string): boolean {
  const s = species.get(c.species)!;
  const named = [s, items.get(c.item), abilities.get(c.ability), natures.get(c.nature), ...c.moves.map((m) => moves.get(m))];
  const types = [...s.types, ...(c.teraType ? [c.teraType] : [])].flatMap((t) => [TYPES[t][0], TYPES[t][1]]);
  const haystack = normalize([c.nickname, ...named.flatMap((n) => (n ? [n.en, n.fr] : [])), ...types, c.shiny ? 'shiny chromatique brillant' : ''].join(' '));
  return normalize(search).split(/\s+/).every((word) => haystack.includes(word));
}
