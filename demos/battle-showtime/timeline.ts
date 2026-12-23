// Camera shots, their sequencing and timing. Pure: no rendering, so it is tested on its own.
// The shot formulas follow the mod's battle camera (BattleCameraDirector): positions in blocks round the field.

export type Vec = readonly [number, number, number];

export interface Pose {
  eye: Vec;
  look: Vec;
}

/** The two active creatures stand on the x axis: ours at -gap/2, the opponent at +gap/2. */
export const GAP = 6;
export const OURS: Vec = [-GAP / 2, 0, 0];
export const THEIRS: Vec = [GAP / 2, 0, 0];

export const CHOOSING = ['orbit', 'dolly', 'crane', 'shoulder', 'closeup', 'sweep', 'low', 'spiral'] as const;
export type ChoosingKind = (typeof CHOOSING)[number];
export type ShotKind = ChoosingKind | 'windup' | 'impact' | 'eyes' | 'wipe' | 'panel' | 'sendTheirs' | 'sendOurs';

export interface Shot {
  kind: ShotKind;
  /** Which side is filmed or filmed from: 1 ours, -1 the opponent. */
  side: 1 | -1;
  /** Mirrors the camera across the line between the two. */
  turn: 1 | -1;
  start: number;
  length: number;
  /** A cut jumps to the shot; otherwise it blends from the one before. */
  cut: boolean;
}

export const BLEND = 2;
export const SHORTEST_CHOOSING = 5.5;
export const LONGEST_CHOOSING = 8.5;

export const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
export const smooth = (k: number) => {
  const c = clamp(k, 0, 1);
  return c * c * (3 - 2 * c);
};
export const mix = (a: number, b: number, k: number) => a + (b - a) * k;
export const mixVec = (a: Vec, b: Vec, k: number): Vec => [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)];

/**
 * Blends two camera positions by turning round the middle of the field, so that a blend between opposite sides never
 * flies straight over the creatures.
 */
export function mixRound(a: Vec, b: Vec, k: number): Vec {
  const [from, to] = [Math.atan2(a[0], a[2]), Math.atan2(b[0], b[2])];
  const angle = from + Math.atan2(Math.sin(to - from), Math.cos(to - from)) * k;
  const radius = mix(Math.hypot(a[0], a[2]), Math.hypot(b[0], b[2]), k);
  return [Math.sin(angle) * radius, mix(a[1], b[1], k), Math.cos(angle) * radius];
}

/** Where the camera is and what it looks at, `t` seconds into a shot. */
export function frame(shot: Pick<Shot, 'kind' | 'side' | 'turn' | 'length'>, t: number): Pose {
  const { side, turn } = shot;
  const from = side === 1 ? OURS : THEIRS;
  const to = side === 1 ? THEIRS : OURS;
  // `forward` goes from the filmed side to the other one, `right` is across the field.
  const fx = side;
  const rz = side * turn;
  const at = (x: number, y: number, z: number): Vec => [x, y, z];
  switch (shot.kind) {
    case 'orbit': {
      const angle = ((90 * turn + turn * 9 * t) * Math.PI) / 180;
      const radius = 3.5 + GAP * 0.75;
      return { eye: at(Math.cos(angle) * radius, 2.2 + GAP * 0.12, Math.sin(angle) * radius), look: at(0, 0.8, 0) };
    }
    case 'dolly': {
      const reach = 1 + GAP * 0.55;
      return { eye: at(clamp(-reach + t * reach * 0.22, -reach, reach) * side, 0.9, turn * (3 + GAP * 0.65)), look: at(0, 0.9, 0) };
    }
    case 'crane': {
      const top = 4 + GAP * 0.6;
      const bottom = 3 + GAP * 0.25;
      return { eye: at(0, Math.max(bottom, top - (t * (top - bottom)) / 8), turn * (2 + GAP * 0.4) + turn * 3), look: at(0, 0.4, 0) };
    }
    case 'shoulder': {
      const back = 4.4 - Math.min(0.9, t * 0.12);
      return { eye: at(from[0] - fx * back, 2.6, rz * 2.5), look: at(to[0], 1, 0) };
    }
    case 'sweep': {
      const reach = 3 + GAP * 0.6;
      const k = clamp(t / 9, 0, 1);
      return { eye: at(side * mix(-reach, reach, k), 2.4 + GAP * 0.1, turn * mix(reach * 0.9, reach * 0.55, k)), look: at(0, 0.8, 0) };
    }
    case 'low': {
      const arc = ((20 + t * 4) * Math.PI) / 180;
      const distance = 3.8 + GAP * 0.2;
      return { eye: at(from[0] - fx * Math.sin(arc) * distance * 0.6, 0.55, rz * Math.cos(arc) * distance), look: at(to[0] * 0.3, 1.5, 0) };
    }
    case 'spiral': {
      const k = clamp(t / 10, 0, 1);
      const angle = ((60 * turn + turn * 14 * t) * Math.PI) / 180;
      const radius = (3.5 + GAP * 0.75) * mix(1.25, 0.8, k);
      return { eye: at(Math.cos(angle) * radius, mix(1, 4.5, k), Math.sin(angle) * radius), look: at(0, 0.8, 0) };
    }
    case 'closeup':
    case 'sendTheirs': {
      // Front three-quarter close-up with a slow push-in.
      const distance = 5 * (1 - Math.min(0.15, t * 0.04));
      return { eye: at(from[0] + fx * distance * 0.85, 1.9, rz * distance * 0.55), look: at(from[0], 1.1, 0) };
    }
    case 'sendOurs':
      return { eye: at(OURS[0] - 4.6 + Math.min(0.6, t * 0.3), 2.9, turn * 2.4), look: at(0.4, 0.9, 0) };
    case 'windup': {
      // Behind the attacker, its target beyond.
      const push = Math.min(0.8, t * 0.5);
      return { eye: at(from[0] - fx * (4.2 - push), 2.5, rz * 2.9), look: at(to[0] * 0.4, 1, 0) };
    }
    case 'impact': {
      const distance = 5.2 - Math.min(0.5, t * 0.2);
      return { eye: at(from[0] - fx * distance * 0.6, 1.7, rz * distance * 0.8), look: at(from[0], 1.1, 0) };
    }
    default:
      // The intro's side shot of the two trainers meeting eyes (the wipe and the panel are drawn over it).
      return { eye: at(mix(-1, 0.2, clamp(t / 4, 0, 1)), 1.9, 8.4), look: at(0, 1.4, -1) };
  }
}

/** Index of the shot playing at `now` (the last one if the sequence is over). */
export function indexAt(shots: readonly Shot[], now: number): number {
  let i = shots.length - 1;
  while (i > 0 && shots[i].start > now) i--;
  return i;
}

/** The camera at `now`: a shot that does not cut blends from the previous one, which keeps moving meanwhile. */
export function poseAt(shots: readonly Shot[], now: number): Pose {
  const i = indexAt(shots, now);
  const shot = shots[i];
  const t = Math.max(0, now - shot.start);
  const pose = frame(shot, t);
  const blend = Math.min(BLEND, shot.length / 2);
  const previous = shots[i - 1];
  if (shot.cut || !previous || t >= blend) return pose;
  const before = frame(previous, now - previous.start);
  const k = smooth(t / blend);
  return { eye: mixRound(before.eye, pose.eye, k), look: mixVec(before.look, pose.look, k) };
}

export const endOf = (shots: readonly Shot[]) => {
  const last = shots[shots.length - 1];
  return last ? last.start + last.length : 0;
};

/**
 * Appends random choosing shots until the sequence reaches `until`, never twice the same in a row; about one in three
 * cuts, the others blend (as in the mod).
 */
export function plan(shots: Shot[], until: number, next: () => number, now = 0): Shot[] {
  while (endOf(shots) < until || !shots.length) {
    const last = shots[shots.length - 1];
    const choices = CHOOSING.filter((kind) => kind !== last?.kind);
    shots.push({
      kind: choices[Math.floor(next() * choices.length)],
      side: next() < 0.5 ? 1 : -1,
      turn: next() < 0.5 ? 1 : -1,
      start: last ? last.start + last.length : now,
      length: SHORTEST_CHOOSING + next() * (LONGEST_CHOOSING - SHORTEST_CHOOSING),
      cut: !last || next() < 0.3,
    });
  }
  return shots;
}

export type Cue = Pick<Shot, 'kind' | 'side' | 'turn' | 'length' | 'cut'>;

/** Drops what was planned from `now` on and puts these shots there; the shot playing is shortened to end here. */
export function splice(shots: Shot[], now: number, cues: readonly Cue[]): Shot[] {
  const kept = shots.filter((shot) => shot.start < now);
  const current = kept[kept.length - 1];
  if (current) current.length = Math.min(current.length, now - current.start);
  let start = now;
  for (const cue of cues) {
    kept.push({ ...cue, start });
    start += cue.length;
  }
  return kept;
}

/** Forgets the shots that ended more than `keep` seconds ago, always leaving one for the blend. */
export function prune(shots: Shot[], now: number, keep = 8): Shot[] {
  let drop = 0;
  while (drop < shots.length - 2 && shots[drop].start + shots[drop].length < now - keep) drop++;
  return drop ? shots.slice(drop) : shots;
}

export const ATTACKS = ['charge', 'flames', 'bolt', 'finale'] as const;
export type AttackId = (typeof ATTACKS)[number];

export interface AttackPlan {
  /** Seconds from the click to the hit. */
  hit: number;
  /** Seconds before the camera goes back to choosing shots. */
  length: number;
  /** Slow motion round the hit: from, to and the speed of time. */
  slow: { from: number; to: number; rate: number };
  cues: Cue[];
}

/** A move is two shots, behind the attacker then on the target; the finale takes three acts. */
export function attackPlan(id: AttackId, side: 1 | -1, turn: 1 | -1): AttackPlan {
  const other = side === 1 ? -1 : 1;
  const hit = { charge: 1.1, flames: 1.35, bolt: 1.2, finale: 3 }[id];
  const hold = id === 'finale' ? 2.6 : 2;
  const cues: Cue[] =
    id === 'finale'
      ? [
          { kind: 'low', side, turn, length: 1.4, cut: true },
          { kind: 'windup', side, turn, length: hit - 1.4 - 0.15, cut: true },
          { kind: 'impact', side: other, turn, length: hold + 0.15, cut: true },
        ]
      : [
          { kind: 'windup', side, turn, length: hit - 0.15, cut: true },
          { kind: 'impact', side: other, turn, length: hold + 0.15, cut: true },
        ];
  return { hit, length: hit + hold, slow: { from: hit - 0.02, to: hit + 0.14, rate: 0.25 }, cues };
}

/** Speed of time `t` seconds after the start of an attack. */
export const rateAt = (attack: AttackPlan, t: number) => (t >= attack.slow.from && t < attack.slow.to ? attack.slow.rate : 1);

/** The intro, shortened from the mod's: eyes meet, wipe, challenger panel, then the two send-outs. */
export const INTRO: readonly Cue[] = [
  { kind: 'eyes', side: 1, turn: 1, length: 1.4, cut: true },
  { kind: 'wipe', side: 1, turn: 1, length: 0.5, cut: false },
  { kind: 'panel', side: 1, turn: 1, length: 1.8, cut: false },
  // The opponent comes out first, filmed from the front, then ours, over our shoulder.
  { kind: 'sendTheirs', side: -1, turn: 1, length: 1.8, cut: true },
  { kind: 'sendOurs', side: 1, turn: 1, length: 1.9, cut: true },
];
export const INTRO_LENGTH = INTRO.reduce((sum, cue) => sum + cue.length, 0);

/** Moment of a kind of shot inside the intro, in seconds from its start. */
export function introStart(kind: ShotKind): number {
  let start = 0;
  for (const cue of INTRO) {
    if (cue.kind === kind) return start;
    start += cue.length;
  }
  return start;
}

/** The part of each shot inside the window of the frieze, as shares of its width. */
export function frieze(shots: readonly Shot[], now: number, before = 3, after = 11) {
  const from = now - before;
  const width = before + after;
  return shots
    .filter((shot) => shot.length > 0.01 && shot.start + shot.length > from && shot.start < now + after)
    .map((shot) => {
      const left = clamp((shot.start - from) / width, 0, 1);
      const right = clamp((shot.start + shot.length - from) / width, 0, 1);
      return { shot, left, width: right - left, current: shot.start <= now && now < shot.start + shot.length };
    });
}
