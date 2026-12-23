/** Scene description, timeline and cache keys, ported from tools/build.py. No drawing here. */
import { hash } from '../_kit/emblem';

export type Fx = 'embers' | 'fog' | 'dust' | 'wisps' | 'snow' | 'sparks' | 'rain' | 'shadow';
export const FX: readonly Fx[] = ['embers', 'fog', 'dust', 'wisps', 'snow', 'sparks', 'rain', 'shadow'];
export type Transition = 'fade' | 'black' | 'flash' | 'cut';
export const TRANSITIONS: readonly Transition[] = ['fade', 'black', 'flash', 'cut'];
export type Ease = 'linear' | 'inOutSine' | 'outCubic' | 'inCubic';
export const EASES: readonly Ease[] = ['inOutSine', 'linear', 'outCubic', 'inCubic'];
export type Enter = 'fade' | 'left' | 'right' | 'rise' | 'drop' | 'pop' | 'none';

export interface Line { who: string; text: string; gap?: number }
export interface Element {
  name: string; prompt: string; seed: number; x: number; y: number; h: number; depth?: number; anchor?: 'center';
  enter?: Enter; enter_at?: number; float?: number; sway?: number; pulse?: number; spin?: number; pivot?: [number, number];
  glow?: string; glow_size?: number; glow_pulse?: number;
}
export interface Shot {
  id: string;
  transition: { type: Transition; dur: number };
  pad?: [number, number];
  min?: number;
  lines?: Line[];
  bg?: { prompt: string; seed: number; parallax: boolean };
  elements?: Element[];
  camera: { from: [number, number, number]; to: [number, number, number]; ease: Ease; shake: number };
  grade?: { tint: string; amount: number; brightness?: number; saturate?: number };
  lights?: { x: number; y: number; r: number; color: string; strength: number; flicker?: boolean }[];
  fx?: Fx[];
  fx_color?: string;
  flashes?: { t: number; color: string; bolt?: number; strength?: number }[];
  card?: { title: string; subtitle?: string; color: string };
}
export interface Scene {
  id: string; title: string; lang: 'fr' | 'en'; width: number; height: number; fps: number;
  voices: Record<string, { speaker: string; fx?: string }>;
  music: { prompt: string; volume: number };
  shots: Shot[];
}
export interface Timed { shot: Shot; start: number; end: number }
export interface Subtitle { start: number; end: number; text: string }
export interface Timeline { shots: Timed[]; subtitles: Subtitle[]; duration: number }

/** The demo has no sound: the length of a voice line is estimated from its text. */
export const voiceSeconds = (text: string) => Math.round((0.5 + text.length * 0.062) * 100) / 100;

/** Same rule as build.py: a shot lasts as long as its voice lines, padding included, and never less than `min`. */
export function timeline(scene: Scene): Timeline {
  let t = 0;
  const shots: Timed[] = [];
  const subtitles: Subtitle[] = [];
  for (const shot of scene.shots) {
    const [padIn, padOut] = shot.pad ?? [0.8, 1];
    let cursor = t + padIn;
    for (const line of shot.lines ?? []) {
      const length = voiceSeconds(line.text);
      subtitles.push({ start: cursor, end: cursor + length + 0.2, text: line.text });
      cursor += length + (line.gap ?? 0.45);
    }
    const length = Math.max(shot.min ?? 3, cursor - t + padOut - (shot.lines?.length ? 0.45 : 0));
    shots.push({ shot, start: t, end: t + length });
    t += length;
  }
  return { shots, subtitles, duration: Math.round(t * 1000) / 1000 };
}

export function shotAt(tl: Timeline, t: number) {
  const i = tl.shots.findIndex((s) => t >= s.start && t < s.end);
  return i >= 0 ? i : tl.shots.length - 1;
}

/** Moves by whole frames, staying inside the clip. */
export function step(t: number, frames: number, fps: number, duration: number) {
  const next = (Math.round(t * fps) + frames) / fps;
  return Math.min(Math.max(0, next), Math.max(0, duration - 1 / fps));
}

export const key = (value: unknown) => (hash(JSON.stringify(value)) >>> 0).toString(16).padStart(8, '0');

export interface Asset { kind: 'voice' | 'image'; file: string; label: string }

/** Every file the build needs. The name is made from what produces it, so an unchanged input is never redone. */
export function assets(scene: Scene): Asset[] {
  const out: Asset[] = [];
  for (const shot of scene.shots) {
    for (const line of shot.lines ?? []) out.push({ kind: 'voice', file: `${key({ text: line.text, voice: scene.voices[line.who], lang: scene.lang })}.wav`, label: line.text });
    if (shot.bg) out.push({ kind: 'image', file: `${shot.id}_bg_${key({ p: shot.bg.prompt, seed: shot.bg.seed })}.png`, label: shot.bg.prompt });
    for (const e of shot.elements ?? []) out.push({ kind: 'image', file: `${shot.id}_${e.name}_${key({ p: e.prompt, seed: e.seed })}.png`, label: e.prompt });
  }
  return out;
}

export const missing = (scene: Scene, cache: ReadonlySet<string>) => assets(scene).filter((a) => !cache.has(a.file));

export interface YamlLine { depth: number; text: string }

const scalar = (value: unknown): string => {
  if (Array.isArray(value)) return `[${value.map(scalar).join(', ')}]`;
  if (value && typeof value === 'object') return `{ ${Object.entries(value).filter(([, v]) => v !== undefined).map(([k, v]) => `${k}: ${scalar(v)}`).join(', ')} }`;
  return typeof value === 'string' && !/^[\p{L}\d_]+$/u.test(value) ? JSON.stringify(value) : String(value);
};

/** The part of scene.yaml that describes one shot, written the way the project writes it. */
export function yaml(scene: Scene, index: number): YamlLine[] {
  const shot = scene.shots[index];
  const out: YamlLine[] = [];
  const add = (depth: number, text: string) => out.push({ depth, text });
  add(0, `title: ${scalar(scene.title)}`);
  add(0, `lang: ${scene.lang}`);
  add(0, `width: ${scene.width}`);
  add(0, `height: ${scene.height}`);
  add(0, `fps: ${scene.fps}`);
  add(0, 'shots:');
  add(1, `- id: ${shot.id}`);
  for (const [name, value] of Object.entries(shot)) {
    if (name === 'id' || value === undefined || (Array.isArray(value) && !value.length)) continue;
    if (name === 'lines' || name === 'elements' || name === 'lights' || name === 'flashes') {
      add(2, `${name}:`);
      for (const item of value as object[]) add(3, `- ${scalar(item)}`);
    } else add(2, `${name}: ${scalar(value)}`);
  }
  return out;
}
