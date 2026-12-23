import './style.css';
import type { DemoContext } from '../_kit/types';
import { announce, h, s } from '../_kit/dom';
import { prChart, thresholdChart, type Sample } from './charts';
import { CLASSES, HEIGHT, scenes, WIDTH, type Box, type Cls } from './data';
import { intersection, match, meanAveragePrecision, mistakes, pooledCurve, score, type ImageResult, type Mistake } from './metrics';
import { detect, MODELS } from './models';
import { drawScene } from './scene';
import { nb, TEXT } from './text';

const DEFAULT = 0.4;
/** Time spent on each image while the benchmark runs. */
const STEP = 190;

export default function mount({ root, lang, reducedMotion }: DemoContext) {
  const t = TEXT[lang];
  const locale = lang === 'fr' ? 'fr-FR' : 'en-GB';
  const fixed = (v: number | null, digits = 2) => (v === null ? '–' : v.toLocaleString(locale, { minimumFractionDigits: digits, maximumFractionDigits: digits }));
  const percent = (v: number | null) => (v === null ? '–' : `${fixed(v * 100, 1)}${lang === 'fr' ? nb : ''}%`);
  const short = (v: number) => v.toLocaleString(locale, { maximumFractionDigits: 2 });

  const images = scenes();
  const results = MODELS.map((model) =>
    images.map((scene) => {
      const { detections, time } = detect(model, scene);
      return { truths: scene.truths, matches: match(detections, scene.truths), time };
    }),
  );

  let threshold = DEFAULT;
  let only: Cls | null = null;
  let model = 1;
  let shown = 0;
  let picked = 0;
  let showTruth = false;
  let sorted = false;
  let processed = images.length;
  let timer = 0;
  const classes = (): readonly Cls[] => (only ? [only] : CLASSES);
  const done = (m: number): ImageResult[] => results[m].slice(0, processed);
  const ORDER = ['shifted', 'class', 'duplicate', 'background', 'missed', 'below'];
  const errorsOf = (i: number) => mistakes(results[model][i], classes(), threshold).sort((a, b) => ORDER.indexOf(a.kind) - ORDER.indexOf(b.kind));
  // Open on an image where several kinds of mistake can be seen, without too many of them.
  const kinds = (list: Mistake[]) => new Set(list.map((e) => e.kind)).size;
  shown = images.map((_, i) => ({ i, list: errorsOf(i) })).sort((a, b) => kinds(b.list) - kinds(a.list) || a.list.length - b.list.length)[0].i;

  // Toolbar.
  const value = h('output', { class: 'vb-value' });
  const slider = h('input', { type: 'range', min: '0.05', max: '0.95', step: '0.01', value: String(threshold), 'aria-label': t.threshold, oninput: () => setThreshold(Number(slider.value)) });
  const filter = h('div', { class: 'vb-switch', role: 'group', 'aria-label': t.classes },
    [null, ...CLASSES].map((cls) => h('button', { type: 'button', onclick: () => { only = cls; picked = 0; render(); } }, cls ? t.cls[cls] : t.all)));
  const run = h('button', { type: 'button', class: 'vb-run', onclick: () => (timer ? stop() : start()) }, t.run);
  const progress = h('progress', { max: images.length, value: images.length, 'aria-label': t.run });
  const status = h('span', { class: 'vb-status' });

  // Viewer.
  const title = h('h2');
  const condition = h('span', { class: 'vb-note' });
  const picture = s('g');
  const overlay = s('g', { class: 'vb-boxes' });
  const view = s('svg', { class: 'vb-image', viewBox: `0 0 ${WIDTH} ${HEIGHT}`, role: 'img' }, picture, overlay);
  const truthToggle = h('input', { type: 'checkbox', onchange: () => { showTruth = truthToggle.checked; renderImage(); } });
  const list = h('ul', { class: 'vb-list', tabindex: 0, 'aria-label': t.errorsTitle });
  const inspector = h('div', { class: 'vb-zoom' });
  const count = h('h3');

  // Figures.
  const rows = h('tbody');
  const prBox = h('div', { class: 'vb-chart' });
  const thrBox = h('div', { class: 'vb-chart vb-pick' });
  const thrTitle = h('h2');

  // Strip.
  const thumbs = images.map((scene, i) => {
    const tag = h('span');
    const button = h('button', { type: 'button', onclick: () => open(i) },
      s('svg', { viewBox: `0 0 ${WIDTH} ${HEIGHT}`, 'aria-hidden': 'true' }, drawScene(scene)),
      h('strong', null, t.image(scene.id)), tag);
    return { button, tag, item: h('li', null, button) };
  });
  const strip = h('ul', { class: 'vb-thumbs', tabindex: 0, 'aria-label': t.strip }, thumbs.map((x) => x.item));
  const sortToggle = h('input', { type: 'checkbox', onchange: () => { sorted = sortToggle.checked; renderStrip(); strip.scrollLeft = 0; } });

  root.append(h('div', { class: 'vb' },
    h('header', { class: 'vb-bar' },
      h('div', { class: 'vb-name' }, h('h1', null, t.title), h('p', null, t.sub(images.length))),
      h('div', { class: 'vb-threshold' }, h('span', null, t.threshold), value, slider),
      filter,
      h('div', { class: 'vb-go' }, run, h('div', null, progress, status)),
    ),
    h('section', { class: 'vb-view' },
      h('div', { class: 'vb-head' },
        h('button', { type: 'button', class: 'vb-arrow', 'aria-label': t.previous, onclick: () => open((shown + images.length - 1) % images.length) }, arrow('M10 3 5 8l5 5')),
        title,
        h('button', { type: 'button', class: 'vb-arrow', 'aria-label': t.next, onclick: () => open((shown + 1) % images.length) }, arrow('M6 3l5 5-5 5')),
        condition,
        h('label', { class: 'vb-check' }, truthToggle, t.expected),
      ),
      h('div', { class: 'vb-stage' },
        h('figure', null, view,
          h('figcaption', null, h('span', { class: 'k-right' }, t.right), h('span', { class: 'k-alarm' }, t.alarm), h('span', { class: 'k-missed' }, t.missed))),
        h('div', { class: 'vb-errors' }, count, list, inspector),
      ),
    ),
    h('section', { class: 'vb-figures' },
      h('div', null,
        h('h2', null, t.models),
        h('table', null,
          h('thead', null, h('tr', null, [t.model, t.precision, t.recall, t.map, t.time].map((x) => h('th', { scope: 'col' }, x)))),
          rows),
        h('p', { class: 'vb-note' }, t.mapNote)),
      h('div', null, h('h2', null, t.pr), h('p', { class: 'vb-note' }, t.prNote), prBox),
      h('div', null, thrTitle, h('p', { class: 'vb-note' }, t.overNote), thrBox),
    ),
    h('section', { class: 'vb-strip' },
      h('div', { class: 'vb-head' }, h('h2', null, t.strip), h('label', { class: 'vb-check' }, sortToggle, t.sort)),
      strip),
  ));

  function arrow(d: string) {
    return s('svg', { viewBox: '0 0 16 16', width: 16, height: 16, 'aria-hidden': 'true' }, s('path', { d, fill: 'none', stroke: 'currentColor', 'stroke-width': 2 }));
  }

  function setThreshold(next: number) {
    threshold = Math.round(Math.min(0.95, Math.max(0.05, next)) * 100) / 100;
    slider.value = String(threshold);
    picked = 0;
    render();
  }

  function open(i: number) {
    shown = i;
    picked = 0;
    renderImage();
    renderStrip();
    thumbs[i].button.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: reducedMotion ? 'auto' : 'smooth' });
    announce(`${t.image(i + 1)}, ${t.errors(errorsOf(i).length)}`);
  }

  function start() {
    if (reducedMotion) {
      announce(t.done);
      return;
    }
    processed = 0;
    run.textContent = t.stop;
    const next = () => {
      if (processed >= images.length) return stop();
      shown = processed;
      processed++;
      picked = 0;
      render();
      // Only the strip scrolls: the page must not move under the visitor while the benchmark runs.
      const item = thumbs[shown].item;
      strip.scrollLeft = item.offsetLeft - strip.offsetLeft - strip.clientWidth / 2;
      timer = window.setTimeout(next, STEP);
    };
    timer = window.setTimeout(next, 0);
  }

  function stop() {
    clearTimeout(timer);
    timer = 0;
    processed = images.length;
    run.textContent = t.run;
    render();
    announce(t.done);
  }

  function brackets(b: Box, size: number, cls: string) {
    const { x, y, w, h: height } = b;
    const n = Math.min(size, w / 3, height / 2.4);
    const d = `M${x} ${y + n}V${y}h${n}M${x + w - n} ${y}h${n}v${n}M${x + w} ${y + height - n}v${n}h${-n}M${x + n} ${y + height}h${-n}v${-n}`;
    return s('g', { class: cls }, s('path', { class: 'halo', d }), s('path', { d }));
  }

  function rect(b: Box, cls: string) {
    const attrs = { x: b.x, y: b.y, width: Math.max(1, b.w), height: Math.max(1, b.h) };
    return s('g', { class: cls }, s('rect', { class: 'halo', ...attrs }), s('rect', attrs));
  }

  function tag(x: number, y: number, text: string, cls: string) {
    const width = text.length * 6.4 + 8;
    const left = Math.min(x, WIDTH - width);
    const top = Math.max(0, y - 15);
    return s('g', { class: `tag ${cls}` }, s('rect', { x: left, y: top, width, height: 15, rx: 2 }), s('text', { x: left + 4, y: top + 11 }, text));
  }

  function renderImage() {
    const scene = images[shown];
    const result = results[model][shown];
    const errors = errorsOf(shown);
    picked = Math.min(picked, Math.max(0, errors.length - 1));
    title.textContent = t.image(scene.id);
    condition.textContent = `${t.conditions[scene.condition]}, ${MODELS[model].name}`;
    view.setAttribute('aria-label', `${t.image(scene.id)}, ${t.conditions[scene.condition]}, ${t.errors(errors.length)}`);
    if (picture.dataset.id !== String(scene.id)) {
      picture.dataset.id = String(scene.id);
      picture.replaceChildren(drawScene(scene));
    }

    const boxes: SVGElement[] = [];
    if (showTruth) for (const truth of scene.truths) if (classes().includes(truth.cls)) boxes.push(brackets(truth.box, 9, 'truth'));
    for (const m of result.matches) {
      if (m.detection.score < threshold || !classes().includes(m.detection.cls) || !m.truth) continue;
      boxes.push(rect(m.detection.box, 'right'));
    }
    errors.forEach((e, i) => {
      const group = s('g', { class: `mistake${i === picked ? ' on' : ''}`, onclick: () => { picked = i; renderImage(); } });
      const alarm = e.found && e.kind !== 'below';
      if (e.expected && ['missed', 'below', 'shifted'].includes(e.kind)) {
        group.append(brackets(e.expected, 12, 'missed'));
        if (!alarm && i === picked) group.append(tag(e.expected.x, e.expected.y + 15, t.missTag, 'missed'));
      }
      if (alarm) group.append(rect(e.found!.box, 'alarm'), tag(e.found!.box.x, e.found!.box.y, `✕ ${fixed(e.found!.score)}`, 'alarm'));
      boxes.push(group);
    });
    overlay.replaceChildren(...boxes);

    count.textContent = t.errors(errors.length);
    list.replaceChildren(...errors.map((e, i) =>
      h('li', null, h('button', { type: 'button', 'aria-pressed': String(i === picked), onclick: () => { picked = i; renderImage(); list.querySelectorAll('button')[i]?.focus(); } },
        h('i', { class: e.found && e.kind !== 'below' ? 'k-alarm' : 'k-missed', 'aria-hidden': 'true' }), h('span', null, t.kinds[e.kind]), h('span', { class: 'vb-note' }, t.one[e.cls])))));
    list.hidden = !errors.length;
    renderZoom(errors[picked]);
  }

  function renderZoom(e: Mistake | undefined) {
    if (!e) {
      inspector.replaceChildren(h('p', { class: 'vb-note' }, t.clean));
      return;
    }
    const boxes = [e.expected, e.found?.box].filter((b): b is Box => !!b);
    const x1 = Math.min(...boxes.map((b) => b.x));
    const y1 = Math.min(...boxes.map((b) => b.y));
    const x2 = Math.max(...boxes.map((b) => b.x + b.w));
    const y2 = Math.max(...boxes.map((b) => b.y + b.h));
    const width = Math.max((x2 - x1) * 1.35, (y2 - y1) * 1.35 * 1.5, 70);
    const height = width / 1.5;
    const common = e.expected && e.found ? intersection(e.expected, e.found.box) : null;
    const scene = images[shown];
    const zoom = s('svg', { viewBox: `${(x1 + x2 - width) / 2} ${(y1 + y2 - height) / 2} ${width} ${height}`, role: 'img', 'aria-label': t.kinds[e.kind], style: `--px: ${width / 260}` },
      s('defs', null, s('pattern', { id: 'vb-hatch', width: width / 30, height: width / 30, patternUnits: 'userSpaceOnUse', patternTransform: 'rotate(45)' }, s('rect', { width: width / 70, height: width / 30, fill: '#fff', opacity: 0.75 }))),
      drawScene(scene),
      common && s('rect', { x: common.x, y: common.y, width: common.w, height: common.h, fill: 'url(#vb-hatch)' }),
      e.expected && brackets(e.expected, 14, 'missed'),
      e.found && rect(e.found.box, e.kind === 'below' ? 'under' : 'alarm'),
    );
    const why =
      e.kind === 'below' ? t.why.below(fixed(e.found!.score))
      : e.kind === 'shifted' ? t.why.shifted(fixed(e.iou))
      : e.kind === 'class' ? t.why.class(t.one[scene.truths.find((x) => x.box === e.expected)!.cls])
      : t.why[e.kind]();
    const hidden = scene.truths.some((x) => x.box === e.expected && x.hidden);
    inspector.replaceChildren(
      zoom,
      h('dl', null,
        e.expected && e.found && h('div', null, h('dt', null, t.iou), h('dd', null, fixed(e.iou))),
        e.found && h('div', null, h('dt', null, t.confidence), h('dd', null, fixed(e.found.score))),
      ),
      h('p', null, why, hidden && ` ${t.hidden}`),
    );
  }

  function renderStrip() {
    const counts = images.map((_, i) => (i < processed ? errorsOf(i).length : -1));
    const order = images.map((_, i) => i);
    if (sorted) order.sort((a, b) => counts[b] - counts[a] || a - b);
    order.forEach((i, place) => {
      const { item } = thumbs[i];
      if (strip.children[place] !== item) strip.insertBefore(item, strip.children[place] ?? null);
    });
    thumbs.forEach(({ button, tag: label }, i) => {
      label.textContent = counts[i] < 0 ? t.waiting : t.errors(counts[i]);
      button.classList.toggle('pending', counts[i] < 0);
      button.setAttribute('aria-pressed', String(i === shown));
    });
  }

  function renderFigures() {
    const figures = MODELS.map((m, i) => {
      const set = done(i);
      const times = results[i].slice(0, processed).map((r) => r.time);
      return {
        model: m,
        now: score(set, classes(), threshold),
        map: meanAveragePrecision(set, classes()),
        time: times.length ? times.reduce((a, b) => a + b, 0) / times.length : null,
        points: pooledCurve(set, classes()),
      };
    });
    const best = (values: (number | null)[], low = false) => {
      const known = values.filter((v): v is number => v !== null);
      return (low ? Math.min : Math.max)(...known);
    };
    const columns = [
      { values: figures.map((f) => f.now.precision), format: percent, best: best(figures.map((f) => f.now.precision)) },
      { values: figures.map((f) => f.now.recall), format: percent, best: best(figures.map((f) => f.now.recall)) },
      { values: figures.map((f) => f.map), format: percent, best: best(figures.map((f) => f.map)) },
      { values: figures.map((f) => f.time), format: (v: number | null) => fixed(v, 0), best: best(figures.map((f) => f.time), true) },
    ];
    const focused = rows.contains(document.activeElement);
    rows.replaceChildren(...figures.map((f, i) =>
      h('tr', { class: i === model ? 'on' : '', onclick: () => choose(i) },
        h('th', { scope: 'row' }, h('button', { type: 'button', 'aria-pressed': String(i === model) }, h('i', { class: `s${i}`, 'aria-hidden': 'true' }), f.model.name)),
        columns.map((c) => h('td', { class: c.values[i] === c.best ? 'best' : '' }, c.format(c.values[i]))))));
    if (focused) rows.querySelectorAll('button')[model].focus();

    const size = (box: HTMLElement, height: number) => ({ width: Math.max(260, box.clientWidth), height, number: short });
    const series = figures.map((f, i) => ({ name: f.model.name, tone: i, selected: i === model, points: f.points, now: f.now }));
    const pr = prChart(size(prBox, 232), series, t.recall, t.precision);
    pr.setAttribute('role', 'img');
    pr.setAttribute('aria-label', t.chartPr(figures.map((f) => `${f.model.name} : ${t.precision} ${percent(f.now.precision)}, ${t.recall} ${percent(f.now.recall)}`).join('. ')));
    prBox.replaceChildren(pr);

    thrTitle.textContent = t.over(MODELS[model].name);
    const set = done(model);
    const samples: Sample[] = Array.from({ length: 91 }, (_, i) => {
      const at = 0.05 + i * 0.01;
      const { precision, recall } = score(set, classes(), at);
      return { threshold: at, precision, recall };
    });
    const chart = thresholdChart(size(thrBox, 172), samples, model, threshold, [t.precision, t.recall], t.threshWord, setThreshold);
    chart.setAttribute('aria-hidden', 'true');
    thrBox.replaceChildren(chart);
  }

  function choose(i: number) {
    model = i;
    picked = 0;
    render();
  }

  function render() {
    value.textContent = fixed(threshold);
    [...filter.children].forEach((b, i) => b.setAttribute('aria-pressed', String([null, ...CLASSES][i] === only)));
    progress.value = processed;
    status.textContent = timer ? t.progress(processed, images.length) : '';
    (progress.parentElement as HTMLElement).classList.toggle('idle', !timer);
    renderImage();
    renderFigures();
    renderStrip();
  }

  let width = 0;
  new ResizeObserver(([entry]) => {
    if (Math.abs(entry.contentRect.width - width) < 2) return;
    width = entry.contentRect.width;
    renderFigures();
  }).observe(prBox);
  render();
  // Only the strip scrolls, so that the open image is in view from the start.
  strip.scrollLeft = thumbs[shown].item.offsetLeft - strip.clientWidth / 2;
}
