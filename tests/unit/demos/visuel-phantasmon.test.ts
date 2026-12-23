import { describe, expect, it } from 'vitest';
import { assets, missing, shotAt, step, timeline, voiceSeconds, yaml, type Scene } from '../../../demos/visuel-phantasmon/scene';
import { scenes } from '../../../demos/visuel-phantasmon/scenes';

const clip = (): Scene => ({
  id: 'clip', title: 'Clip', lang: 'fr', width: 1080, height: 1920, fps: 30, voices: { n: { speaker: 'A' } }, music: { prompt: 'p', volume: 0.5 },
  shots: [
    { id: 's01', transition: { type: 'cut', dur: 0 }, lines: [{ who: 'n', text: 'Bonjour à tous.' }], bg: { prompt: 'sea', seed: 1, parallax: true }, camera: { from: [1, 0, 0], to: [1.1, 0, 0], ease: 'linear', shake: 0 } },
    { id: 's02', transition: { type: 'fade', dur: 1 }, camera: { from: [1, 0, 0], to: [1, 0, 0], ease: 'linear', shake: 0 } },
  ],
});

describe('Visuel-Phantasmon demo', () => {
  it('makes a shot last as long as its lines, with the padding of build.py', () => {
    const tl = timeline(clip());
    const first = 0.8 + voiceSeconds('Bonjour à tous.') + 0.45 + 1 - 0.45;
    expect(tl.shots[0].end).toBeCloseTo(first);
    expect(tl.shots[1].end - tl.shots[1].start).toBeCloseTo(3);
    expect(tl.subtitles[0].start).toBeCloseTo(0.8);
    expect(shotAt(tl, first + 0.1)).toBe(1);
    expect(shotAt(tl, 999)).toBe(1);
  });

  it('steps by whole frames without leaving the clip', () => {
    expect(step(1, 1, 30, 10)).toBeCloseTo(31 / 30);
    expect(step(0, -1, 30, 10)).toBe(0);
    expect(step(9.99, 5, 30, 10)).toBeCloseTo(10 - 1 / 30);
  });

  it('only redoes the files whose inputs changed', () => {
    const scene = clip();
    const cache = new Set(assets(scene).map((a) => a.file));
    scene.shots[0].camera.to = [1.4, 0, 0];
    expect(missing(scene, cache)).toEqual([]);
    scene.shots[0].lines![0].text = 'Autre chose.';
    expect(missing(scene, cache).map((a) => a.kind)).toEqual(['voice']);
    scene.shots[0].bg!.seed = 2;
    expect(missing(scene, cache).map((a) => a.kind)).toEqual(['voice', 'image']);
    scene.shots[0].lines![0].text = 'Bonjour à tous.';
    expect(missing(scene, cache).map((a) => a.kind)).toEqual(['image']);
  });

  it('writes the shot with the keys of scene.yaml', () => {
    const text = yaml(clip(), 0).map((l) => l.text);
    expect(text).toContain('camera: { from: [1, 0, 0], to: [1.1, 0, 0], ease: linear, shake: 0 }');
    expect(text).toContain('- { who: n, text: "Bonjour à tous." }');
  });

  it('has valid invented scenes in both languages', () => {
    for (const lang of ['fr', 'en'] as const)
      for (const scene of scenes(lang)) {
        expect(timeline(scene).duration).toBeGreaterThan(6);
        expect(new Set(scene.shots.map((s) => s.id)).size).toBe(scene.shots.length);
        for (const line of scene.shots.flatMap((s) => s.lines ?? [])) expect(scene.voices[line.who]).toBeDefined();
      }
  });
});
