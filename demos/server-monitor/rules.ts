// Thresholds, states and alerts: the rules of the original page, kept apart from the display.

export type Level = 'ok' | 'warn' | 'bad';

/** Usage bars: orange above 75 %, red above 90 %. */
export const usageLevel = (percent: number): Level => (percent > 90 ? 'bad' : percent > 75 ? 'warn' : 'ok');

/** Temperatures follow the limit given by the sensor, or 75 and 90 degrees when it gives none. */
export const tempLevel = (celsius: number, high?: number): Level =>
  celsius >= (high || 90) ? 'bad' : celsius >= (high ? high - 10 : 75) ? 'warn' : 'ok';

export type UnitActive = 'active' | 'inactive' | 'activating' | 'deactivating' | 'failed';

export interface Unit {
  unit: string;
  group: string;
  active: UnitActive;
  enabled: boolean;
  protected?: boolean;
  timer?: boolean;
  /** Seconds of simulated time at the last start. */
  since: number;
  memory: number;
}

export type UnitState = 'online' | 'planned' | 'failed' | 'offline' | 'starting' | 'stopped';

export function unitState(u: Pick<Unit, 'active' | 'enabled' | 'timer'>): { state: UnitState; level: Level } {
  if (u.active === 'active') return { state: u.timer ? 'planned' : 'online', level: 'ok' };
  if (u.active === 'failed') return { state: 'failed', level: 'bad' };
  if (u.active === 'activating') return { state: 'starting', level: 'warn' };
  if (u.enabled && !u.timer) return { state: 'offline', level: 'bad' };
  return { state: 'stopped', level: 'warn' };
}

/** Counts shown above the list: what runs, and what should run but does not. */
export function unitSummary(units: Unit[]) {
  let up = 0;
  let down = 0;
  for (const u of units) {
    if (u.timer) continue;
    if (u.active === 'active') up++;
    else if (u.enabled) down++;
  }
  return { up, down };
}

export type Alert =
  | { kind: 'service'; id: string; level: Level }
  | { kind: 'cpu' | 'ram' | 'vram' | 'temp' | 'disk'; value: number; level: Level; id: string };

export interface Readings {
  cpu: number;
  ram: number;
  vram: number;
  temp: number;
  disks: { mount: string; percent: number }[];
  /** Services that are expected to run permanently. */
  services: { id: string; state: 'active' | 'inactive' | 'activating' | 'deactivating' }[];
  units: Unit[];
}

/** Everything that deserves attention now, the most serious first. */
export function alerts(r: Readings): Alert[] {
  const list: Alert[] = [];
  for (const u of r.units) {
    const { state, level } = unitState(u);
    if (state === 'offline' || state === 'failed') list.push({ kind: 'service', id: u.unit, level });
  }
  for (const c of r.services) if (c.state === 'inactive') list.push({ kind: 'service', id: c.id, level: 'bad' });
  for (const kind of ['cpu', 'ram', 'vram'] as const) {
    const level = usageLevel(r[kind]);
    if (level !== 'ok') list.push({ kind, value: r[kind], level, id: kind });
  }
  const temp = tempLevel(r.temp);
  if (temp !== 'ok') list.push({ kind: 'temp', value: r.temp, level: temp, id: 'temp' });
  for (const d of r.disks) {
    const level = usageLevel(d.percent);
    if (level !== 'ok') list.push({ kind: 'disk', value: d.percent, level, id: d.mount });
  }
  return list.sort((a, b) => Number(b.level === 'bad') - Number(a.level === 'bad'));
}

export function stats(values: number[]) {
  if (!values.length) return { average: 0, min: 0, max: 0 };
  return { average: values.reduce((a, b) => a + b, 0) / values.length, min: Math.min(...values), max: Math.max(...values) };
}

export type Rect<T> = [item: T, x: number, y: number, width: number, height: number];

/** Squarified treemap, the algorithm of the original: rows are filled while their worst ratio improves. */
export function squarify<T>(nodes: T[], size: (node: T) => number, x: number, y: number, width: number, height: number): Rect<T>[] {
  const out: Rect<T>[] = [];
  const total = nodes.reduce((sum, n) => sum + size(n), 0);
  if (total <= 0 || width <= 0 || height <= 0) return out;
  const scale = (width * height) / total;
  let i = 0;
  while (i < nodes.length && width > 0.01 && height > 0.01) {
    const side = Math.min(width, height);
    const row: T[] = [];
    let sum = 0;
    let worst = Infinity;
    while (i < nodes.length) {
      const area = size(nodes[i]) * scale;
      const next = sum + area;
      const largest = row.length ? size(row[0]) * scale : area;
      const ratio = Math.max((side * side * largest) / (next * next), (next * next) / (side * side * area));
      if (ratio > worst && row.length) break;
      row.push(nodes[i++]);
      sum = next;
      worst = ratio;
    }
    const thick = sum / side;
    let offset = 0;
    for (const n of row) {
      const length = (size(n) * scale) / thick;
      if (width >= height) out.push([n, x, y + offset, thick, length]);
      else out.push([n, x + offset, y, length, thick]);
      offset += length;
    }
    if (width >= height) {
      x += thick;
      width -= thick;
    } else {
      y += thick;
      height -= thick;
    }
  }
  return out;
}
