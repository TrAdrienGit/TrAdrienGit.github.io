import { describe, expect, it } from 'vitest';
import { random } from '../../../demos/_kit/random';
import {
  ATTACKS, CHOOSING, INTRO, INTRO_LENGTH, LONGEST_CHOOSING, SHORTEST_CHOOSING, attackPlan, endOf, frame, frieze, indexAt, introStart, mixRound, plan,
  poseAt, prune, rateAt, splice, type Shot,
} from '../../../demos/battle-showtime/timeline';

const planned = (seed: number, until = 120) => plan([], until, random(seed).next);
const shot = (over: Partial<Shot>): Shot => ({ kind: 'orbit', side: 1, turn: 1, start: 0, length: 6, cut: true, ...over });

describe('Battle Showtime demo', () => {
  it('chains choosing shots with no gap and never twice the same in a row', () => {
    const shots = planned(3);
    expect(endOf(shots)).toBeGreaterThanOrEqual(120);
    shots.forEach((s, i) => {
      expect(CHOOSING).toContain(s.kind);
      expect(s.length).toBeGreaterThanOrEqual(SHORTEST_CHOOSING);
      expect(s.length).toBeLessThanOrEqual(LONGEST_CHOOSING);
      if (!i) return;
      expect(s.start).toBeCloseTo(shots[i - 1].start + shots[i - 1].length);
      expect(s.kind).not.toBe(shots[i - 1].kind);
    });
    expect(planned(3)).toEqual(shots);
  });

  it('keeps every shot above the ground and at a distance of its subject', () => {
    for (const kind of [...CHOOSING, ...INTRO.map((c) => c.kind), 'windup', 'impact'] as const) {
      for (const side of [1, -1] as const) {
        for (const t of [0, 2, 5, 9]) {
          const { eye, look } = frame({ kind, side, turn: 1, length: 6 }, t);
          expect(eye[1]).toBeGreaterThan(0.2);
          expect(Math.hypot(eye[0] - look[0], eye[1] - look[1], eye[2] - look[2])).toBeGreaterThan(3);
        }
      }
    }
  });

  it('cuts at once, and blends from the previous shot otherwise', () => {
    const first = shot({});
    const cut = shot({ kind: 'crane', start: 6 });
    expect(poseAt([first, cut], 6)).toEqual(frame(cut, 0));
    const blended = [first, { ...cut, cut: false }];
    poseAt(blended, 6).eye.forEach((value, i) => expect(value).toBeCloseTo(frame(first, 6).eye[i]));
    expect(poseAt(blended, 8.5)).toEqual(frame(cut, 2.5));
  });

  it('interrupts the plan for a move and shortens the shot playing', () => {
    const attack = attackPlan('flames', 1, 1);
    const shots = splice(planned(5), 2, attack.cues);
    expect(shots[0].length).toBeCloseTo(2);
    expect(shots.slice(1).map((s) => s.kind)).toEqual(['windup', 'impact']);
    expect(shots[indexAt(shots, 2 + attack.hit)].kind).toBe('impact');
    expect(shots[2].side).toBe(-1);
  });

  it('films every move until it is over, with a short slow motion round the hit', () => {
    for (const id of ATTACKS) {
      const attack = attackPlan(id, -1, 1);
      expect(attack.cues.reduce((sum, c) => sum + c.length, 0)).toBeCloseTo(attack.length);
      expect(attack.cues).toHaveLength(id === 'finale' ? 3 : 2);
      expect(rateAt(attack, 0)).toBe(1);
      expect(rateAt(attack, attack.hit)).toBeLessThan(1);
      expect(rateAt(attack, attack.hit + 0.5)).toBe(1);
    }
  });

  it('runs the intro in the order of the mod: eyes, panel, their send-out, ours', () => {
    expect(INTRO.map((c) => c.kind)).toEqual(['eyes', 'wipe', 'panel', 'sendTheirs', 'sendOurs']);
    expect(introStart('sendTheirs')).toBeLessThan(introStart('sendOurs'));
    expect(introStart('sendOurs')).toBeLessThan(INTRO_LENGTH);
  });

  it('forgets old shots but keeps one to blend from', () => {
    const shots = planned(7);
    const kept = prune(shots, 60);
    expect(kept.length).toBeLessThan(shots.length);
    expect(kept[indexAt(kept, 60) - 1]).toBeDefined();
    expect(prune([shot({})], 500)).toHaveLength(1);
  });

  it('lays the shots of the frieze edge to edge inside its window', () => {
    const parts = frieze(planned(9), 20);
    expect(parts.filter((p) => p.current)).toHaveLength(1);
    parts.forEach((p, i) => {
      expect(p.left).toBeGreaterThanOrEqual(0);
      expect(p.left + p.width).toBeLessThanOrEqual(1.000001);
      if (i) expect(p.left).toBeCloseTo(parts[i - 1].left + parts[i - 1].width);
    });
  });
});

describe('Battle Showtime camera blends', () => {
  it('turns round the field between opposite sides instead of flying over it', () => {
    const [x, y, z] = mixRound([0, 1, 8], [0, 3, -8], 0.5);
    expect(Math.hypot(x, z)).toBeCloseTo(8);
    expect(y).toBe(2);
  });
});
