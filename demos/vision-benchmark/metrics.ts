// The measurements: overlap of two boxes, matching of detections to expected boxes, precision and recall, mAP.
import type { Box, Cls, Truth } from './data';
import type { Detection } from './models';

/** Overlap needed between a found box and an expected box to count as a hit. */
export const MATCH_IOU = 0.5;
/** Under this overlap, two boxes are about two different things. */
const NEAR_IOU = 0.1;

export function intersection(a: Box, b: Box): Box | null {
  const x = Math.max(a.x, b.x);
  const y = Math.max(a.y, b.y);
  const w = Math.min(a.x + a.w, b.x + b.w) - x;
  const h = Math.min(a.y + a.h, b.y + b.h) - y;
  return w > 0 && h > 0 ? { x, y, w, h } : null;
}

export function iou(a: Box, b: Box): number {
  const common = intersection(a, b);
  if (!common) return 0;
  const area = common.w * common.h;
  return area / (a.w * a.h + b.w * b.h - area);
}

export interface Match {
  detection: Detection;
  /** Expected box taken by this detection, null for a false alarm. */
  truth: Truth | null;
}

/**
 * Greedy matching, best score first: each detection takes the free expected box of its class that it overlaps most.
 * Raising the threshold only removes the last ones, so one matching serves every threshold.
 */
export function match(detections: readonly Detection[], truths: readonly Truth[]): Match[] {
  const taken = new Set<Truth>();
  return [...detections]
    .sort((a, b) => b.score - a.score)
    .map((detection) => {
      let best: Truth | null = null;
      let overlap = MATCH_IOU;
      for (const truth of truths) {
        if (truth.cls !== detection.cls || taken.has(truth)) continue;
        const value = iou(detection.box, truth.box);
        if (value >= overlap) [best, overlap] = [truth, value];
      }
      if (best) taken.add(best);
      return { detection, truth: best };
    });
}

export interface ImageResult {
  truths: readonly Truth[];
  matches: readonly Match[];
}

export interface Point {
  score: number;
  precision: number;
  recall: number;
}

/** One point per detection, from the most confident to the least, over all the images together. */
export function curve(images: readonly ImageResult[], cls: Cls): Point[] {
  const total = images.reduce((sum, i) => sum + i.truths.filter((t) => t.cls === cls).length, 0);
  if (!total) return [];
  const pooled = images.flatMap((i) => i.matches.filter((m) => m.detection.cls === cls)).sort((a, b) => b.detection.score - a.detection.score);
  let hits = 0;
  return pooled.map((m, i) => {
    if (m.truth) hits++;
    return { score: m.detection.score, precision: hits / (i + 1), recall: hits / total };
  });
}

/** Area under the curve, each precision replaced by the best one reached at this recall or further. */
export function averagePrecision(points: readonly Point[]): number {
  let area = 0;
  let best = 0;
  for (let i = points.length - 1; i >= 0; i--) {
    best = Math.max(best, points[i].precision);
    area += (points[i].recall - (i ? points[i - 1].recall : 0)) * best;
  }
  return area;
}

export function meanAveragePrecision(images: readonly ImageResult[], classes: readonly Cls[]): number | null {
  const present = classes.filter((cls) => images.some((i) => i.truths.some((t) => t.cls === cls)));
  return present.length ? present.reduce((sum, cls) => sum + averagePrecision(curve(images, cls)), 0) / present.length : null;
}

export interface Score {
  hits: number;
  alarms: number;
  misses: number;
  /** Null when there is nothing to divide by. */
  precision: number | null;
  recall: number | null;
}

export function score(images: readonly ImageResult[], classes: readonly Cls[], threshold: number): Score {
  let hits = 0;
  let alarms = 0;
  let total = 0;
  for (const image of images) {
    total += image.truths.filter((t) => classes.includes(t.cls)).length;
    for (const m of image.matches) {
      if (m.detection.score < threshold || !classes.includes(m.detection.cls)) continue;
      if (m.truth) hits++;
      else alarms++;
    }
  }
  return { hits, alarms, misses: total - hits, precision: hits + alarms ? hits / (hits + alarms) : null, recall: total ? hits / total : null };
}

/** Precision and recall of all the chosen classes together, for one line per model. */
export function pooledCurve(images: readonly ImageResult[], classes: readonly Cls[]): Point[] {
  const total = images.reduce((sum, i) => sum + i.truths.filter((t) => classes.includes(t.cls)).length, 0);
  if (!total) return [];
  const pooled = images.flatMap((i) => i.matches.filter((m) => classes.includes(m.detection.cls))).sort((a, b) => b.detection.score - a.detection.score);
  let hits = 0;
  return pooled.map((m, i) => {
    if (m.truth) hits++;
    return { score: m.detection.score, precision: hits / (i + 1), recall: hits / total };
  });
}

export type ErrorKind = 'missed' | 'below' | 'shifted' | 'duplicate' | 'class' | 'background';
export interface Mistake {
  kind: ErrorKind;
  cls: Cls;
  expected: Box | null;
  found: Detection | null;
  iou: number;
}

/** What went wrong on one image at this threshold, each mistake with the boxes that explain it. */
export function mistakes(image: ImageResult, classes: readonly Cls[], threshold: number): Mistake[] {
  const shown = image.matches.filter((m) => m.detection.score >= threshold);
  const matched = new Set(shown.map((m) => m.truth).filter(Boolean));
  const alarms = shown.filter((m) => !m.truth && classes.includes(m.detection.cls)).map((m) => m.detection);
  const used = new Set<Detection>();
  const list: Mistake[] = [];

  for (const truth of image.truths) {
    if (!classes.includes(truth.cls) || matched.has(truth)) continue;
    const base = { cls: truth.cls, expected: truth.box };
    const near = alarms
      .filter((d) => d.cls === truth.cls && !used.has(d))
      .map((d) => ({ found: d, iou: iou(d.box, truth.box) }))
      .filter((n) => n.iou >= NEAR_IOU && n.iou < MATCH_IOU)
      .sort((a, b) => b.iou - a.iou)[0];
    if (near) {
      used.add(near.found);
      list.push({ ...base, kind: 'shifted', ...near });
      continue;
    }
    const below = image.matches.find((m) => m.truth === truth && m.detection.score < threshold);
    if (below) list.push({ ...base, kind: 'below', found: below.detection, iou: iou(below.detection.box, truth.box) });
    else list.push({ ...base, kind: 'missed', found: null, iou: 0 });
  }

  for (const found of alarms) {
    if (used.has(found)) continue;
    const best = image.truths.map((t) => ({ truth: t, iou: iou(found.box, t.box) })).sort((a, b) => b.iou - a.iou)[0];
    const overlap = best?.iou ?? 0;
    const kind: ErrorKind = overlap >= MATCH_IOU ? (best.truth.cls === found.cls ? 'duplicate' : 'class') : overlap >= NEAR_IOU && best.truth.cls === found.cls ? 'shifted' : 'background';
    list.push({ kind, cls: found.cls, expected: kind === 'background' ? null : best.truth.box, found, iou: kind === 'background' ? 0 : overlap });
  }
  return list;
}
