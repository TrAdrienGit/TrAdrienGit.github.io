import './style.css';
import type { DemoContext } from '../_kit/types';
import { announce, h, s } from '../_kit/dom';
import { random } from '../_kit/random';
import { loop } from '../_kit/time';
import { announced, CELL, cout, isBorder, line, SQUARES_DRAWN, visible, WINDOW_HEIGHT, WINDOW_WIDTH, type Point } from './logic';
import { TEXT } from './text';

/** Seconds between two cells when the computation is replayed. */
const PACE = 0.045;

export default function mount({ root, lang, reducedMotion }: DemoContext) {
  const t = TEXT[lang];
  const locale = lang === 'fr' ? 'fr-FR' : 'en-GB';
  const chance = random(2020);
  let size = CELL;
  const points: Record<'a' | 'b', Point> = { a: { x: 9.6, y: 11.2 }, b: { x: 101.3, y: 52.8 } };
  let shown = Infinity;
  let pointed = 0;
  let ideal = true;
  let held: 'a' | 'b' | null = null;
  let elapsed = 0;

  const canvas = h('canvas', { role: 'img', 'aria-label': t.window });
  const inputs = (['a', 'b'] as const).map((id) => {
    const p = id.toUpperCase();
    const field = (axis: 'x' | 'y') =>
      h('input', {
        type: 'number', step: '0.1', min: '0', inputmode: 'decimal', 'aria-label': axis === 'x' ? t.x(p) : t.y(p),
        oninput: (e: Event) => {
          const value = (e.target as HTMLInputElement).valueAsNumber;
          if (Number.isFinite(value)) place(id, { ...points[id], [axis]: value }, false);
        },
      });
    return { id, x: field('x'), y: field('y'), cell: h('span') };
  });
  const range = h('input', { type: 'range', min: '6', max: '40', value: String(size), 'aria-label': t.size, oninput: () => resize(Number(range.value)) });
  const sizeValue = h('output');
  const reset = h('button', { type: 'button', onclick: () => resize(CELL) }, t.reset);
  const said = h('p');
  const verdict = h('p', { class: 'gl-verdict' });
  const count = h('h2');
  const body = h('tbody');
  const scroll = h('div', { class: 'gl-table', tabindex: 0, role: 'region', 'aria-label': t.table },
    h('table', null, h('thead', null, h('tr', null, [t.k, t.exactX, t.exactY, t.cell].map((x) => h('th', { scope: 'col' }, x)))), body));
  const close = s('svg', { role: 'img', 'aria-label': t.closeAlt });
  const toggle = h('input', { type: 'checkbox', checked: true, onchange: () => { ideal = toggle.checked; paint(); } });

  root.append(h('div', { class: 'gl' },
    h('section', { class: 'gl-main' },
      h('div', { class: 'gl-window' },
        h('header', null, h('h1', null, t.title), h('span', null, `${WINDOW_WIDTH} × ${WINDOW_HEIGHT}`)),
        canvas),
      h('div', { class: 'gl-tools' },
        h('p', null, t.hint),
        h('button', { type: 'button', class: 'gl-strong', onclick: replay }, t.replay),
        h('button', { type: 'button', onclick: step }, t.step),
        h('button', { type: 'button', onclick: another }, t.random),
        h('label', null, toggle, t.ideal)),
      h('div', { class: 'gl-constant' },
        h('div', null, h('label', null, t.size), h('strong', null, sizeValue, ` ${t.px}`), range, reset),
        h('div', null, said, verdict),
        h('p', null, t.drawn(SQUARES_DRAWN.toLocaleString(locale), (visible(CELL).x * visible(CELL).y).toLocaleString(locale)))),
    ),
    h('section', { class: 'gl-side' },
      h('div', { class: 'gl-points' }, inputs.map((i) =>
        h('fieldset', { class: `gl-${i.id}` }, h('legend', null, i.id === 'a' ? t.a : t.b), h('label', null, 'x', i.x), h('label', null, 'y', i.y), i.cell))),
      h('figure', null, h('h2', null, t.close), close, h('figcaption', null, t.closeNote)),
      count,
      scroll,
    ),
  ));

  const context = canvas.getContext('2d')!;
  const total = () => line(points.a, points.b).steps.length;

  function clamp(p: Point): Point {
    const max = visible(size);
    const fit = (v: number, m: number) => Math.round(Math.min(m - 0.1, Math.max(0, v)) * 10) / 10;
    return { x: fit(p.x, max.x), y: fit(p.y, max.y) };
  }

  function place(id: 'a' | 'b', p: Point, write = true) {
    points[id] = clamp(p);
    shown = Infinity;
    render(write);
  }

  function resize(next: number) {
    // The two points keep their place in the window.
    const ratio = (size + 1) / (next + 1);
    size = next;
    range.value = String(size);
    for (const id of ['a', 'b'] as const) points[id] = clamp({ x: points[id].x * ratio, y: points[id].y * ratio });
    shown = Infinity;
    render();
  }

  function replay() {
    shown = reducedMotion ? Infinity : 0;
    elapsed = 0;
    render();
    animation.wake();
  }

  function step() {
    shown = shown >= total() ? 1 : shown + 1;
    elapsed = -Infinity;
    render();
    const current = line(points.a, points.b).steps[shown - 1];
    if (current) announce(`k = ${current.k}, ${t.truncated(current.cell.x, current.cell.y)}`);
  }

  function another() {
    const max = visible(size);
    const at = (x0: number, x1: number): Point => ({ x: chance.between(x0, x1) * max.x, y: chance.between(0.08, 0.92) * max.y });
    points.a = clamp(at(0.04, 0.4));
    points.b = clamp(at(0.6, 0.96));
    replay();
  }

  /** Draws the window as OpenGL does, origin at the bottom left. */
  function paint() {
    const width = canvas.clientWidth;
    if (!width) return;
    const scale = (width * devicePixelRatio) / WINDOW_WIDTH;
    const dot = devicePixelRatio;
    const w = Math.round(WINDOW_WIDTH * scale);
    const height = Math.round(WINDOW_HEIGHT * scale);
    if (canvas.width !== w || canvas.height !== height) [canvas.width, canvas.height] = [w, height];
    context.fillStyle = '#000';
    context.fillRect(0, 0, w, height);
    const pitch = size + 1;
    const square = (i: number, j: number, color: string) => {
      const x = Math.round(i * pitch * scale);
      const y = Math.round((WINDOW_HEIGHT - j * pitch - size) * scale);
      context.fillStyle = color;
      context.fillRect(x, y, Math.round((i * pitch + size) * scale) - x, Math.round((WINDOW_HEIGHT - j * pitch) * scale) - y);
    };
    const max = visible(size);
    // On a narrow screen a cell is only a few pixels and a black gap would be thinner than one: the cells are then
    // separated by faint lines, all of the same width.
    const narrow = pitch * scale < 6;
    for (let i = 0; i < max.x; i++) {
      for (let j = 0; j < max.y; j++) {
        const border = isBorder(i, j, size);
        if (!narrow || border) square(i, j, border ? '#0ff' : '#fff');
        else {
          context.fillStyle = '#fff';
          context.fillRect(i * pitch * scale, (WINDOW_HEIGHT - (j + 1) * pitch) * scale, pitch * scale + 1, pitch * scale + 1);
        }
      }
    }
    if (narrow) {
      context.fillStyle = 'rgb(0 0 0 / .22)';
      for (let i = 1; i < max.x; i++) context.fillRect(Math.round(i * pitch * scale), 0, 1, height);
      for (let j = 1; j < max.y; j++) context.fillRect(0, Math.round((WINDOW_HEIGHT - j * pitch) * scale), w, 1);
    }
    const result = line(points.a, points.b);
    result.steps.slice(0, shown).forEach((p) => square(p.cell.x, p.cell.y, '#f00'));
    if (pointed) {
      const p = result.steps[pointed - 1];
      if (p) square(p.cell.x, p.cell.y, '#7a0000');
    }
    square(result.ai.x, result.ai.y, '#0f0');
    square(result.bi.x, result.bi.y, '#0f0');
    const at = (p: Point): [number, number] => [(p.x * pitch + 0.5) * scale, (WINDOW_HEIGHT - p.y * pitch - 0.5) * scale];
    if (ideal) {
      context.strokeStyle = '#0ff';
      context.lineWidth = Math.max(1.5, 2 * scale);
      context.beginPath();
      context.moveTo(...at(points.a));
      context.lineTo(...at(points.b));
      context.stroke();
    }
    // Letters are not part of the program: they tell the two green cells apart.
    context.font = `800 ${14 * dot}px Archivo Variable, sans-serif`;
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    for (const [letter, cell] of [['A', result.ai], ['B', result.bi]] as const) {
      const [x, y] = at({ x: cell.x + 0.5, y: cell.y + 0.5 });
      const r = 11 * dot;
      context.fillStyle = '#2b0512';
      context.beginPath();
      context.arc(x, y - r * 1.7, r, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = '#fff';
      context.fillText(letter, x, y - r * 1.65);
    }
  }

  function drawClose() {
    const result = line(points.a, points.b);
    const current = pointed || (shown < result.steps.length ? shown : 0);
    // A window of a few cells around the current point, or the whole line when it is short.
    const focus = result.steps[current ? current - 1 : Math.floor(result.steps.length / 2)]?.exact ?? { x: result.ai.x + 0.5, y: result.ai.y + 0.5 };
    const [columns, rows] = [12, 8];
    const x0 = Math.floor(focus.x) - columns / 2;
    const y0 = Math.floor(focus.y) - rows / 2;
    const flip = (y: number) => rows - (y - y0);
    const inside = (p: Point) => p.x >= x0 && p.x < x0 + columns && p.y >= y0 && p.y < y0 + rows;
    const red = new Set(result.steps.slice(0, shown).map((p) => `${p.cell.x}/${p.cell.y}`));
    const green = [result.ai, result.bi].map((p) => `${p.x}/${p.y}`);
    const nodes: SVGElement[] = [s('rect', { width: columns, height: rows, fill: '#000' })];
    for (let i = x0; i < x0 + columns; i++) {
      for (let j = y0; j < y0 + rows; j++) {
        if (i < 0 || j < 0) continue;
        const key = `${i}/${j}`;
        const fill = green.includes(key) ? '#0f0' : red.has(key) ? '#f00' : isBorder(i, j, size) ? '#0ff' : '#fff';
        nodes.push(s('rect', { x: i - x0, y: flip(j + 1) + 0.08, width: 0.92, height: 0.92, fill }));
      }
    }
    if (ideal) {
      const corner = (p: Point) => [p.x - x0, flip(p.y)];
      const [ax, ay] = corner(points.a);
      const [bx, by] = corner(points.b);
      nodes.push(s('line', { x1: ax, y1: ay, x2: bx, y2: by, stroke: '#0bd', 'stroke-width': 0.09 }));
    }
    result.steps.slice(0, shown).forEach((p) => {
      if (inside(p.exact)) nodes.push(s('circle', { cx: p.exact.x - x0, cy: flip(p.exact.y), r: p.k === current ? 0.3 : 0.17, fill: '#fff', stroke: '#2b0512', 'stroke-width': p.k === current ? 0.12 : 0.07 }));
    });
    close.setAttribute('viewBox', `0 0 ${columns} ${rows}`);
    close.replaceChildren(...nodes);
  }

  function mark() {
    const current = pointed || (shown < total() ? shown : 0);
    [...body.children].forEach((row, i) => row.classList.toggle('on', i + 1 === current));
    const row = body.children[current - 1] as HTMLElement | undefined;
    scroll.scrollTop = row ? row.offsetTop - scroll.clientHeight / 2 : 0;
  }

  function render(write = true) {
    const result = line(points.a, points.b);
    for (const { id, x, y, cell } of inputs) {
      if (write) [x.value, y.value] = [String(points[id].x), String(points[id].y)];
      const p = id === 'a' ? result.ai : result.bi;
      cell.textContent = t.truncated(p.x, p.y);
    }
    sizeValue.textContent = String(size);
    reset.disabled = size === CELL;
    const bound = announced(size);
    const real = visible(size);
    said.textContent = `${t.said(bound.x, bound.y)} ${t.real(real.x, real.y)}`;
    verdict.textContent = bound.x === real.x && bound.y === real.y ? t.right : t.wrong;
    count.textContent = result.steps.length ? t.count(result.steps.length) : t.none;
    body.replaceChildren(...result.steps.slice(0, shown).map((p) =>
      h('tr', { onpointerenter: () => point(p.k), onpointerleave: () => point(0) },
        h('td', null, p.k), h('td', null, cout(p.exact.x)), h('td', null, cout(p.exact.y)), h('td', null, `${p.cell.x} ; ${p.cell.y}`))));
    scroll.hidden = !result.steps.length;
    paint();
    drawClose();
    mark();
  }

  function point(k: number) {
    pointed = k;
    [...body.children].forEach((row, i) => row.classList.toggle('on', i + 1 === k));
    paint();
    drawClose();
  }

  /** Position of the pointer in cells, as the program reads coordinates. */
  function read(e: PointerEvent): Point {
    const box = canvas.getBoundingClientRect();
    const scale = WINDOW_WIDTH / box.width;
    return { x: ((e.clientX - box.left) * scale) / (size + 1), y: ((box.bottom - e.clientY) * scale) / (size + 1) };
  }
  canvas.addEventListener('pointerdown', (e) => {
    const p = read(e);
    const far = (q: Point) => Math.hypot(p.x - q.x, p.y - q.y);
    held = far(points.a) < far(points.b) ? 'a' : 'b';
    canvas.setPointerCapture(e.pointerId);
    place(held, p);
  });
  canvas.addEventListener('pointermove', (e) => held && place(held, read(e)));
  for (const type of ['pointerup', 'pointercancel']) canvas.addEventListener(type, () => (held = null));

  const animation = loop(root, (seconds) => {
    if (shown >= total() || elapsed === -Infinity) return false;
    elapsed += seconds;
    if (elapsed < PACE) return true;
    shown += Math.floor(elapsed / PACE);
    elapsed %= PACE;
    render(false);
    return shown < total();
  });

  new ResizeObserver(paint).observe(canvas);
  render();
  if (!reducedMotion) replay();
}
