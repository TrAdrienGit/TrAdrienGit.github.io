import { emblem } from '../_kit/emblem';
import { h, s } from '../_kit/dom';
import { axis, METRICS, trend, type Game, type Metric } from './stats';

interface Options {
  format(metric: Metric, value: number): string;
  result(game: Game): string;
  onFocus(game: Game | null): void;
  summary(metric: Metric, games: Game[]): string;
  still: boolean;
}

const PAD = { top: 18, right: 18, bottom: 26, left: 44 };

/** Evolution of one figure game after game, with its trend line. */
export function chart(options: Options) {
  const svg = s('svg', { class: 'plot', tabindex: 0, role: 'img' });
  const tip = h('div', { class: 'tip', hidden: true });
  const element = h('div', { class: 'chart' }, svg, tip);
  let games: Game[] = [];
  let metric: Metric = 'participation';
  let shown: number[] = [];
  let top = 1;
  let focus = -1;
  let frame = 0;

  const size = () => ({ width: svg.clientWidth || 600, height: svg.clientHeight || 300 });
  const place = (i: number, value: number) => {
    const { width, height } = size();
    const span = width - PAD.left - PAD.right;
    const x = PAD.left + (games.length < 2 ? span / 2 : (i / (games.length - 1)) * span);
    return [x, height - PAD.bottom - (value / top) * (height - PAD.top - PAD.bottom)] as const;
  };

  function paint() {
    const { width, height } = size();
    svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
    const base = height - PAD.bottom;
    const points = shown.map((v, i) => place(i, v));
    const line = points.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L');
    const slope = trend(shown);
    const every = Math.max(1, Math.ceil(games.length / Math.max(4, width / 70)));
    svg.replaceChildren(
      ...axis(top).steps.map((v) => {
        const y = place(0, v)[1];
        return s('g', { class: 'grid' }, s('line', { x1: PAD.left, x2: width - PAD.right, y1: y, y2: y }), s('text', { x: PAD.left - 10, y: y + 4, 'text-anchor': 'end' }, options.format(metric, v)));
      }),
      ...games.flatMap((_, i) => (i % every ? [] : [s('text', { class: 'tick', x: place(i, 0)[0], y: height - 6, 'text-anchor': 'middle' }, i + 1)])),
      s('path', { class: 'area', d: points.length ? `M${points[0][0]} ${base}L${line}L${points.at(-1)![0]} ${base}Z` : '' }),
      s('path', { class: 'line', d: points.length ? `M${line}` : '' }),
      ...(slope ? [s('line', { class: 'trend', x1: place(0, 0)[0], x2: place(games.length - 1, 0)[0], y1: place(0, slope.start)[1], y2: place(0, slope.end)[1] })] : []),
      ...(focus >= 0 && points[focus] ? [s('line', { class: 'cross', x1: points[focus][0], x2: points[focus][0], y1: PAD.top, y2: base })] : []),
      ...points.map(([x, y], i) => s('circle', { class: `${games[i].win ? 'win' : 'loss'}${i === focus ? ' on' : ''}`, cx: x, cy: y, r: i === focus ? 8 : 5 })),
    );
    svg.setAttribute('aria-label', options.summary(metric, games));
  }

  function look(i: number, tell = true) {
    focus = i;
    const game = games[i];
    tip.hidden = !game;
    if (game) {
      tip.replaceChildren(
        emblem(game.champion),
        h('strong', null, options.format(metric, METRICS[metric](game))),
        h('span', null, `${game.kills} / ${game.deaths} / ${game.assists}`),
        h('span', null, `${game.champion}, ${options.result(game)}`),
      );
      const [x, y] = place(i, METRICS[metric](game));
      const { width } = size();
      const w = tip.offsetWidth;
      tip.style.left = `${Math.min(Math.max(x - w / 2, 4), width - w - 4)}px`;
      tip.style.top = `${y - tip.offsetHeight - 16 < 0 ? y + 18 : y - tip.offsetHeight - 16}px`;
    }
    paint();
    if (tell) options.onFocus(game ?? null);
  }

  /** Values slide from the old curve to the new one. */
  function show(next: Game[], name: Metric) {
    const before = shown;
    const oldTop = top;
    games = next;
    metric = name;
    focus = -1;
    tip.hidden = true;
    const target = games.map(METRICS[metric]);
    const goal = axis(metric === 'participation' ? 100 : Math.max(1, ...target) * 1.08).max;
    cancelAnimationFrame(frame);
    if (options.still || !before.length || !target.length) {
      shown = target;
      top = goal;
      return paint();
    }
    // Share of the height each point had on the old curve, stretched to the new number of games.
    const from = target.map((_, i) => before[Math.round((i / Math.max(1, target.length - 1)) * (before.length - 1))] / oldTop);
    top = goal;
    const start = performance.now();
    const step = (now: number) => {
      const t = Math.min(1, Math.max(0, now - start) / 420);
      const ease = 1 - (1 - t) ** 3;
      shown = target.map((v, i) => from[i] * goal * (1 - ease) + v * ease);
      paint();
      if (t < 1) frame = requestAnimationFrame(step);
    };
    step(start);
  }

  svg.addEventListener('pointermove', (event) => {
    if (!games.length) return;
    const { width } = size();
    const at = (event.offsetX - PAD.left) / (width - PAD.left - PAD.right);
    const i = Math.min(games.length - 1, Math.max(0, Math.round(at * (games.length - 1))));
    if (i !== focus) look(i);
  });
  svg.addEventListener('pointerleave', () => look(-1));
  svg.addEventListener('blur', () => look(-1));
  svg.addEventListener('keydown', (event) => {
    const move = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
    if (!move || !games.length) return;
    event.preventDefault();
    look(focus < 0 ? games.length - 1 : Math.min(games.length - 1, Math.max(0, focus + move)));
  });
  new ResizeObserver(() => paint()).observe(svg);

  return { element, show, focus: (game: Game | null) => look(game ? games.indexOf(game) : -1, false) };
}
