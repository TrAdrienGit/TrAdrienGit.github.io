// Three made-up detectors. Each one degrades the expected boxes in its own way; the figures are then computed from
// what they return, never written by hand.
import { random } from '../_kit/random';
import { HEIGHT, WIDTH, type Box, type Cls, type Condition, type Scene } from './data';

export interface Detection {
  cls: Cls;
  box: Box;
  score: number;
}
export interface Model {
  id: string;
  name: string;
  seed: number;
  /** Invented mean time per image, in milliseconds. */
  time: number;
  find: Record<Cls, number>;
  penalty: Record<Condition, number>;
  jitter: number;
  duplicates: number;
  ghosts: number;
  confusion: number;
  confidence: number;
}

export const MODELS: readonly Model[] = [
  {
    id: 'linotte', name: 'Linotte', seed: 11, time: 12, find: { product: 0.9, gap: 0.72, label: 0.74 },
    penalty: { normal: 0, dim: 0.2, glare: 0.16, dense: 0.14 }, jitter: 0.09, duplicates: 0.07, ghosts: 2.4, confusion: 0.035, confidence: 0.7,
  },
  {
    id: 'milan', name: 'Milan', seed: 23, time: 31, find: { product: 0.965, gap: 0.88, label: 0.91 },
    penalty: { normal: 0, dim: 0.11, glare: 0.1, dense: 0.06 }, jitter: 0.055, duplicates: 0.035, ghosts: 1.1, confusion: 0.018, confidence: 0.8,
  },
  {
    id: 'hibou', name: 'Hibou', seed: 37, time: 88, find: { product: 0.985, gap: 0.95, label: 0.96 },
    penalty: { normal: 0, dim: 0.05, glare: 0.07, dense: 0.02 }, jitter: 0.032, duplicates: 0.018, ghosts: 0.5, confusion: 0.007, confidence: 0.86,
  },
];

const clamp = (v: number, min = 0.03, max = 0.99) => Math.min(max, Math.max(min, v));
const round = (v: number) => Math.round(v * 100) / 100;

export function detect(model: Model, scene: Scene): { detections: Detection[]; time: number } {
  const r = random(model.seed * 7919 + scene.id * 613);
  /** Roughly normal, centred on 0. */
  const noise = () => r.next() + r.next() + r.next() - 1.5;
  const move = (box: Box, amount: number): Box => ({
    x: round(box.x + noise() * amount * box.w),
    y: round(box.y + noise() * amount * box.h),
    w: round(box.w * (1 + noise() * amount)),
    h: round(box.h * (1 + noise() * amount)),
  });
  const penalty = model.penalty[scene.condition];
  const detections: Detection[] = [];
  const add = (cls: Cls, box: Box, score: number) => detections.push({ cls, box, score: round(clamp(score)) });

  for (const truth of scene.truths) {
    const difficulty = penalty + (truth.hidden ? 0.24 : 0);
    const found = r.next() < model.find[truth.cls] - difficulty;
    if (found) {
      // Now and then the box lands far off, which makes it unusable.
      const off = r.next() < model.jitter * 0.55;
      add(truth.cls, move(truth.box, off ? 0.42 : model.jitter), model.confidence + noise() * 0.28 - difficulty * 0.6 - (off ? 0.12 : 0));
      if (r.next() < model.duplicates) add(truth.cls, move(truth.box, model.jitter * 2), model.confidence - 0.22 + noise() * 0.3);
    } else if (r.next() < 0.5) add(truth.cls, move(truth.box, model.jitter * 1.3), 0.24 + noise() * 0.24);
    if (truth.cls === 'product' && r.next() < model.confusion) add('gap', move(truth.box, model.jitter), 0.45 + noise() * 0.4);
  }
  const ghosts = Math.floor(model.ghosts + r.next() + penalty * 6);
  for (let i = 0; i < ghosts; i++) {
    const cls = r.pick(['product', 'product', 'label', 'gap'] as const);
    const [w, h] = cls === 'label' ? [36, 15] : [r.between(32, 70), r.between(44, 90)];
    add(cls, { x: round(r.between(8, WIDTH - w - 8)), y: round(r.between(30, HEIGHT - h - 8)), w: round(w), h: round(h) }, 0.3 + noise() * 0.34);
  }
  return { detections, time: round(model.time * (1 + noise() * 0.12 + (scene.condition === 'dense' ? 0.14 : 0))) };
}
