// The two line charts of the bench, drawn at their real size so that text never shrinks.
import { s } from '../_kit/dom';
import type { Point, Score } from './metrics';

interface Frame {
  width: number;
  height: number;
  number: (v: number) => string;
}

const LEFT = 36;
const TOP = 10;
const BOTTOM = 34;

function axes(f: Frame, right: number, yMin: number, x: string, y: string) {
  const px = (v: number) => LEFT + v * (f.width - LEFT - right);
  const py = (v: number) => TOP + (1 - (v - yMin) / (1 - yMin)) * (f.height - TOP - BOTTOM);
  const svg = s('svg', { width: f.width, height: f.height, viewBox: `0 0 ${f.width} ${f.height}` });
  const step = 1 - yMin > 0.5 ? 0.2 : 0.1;
  const steps = Math.round((1 - yMin) / step);
  for (let i = 0; i <= steps; i++) {
    const v = yMin + i * step;
    svg.append(s('line', { class: 'grid', x1: LEFT, x2: px(1), y1: py(v), y2: py(v) }), s('text', { x: LEFT - 7, y: py(v) + 4, 'text-anchor': 'end' }, f.number(v)));
  }
  for (const v of [0, 0.25, 0.5, 0.75, 1]) svg.append(s('text', { x: px(v), y: f.height - BOTTOM + 17, 'text-anchor': v === 0 ? 'start' : v === 1 ? 'end' : 'middle' }, f.number(v)));
  svg.append(s('text', { class: 'axis', x: px(0.5), y: f.height - 3, 'text-anchor': 'middle' }, x), s('title', null, y));
  return { svg, px, py };
}

/** Moves labels apart vertically so that none covers another. */
export function spread(wanted: number[], gap: number, max: number): number[] {
  const order = wanted.map((y, i) => ({ y, i })).sort((a, b) => a.y - b.y);
  for (let i = 1; i < order.length; i++) order[i].y = Math.max(order[i].y, order[i - 1].y + gap);
  for (let i = order.length - 1; i >= 0; i--) order[i].y = Math.min(order[i].y, max - (order.length - 1 - i) * gap);
  const result: number[] = [];
  for (const { y, i } of order) result[i] = y;
  return result;
}

export interface Series {
  name: string;
  tone: number;
  selected: boolean;
  points: Point[];
  now: Score;
}

export function prChart(f: Frame, series: Series[], x: string, y: string) {
  // The axis starts just under the lowest precision worth showing, so the curves do not pile up at the top.
  const lows = series.flatMap((c) => c.points.filter((p) => p.recall > 0.1).map((p) => p.precision));
  const yMin = Math.min(0.8, Math.max(0, Math.floor(Math.min(1, ...lows) * 5) / 5));
  const right = 58;
  const { svg, px, py } = axes(f, right, yMin, x, y);
  const ends = series.map((c) => c.points.at(-1));
  const labels = spread(ends.map((p) => (p ? py(Math.max(yMin, p.precision)) : 0)), 16, f.height - BOTTOM);
  const clip = (v: number) => py(Math.max(yMin, v));
  [...series].sort((a, b) => Number(a.selected) - Number(b.selected)).forEach((c) => {
    const i = series.indexOf(c);
    const end = ends[i];
    if (!end) return;
    svg.append(s('path', { class: `line s${c.tone}${c.selected ? ' selected' : ''}`, d: `M${c.points.map((p) => `${px(p.recall).toFixed(1)} ${clip(p.precision).toFixed(1)}`).join('L')}` }));
    svg.append(s('path', { class: `leader s${c.tone}`, d: `M${px(end.recall)} ${clip(end.precision)}L${px(1) + 6} ${labels[i]}` }));
    svg.append(s('text', { class: c.selected ? 'name selected' : 'name', x: px(1) + 9, y: labels[i] + 4 }, c.name));
  });
  for (const c of series) {
    if (c.now.precision === null || c.now.recall === null) continue;
    svg.append(s('circle', { class: `dot s${c.tone}`, cx: px(c.now.recall), cy: clip(c.now.precision), r: c.selected ? 6 : 4.5 }));
  }
  return svg;
}

export interface Sample {
  threshold: number;
  precision: number | null;
  recall: number | null;
}

export function thresholdChart(f: Frame, samples: Sample[], tone: number, threshold: number, names: [string, string], x: string, pick: (v: number) => void) {
  const right = 74;
  const { svg, px, py } = axes(f, right, 0, x, names.join(', '));
  const path = (key: 'precision' | 'recall') => `M${samples.filter((p) => p[key] !== null).map((p) => `${px(p.threshold).toFixed(1)} ${py(p[key]!).toFixed(1)}`).join('L')}`;
  svg.append(s('path', { class: `line s${tone} selected`, d: path('precision') }), s('path', { class: 'line second selected', d: path('recall') }));
  const last = (key: 'precision' | 'recall') => [...samples].reverse().find((p) => p[key] !== null)?.[key] ?? 0;
  const [a, b] = spread([py(last('precision')), py(last('recall'))], 16, f.height - BOTTOM);
  svg.append(s('text', { class: 'name selected', x: px(1) + 8, y: a + 4 }, names[0]), s('text', { class: 'name', x: px(1) + 8, y: b + 4 }, names[1]));
  svg.append(s('line', { class: 'cursor', x1: px(threshold), x2: px(threshold), y1: TOP, y2: f.height - BOTTOM }));
  const at = samples.reduce((best, p) => (Math.abs(p.threshold - threshold) < Math.abs(best.threshold - threshold) ? p : best), samples[0]);
  if (at.precision !== null) svg.append(s('circle', { class: `dot s${tone}`, cx: px(threshold), cy: py(at.precision), r: 5 }));
  if (at.recall !== null) svg.append(s('circle', { class: 'dot second', cx: px(threshold), cy: py(at.recall), r: 5 }));
  const from = (e: PointerEvent) => pick((e.clientX - svg.getBoundingClientRect().left - LEFT) / (f.width - LEFT - right));
  svg.addEventListener('pointerdown', (e) => from(e));
  return svg;
}
