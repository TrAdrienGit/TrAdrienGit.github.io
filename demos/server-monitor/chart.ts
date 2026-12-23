import { h, s } from '../_kit/dom';

export interface Series {
  values: number[];
  name: string;
  /** 'main' is the accent line with its wash, 'second' a quiet line. */
  tone: 'main' | 'second';
}

interface Options {
  label: string;
  format(value: number): string;
  /** Text of the x position of a value, for the tooltip and the two ends of the axis. */
  when(index: number, count: number): string;
  height?: number;
}

const LEFT = 34;
const TOP = 8;
const BOTTOM = 20;

/** Line chart with a fixed scale, a crosshair and a tooltip. Arrow keys move the crosshair. */
export function chart(options: Options) {
  const svg = s('svg', { class: 'plot', tabindex: 0, role: 'img', 'aria-label': options.label });
  const tip = h('div', { class: 'tip', hidden: true });
  const element = h('div', { class: 'chart', style: `height:${options.height ?? 120}px` }, svg, tip);
  let series: Series[] = [];
  let min = 0;
  let max = 100;
  let thresholds: number[] = [];
  let focus = -1;

  function paint() {
    const width = svg.clientWidth || 300;
    const height = svg.clientHeight || 120;
    const count = series[0]?.values.length ?? 0;
    const x = (i: number) => LEFT + (count < 2 ? 0 : (i / (count - 1)) * (width - LEFT - 6));
    const y = (v: number) => TOP + (1 - (Math.min(max, Math.max(min, v)) - min) / (max - min)) * (height - TOP - BOTTOM);
    const path = (values: number[]) => `M${values.map((v, i) => `${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join('L')}`;
    svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
    const steps = [min, (min + max) / 2, max];
    svg.replaceChildren(
      ...steps.map((v) => s('g', { class: 'grid' }, s('line', { x1: LEFT, x2: width, y1: y(v), y2: y(v) }), s('text', { x: LEFT - 6, y: y(v) + 4, 'text-anchor': 'end' }, Math.round(v)))),
      ...thresholds.map((v, i) => s('line', { class: i ? 'limit bad' : 'limit warn', x1: LEFT, x2: width, y1: y(v), y2: y(v) })),
      ...(count
        ? [
            s('text', { x: LEFT, y: height - 4 }, options.when(0, count)),
            s('text', { x: width - 2, y: height - 4, 'text-anchor': 'end' }, options.when(count - 1, count)),
          ]
        : []),
      ...series.flatMap((line) => {
        if (!line.values.length) return [];
        const d = path(line.values);
        return [
          ...(line.tone === 'main' ? [s('path', { class: 'area', d: `${d}L${x(count - 1)} ${y(min)}L${x(0)} ${y(min)}Z` })] : []),
          s('path', { class: `line ${line.tone}`, d }),
        ];
      }),
      ...(focus >= 0 && focus < count
        ? [
            s('line', { class: 'cross', x1: x(focus), x2: x(focus), y1: TOP, y2: height - BOTTOM }),
            ...series.map((line) => s('circle', { class: line.tone, cx: x(focus), cy: y(line.values[focus]), r: 4 })),
          ]
        : []),
    );
    tip.hidden = focus < 0 || focus >= count;
    if (tip.hidden) return;
    tip.replaceChildren(
      ...series.map((line) => h('span', null, h('strong', null, options.format(line.values[focus])), series.length > 1 ? ` ${line.name}` : '')),
      h('span', { class: 'when' }, options.when(focus, count)),
    );
    const left = x(focus);
    tip.style.left = `${left > width / 2 ? left - tip.offsetWidth - 10 : left + 10}px`;
  }

  function look(clientX: number) {
    const box = svg.getBoundingClientRect();
    const count = series[0]?.values.length ?? 0;
    const at = (clientX - box.left - LEFT) / (box.width - LEFT - 6);
    focus = Math.min(count - 1, Math.max(0, Math.round(at * (count - 1))));
    paint();
  }
  const leave = () => {
    focus = -1;
    paint();
  };
  svg.addEventListener('pointermove', (e) => look(e.clientX));
  svg.addEventListener('pointerdown', (e) => look(e.clientX));
  svg.addEventListener('pointerleave', leave);
  svg.addEventListener('blur', leave);
  svg.addEventListener('keydown', (e) => {
    const move = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    const count = series[0]?.values.length ?? 0;
    if (!move || !count) return;
    e.preventDefault();
    focus = focus < 0 ? count - 1 : Math.min(count - 1, Math.max(0, focus + move));
    paint();
  });
  new ResizeObserver(paint).observe(svg);

  return {
    element,
    show(next: Series[], scale: { min?: number; max?: number; thresholds?: number[] } = {}) {
      series = next;
      min = scale.min ?? 0;
      max = scale.max ?? 100;
      thresholds = scale.thresholds ?? [];
      paint();
    },
  };
}
