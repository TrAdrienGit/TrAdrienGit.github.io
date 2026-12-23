import { describe, expect, it } from 'vitest';
import { spread } from '../../../demos/vision-benchmark/charts';
import { CLASSES, HEIGHT, scenes, WIDTH } from '../../../demos/vision-benchmark/data';
import { averagePrecision, curve, intersection, iou, match, meanAveragePrecision, mistakes, score } from '../../../demos/vision-benchmark/metrics';
import { detect, MODELS } from '../../../demos/vision-benchmark/models';

const box = (x: number, y: number, w = 10, h = 10) => ({ x, y, w, h });
const truth = (x: number, cls: 'product' | 'gap' | 'label' = 'product') => ({ cls, box: box(x, 0), hidden: false });
const found = (x: number, value: number, cls: 'product' | 'gap' | 'label' = 'product') => ({ cls, box: box(x, 0), score: value });

describe('Vision bench demo', () => {
  it('measures the overlap of two boxes', () => {
    expect(iou(box(0, 0), box(0, 0))).toBe(1);
    expect(iou(box(0, 0), box(5, 0))).toBeCloseTo(1 / 3);
    expect(iou(box(0, 0), box(10, 0))).toBe(0);
    expect(intersection(box(0, 0), box(20, 0))).toBeNull();
  });

  it('gives each expected box to one detection only, best score first', () => {
    const truths = [truth(0)];
    const matches = match([found(1, 0.4), found(0, 0.9)], truths);
    expect(matches[0]).toMatchObject({ detection: { score: 0.9 }, truth: truths[0] });
    expect(matches[1].truth).toBeNull();
    expect(match([found(0, 0.9, 'gap')], truths)[0].truth).toBeNull();
  });

  it('computes precision, recall and average precision from the boxes', () => {
    const truths = [truth(0), truth(100)];
    // Right, wrong, right.
    const image = { truths, matches: match([found(0, 0.9), found(50, 0.8), found(100, 0.7)], truths) };
    expect(score([image], ['product'], 0.5)).toMatchObject({ hits: 2, alarms: 1, misses: 0, precision: 2 / 3, recall: 1 });
    expect(score([image], ['product'], 0.85)).toMatchObject({ hits: 1, alarms: 0, precision: 1, recall: 0.5 });
    expect(score([image], ['product'], 0.99).precision).toBeNull();
    expect(averagePrecision(curve([image], 'product'))).toBeCloseTo(0.5 + 0.5 * (2 / 3));
    expect(meanAveragePrecision([image], CLASSES)).toBeCloseTo(5 / 6);
  });

  it('names every kind of mistake', () => {
    const truths = [truth(0), truth(100), truth(200), truth(300)];
    const detections = [found(0, 0.9), found(0, 0.8), found(105, 0.7), found(200, 0.2), found(300, 0.9, 'gap'), found(500, 0.9)];
    const kinds = mistakes({ truths, matches: match(detections, truths) }, CLASSES, 0.5).map((m) => m.kind);
    expect(kinds).toEqual(['shifted', 'below', 'missed', 'class', 'background', 'duplicate']);
  });

  it('draws repeatable scenes with every expected box inside the image', () => {
    const all = scenes();
    expect(all).toEqual(scenes());
    for (const scene of all) {
      for (const { box: b } of scene.truths) {
        expect(b.x).toBeGreaterThanOrEqual(0);
        expect(b.x + b.w).toBeLessThanOrEqual(WIDTH);
        expect(b.y + b.h).toBeLessThanOrEqual(HEIGHT);
      }
      expect(scene.truths.some((t) => t.cls === 'gap')).toBe(true);
    }
  });

  it('ranks the three made-up models, the heavier one being better and slower', () => {
    const all = scenes();
    const figures = MODELS.map((model) => {
      const runs = all.map((s) => ({ truths: s.truths, ...detect(model, s) }));
      expect(detect(model, all[0])).toEqual(detect(model, all[0]));
      return { map: meanAveragePrecision(runs.map((r) => ({ truths: r.truths, matches: match(r.detections, r.truths) })), CLASSES)!, time: runs.reduce((a, r) => a + r.time, 0) };
    });
    expect(figures[0].map).toBeLessThan(figures[1].map);
    expect(figures[1].map).toBeLessThan(figures[2].map);
    expect(figures[0].time).toBeLessThan(figures[2].time);
    expect(figures[2].map).toBeLessThan(1);
  });

  it('keeps chart labels apart and inside the chart', () => {
    expect(spread([50, 52, 51], 16, 200)).toEqual([50, 82, 66]);
    const low = spread([198, 199], 16, 200);
    expect(low).toEqual([184, 200]);
  });
});
