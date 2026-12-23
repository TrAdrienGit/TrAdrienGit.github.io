import './style.css';
import type { DemoContext, Theme } from '../_kit/types';
import { announce, h, s } from '../_kit/dom';
import { loop } from '../_kit/time';
import { project, view, type View } from './camera';
import { generationDataSet, heightMap, linspace, noise1D, noise2D, segment, shiftY } from './noise';
import { Renderer } from './renderer';

const TEXT = {
  fr: {
    scene: 'Terrain calculé par le script. Flèches pour tourner, clic pour choisir un point.',
    map: 'Carte', relief: 'Relief', morph: 'Passage de la carte au relief',
    seed: 'Graine', another: 'Autre graine', amplitude: 'Amplitude', cut: 'Découpe', octaves: 'Octaves', extent: 'Étendue',
    reset: 'Valeurs du script', settings: 'Réglages',
    point: 'Le calcul en un point', px: 'Point, x', py: 'Point, y',
    alongX: 'Profil le long de x', alongY: 'Profil le long de y, lu à y + 4213 × découpe',
    octave: 'Octave détaillée', every: (f: string) => `un point tous les ${f}`,
    seg: (a: string, b: string) => `entre ${a} et ${b}`, value: 'arc de sinus', mean: (n: number) => (n > 1 ? `moyenne des ${n} octaves` : 'une seule octave'),
    height: 'Hauteur : moyenne des deux profils',
    list: (n: number) => `La suite de départ : ${n} entiers, chacun à 1 du précédent`, at: (i: number, v: number) => `rang ${i} : ${v}`,
    legend: 'Trait épais : la moyenne. Traits fins : les octaves. Points : la suite, placée sur la grille.',
    plot: (axis: string) => `Courbe du profil en ${axis}`,
    unsupported: 'Cette démo a besoin de WebGL2, absent de ce navigateur.',
    said: (x: string, y: string, z: string) => `Point ${x}, ${y} : hauteur ${z}`,
    fresh: (seed: number) => `Nouveau terrain, graine ${seed}`,
  },
  en: {
    scene: 'Terrain computed by the script. Arrows to turn, click to pick a point.',
    map: 'Map', relief: 'Relief', morph: 'From map to relief',
    seed: 'Seed', another: 'Another seed', amplitude: 'Amplitude', cut: 'Spacing', octaves: 'Octaves', extent: 'Extent',
    reset: 'Script values', settings: 'Settings',
    point: 'The computation at one point', px: 'Point, x', py: 'Point, y',
    alongX: 'Profile along x', alongY: 'Profile along y, read at y + 4213 × spacing',
    octave: 'Octave shown', every: (f: string) => `one point every ${f}`,
    seg: (a: string, b: string) => `between ${a} and ${b}`, value: 'sine arc', mean: (n: number) => (n > 1 ? `mean of the ${n} octaves` : 'a single octave'),
    height: 'Height: mean of the two profiles',
    list: (n: number) => `The starting list: ${n} integers, each 1 away from the previous one`, at: (i: number, v: number) => `rank ${i}: ${v}`,
    legend: 'Thick line: the mean. Thin lines: the octaves. Dots: the list, laid on the grid.',
    plot: (axis: string) => `Curve of the profile along ${axis}`,
    unsupported: 'This demo needs WebGL2, which this browser lacks.',
    said: (x: string, y: string, z: string) => `Point ${x}, ${y}: height ${z}`,
    fresh: (seed: number) => `New terrain, seed ${seed}`,
  },
};

/** The values written in the script; its main calls one octave. */
const SCRIPT = { seed: 1000, amplitude: 5, cut: 20, octaves: 1, extent: 40 };
const SIZE = 2000;
const COUNT = 100;
const SEEDS = [1000, 7, 2023, 512, 31, 4213, 88, 650];
const RELIEF = 0.7;
const FLOOR = -0.56;
const ease = (t: number) => t * t * (3 - 2 * t);

export default function mount({ root, lang, reducedMotion, theme, onTheme }: DemoContext) {
  const t = TEXT[lang];
  const num = (v: number, digits = 2) => v.toLocaleString(lang === 'fr' ? 'fr-FR' : 'en-GB', { maximumFractionDigits: digits }).replace('-', '−');

  const canvas = h('canvas', { tabindex: 0, role: 'application', 'aria-label': t.scene });
  const gl = canvas.getContext('webgl2', { antialias: true });
  if (!gl) {
    root.append(h('p', { class: 'pn-none' }, t.unsupported));
    return;
  }
  const renderer = new Renderer(gl);

  const settings = { ...SCRIPT, octaves: 3 };
  const point = { x: 8, y: -6 };
  let octave = 1;
  let data: number[] = [];
  let target: Float32Array = new Float32Array(0);
  let shown = new Float32Array(COUNT * COUNT);
  let from = new Float32Array(COUNT * COUNT);
  let blend = 1;
  let rise = reducedMotion ? 1 : 0;
  let goal = 1;
  let yaw = -0.62;
  let spin = !reducedMotion;
  let zoom = 1;
  let dark: Theme = theme;
  let current: View;

  const marker = h('span', { class: 'pn-marker', 'aria-hidden': 'true' });

  // View switch.
  const mapButton = h('button', { type: 'button', onclick: () => go(0) }, t.map);
  const reliefButton = h('button', { type: 'button', onclick: () => go(1) }, t.relief);
  const morph = h('input', { type: 'range', min: 0, max: 100, value: rise * 100, 'aria-label': t.morph, oninput: () => { rise = goal = Number(morph.value) / 100; spin = false; dirty(); } });
  const switcher = h('div', { class: 'pn-switch' }, mapButton, morph, reliefButton);
  const stage = h('div', { class: 'pn-stage' }, canvas, marker, switcher);

  // Settings.
  const seedField = h('input', { type: 'number', min: 0, max: 999999, step: 1, value: settings.seed, 'aria-label': t.seed, onchange: () => {
    const v = Math.max(0, Math.min(999999, Math.floor(Number(seedField.value) || 0)));
    set({ seed: v });
    announce(t.fresh(v));
  } });
  const anotherButton = h('button', { type: 'button', class: 'pn-plain', onclick: () => {
    const next = SEEDS[(SEEDS.indexOf(settings.seed) + 1) % SEEDS.length];
    set({ seed: next });
    announce(t.fresh(next));
  } }, t.another);
  const slider = (key: 'amplitude' | 'extent' | 'cut', label: string, min: number, max: number, stepBy: number) => {
    const out = h('output');
    const field = h('input', { type: 'range', min, max, step: stepBy, value: settings[key], 'aria-label': label, oninput: () => set({ [key]: Number(field.value) }) });
    return { field, out, row: h('label', { class: 'pn-range' }, h('span', null, label), out, field) };
  };
  const amplitude = slider('amplitude', t.amplitude, 1, 10, 1);
  const cut = slider('cut', t.cut, 8, 40, 2);
  const extent = slider('extent', t.extent, 10, 80, 5);
  const segmented = (label: string, onpick: (v: number) => void) => {
    const buttons = [1, 2, 3, 4].map((v) => h('button', { type: 'button', onclick: () => onpick(v) }, String(v)));
    return { buttons, row: h('div', { class: 'pn-seg', role: 'group', 'aria-label': label }, h('span', null, label), h('div', null, buttons)) };
  };
  const octaves = segmented(t.octaves, (v) => set({ octaves: v }));
  const controls = h('div', { class: 'pn-controls', role: 'group', 'aria-label': t.settings },
    h('div', { class: 'pn-seed' }, h('label', null, h('span', null, t.seed), seedField), anotherButton),
    amplitude.row, cut.row, octaves.row, extent.row,
    h('button', { type: 'button', class: 'pn-plain pn-reset', onclick: () => set({ ...SCRIPT }) }, t.reset));

  // Point panel.
  const coordinate = (axis: 'x' | 'y', label: string) => {
    const out = h('output');
    const field = h('input', { type: 'range', step: 0.5, 'aria-label': label, oninput: () => { point[axis] = Number(field.value); spin = false; explain(); dirty(); } });
    return { field, out, row: h('label', { class: `pn-range pn-${axis}` }, h('span', null, axis), out, field) };
  };
  const px = coordinate('x', t.px);
  const py = coordinate('y', t.py);
  const shownOctave = segmented(t.octave, (v) => { octave = v; explain(); });
  const profile = (axis: 'x' | 'y') => {
    const svg = s('svg', { viewBox: '0 0 340 132', role: 'img', 'aria-label': t.plot(axis) });
    const text = h('p', { class: 'pn-steps' });
    return { svg, text, node: h('section', { class: `pn-profile pn-${axis}` }, h('h3', null, axis === 'x' ? t.alongX : t.alongY), svg, text) };
  };
  const alongX = profile('x');
  const alongY = profile('y');
  const total = h('p', { class: 'pn-total' });
  const walk = s('svg', { viewBox: '0 0 340 46', preserveAspectRatio: 'none', role: 'img' });
  const walkTitle = h('p', { class: 'pn-walk-title' });
  const walkRanks = h('p', { class: 'pn-steps' });
  const panel = h('section', { class: 'pn-panel', tabindex: 0, 'aria-label': t.point },
    h('h2', null, t.point), px.row, py.row, total, shownOctave.row, alongX.node, alongY.node,
    h('p', { class: 'pn-legend' }, t.legend), walkTitle, walk, walkRanks);

  root.append(h('div', { class: 'pn' }, h('div', { class: 'pn-main' }, stage, controls), panel));

  function compute() {
    data = generationDataSet(settings.seed, SIZE, settings.amplitude);
    from = shown.slice();
    target = heightMap(data, settings.octaves, settings.cut, settings.extent, COUNT);
    low = Math.min(...target);
    high = Math.max(Math.max(...target), low + 0.5);
    blend = reducedMotion || !from.some((v) => v) ? 1 : 0;
  }

  function set(change: Partial<typeof settings>) {
    Object.assign(settings, change);
    point.x = Math.max(-settings.extent, Math.min(settings.extent, point.x));
    point.y = Math.max(-settings.extent, Math.min(settings.extent, point.y));
    octave = Math.min(octave, settings.octaves);
    compute();
    sync();
    explain();
    dirty();
  }

  function sync() {
    seedField.value = String(settings.seed);
    for (const [control, key] of [[amplitude, 'amplitude'], [cut, 'cut'], [extent, 'extent']] as const) {
      control.field.value = String(settings[key]);
      control.out.textContent = key === 'extent' ? `±${settings[key]}` : String(settings[key]);
    }
    octaves.buttons.forEach((b, i) => b.setAttribute('aria-pressed', String(i + 1 === settings.octaves)));
    for (const [c, v] of [[px, point.x], [py, point.y]] as const) {
      c.field.min = String(-settings.extent);
      c.field.max = String(settings.extent);
      c.field.value = String(v);
    }
  }

  function drawProfile(p: ReturnType<typeof profile>, at: number) {
    const { cut: decoupe, amplitude: a, octaves: n } = settings;
    const low = at - decoupe * 1.25;
    const high = at + decoupe * 1.25;
    const sx = (v: number) => 24 + ((v - low) / (high - low)) * 310;
    const sy = (v: number) => 66 - (v / a) * 54;
    const xs = linspace(low, high, 161);
    const path = (f: (v: number) => number) => xs.map((v, i) => `${i ? 'L' : 'M'}${sx(v).toFixed(1)} ${sy(f(v)).toFixed(1)}`).join('');
    const main = segment(at, decoupe, octave, data);
    const nodes: SVGElement[] = [];
    // The grid of the detailed octave.
    for (let k = Math.ceil(low / main.fraction); k * main.fraction <= high; k++)
      nodes.push(s('line', { class: 'grid', x1: sx(k * main.fraction), x2: sx(k * main.fraction), y1: 8, y2: 124 }));
    nodes.push(s('line', { class: 'zero', x1: 24, x2: 334, y1: sy(0), y2: sy(0) }));
    for (const v of [a, 0, -a]) nodes.push(s('text', { x: 18, y: sy(v) + 4, 'text-anchor': 'end' }, num(v)));
    for (let o = 1; o <= n; o++) nodes.push(s('path', { class: o === octave ? 'one on' : 'one', d: path((v) => segment(v, decoupe, o, data).value) }));
    if (n > 1) nodes.push(s('path', { class: 'mean', d: path((v) => noise1D(v, decoupe, n, data)) }));
    for (let k = Math.ceil(low / main.fraction); k * main.fraction <= high; k++) {
      const value = segment(k * main.fraction + main.fraction / 2, decoupe, octave, data).p1[1];
      nodes.push(s('circle', { class: 'knot', cx: sx(k * main.fraction), cy: sy(value), r: 3 }));
    }
    const mean = noise1D(at, decoupe, n, data);
    nodes.push(
      s('line', { class: 'cursor', x1: sx(at), x2: sx(at), y1: 4, y2: 128 }),
      s('circle', { class: 'ends', cx: sx(main.p1[0]), cy: sy(main.p1[1]), r: 5 }),
      s('circle', { class: 'ends', cx: sx(main.p2[0]), cy: sy(main.p2[1]), r: 5 }),
      s('circle', { class: 'here', cx: sx(at), cy: sy(mean), r: 5 }),
    );
    p.svg.replaceChildren(...nodes);
    const offset = p === alongY ? at - shiftY(0, decoupe) : at;
    const local = (v: number) => num(p === alongY ? v - shiftY(0, decoupe) : v);
    p.svg.setAttribute('aria-label', `${t.plot(p === alongY ? 'y' : 'x')} : ${num(offset)}, ${num(mean)}`);
    p.text.replaceChildren(
      h('span', null, `${t.every(num(main.fraction))}, ${t.seg(local(main.p1[0]), local(main.p2[0]))}`),
      h('span', null, `${t.value} : ${num(main.p1[1])} → ${num(main.p2[1])} = `, h('b', null, num(main.value))),
      h('span', null, `${t.mean(n)} : `, h('b', null, num(mean))),
    );
    return { mean, main };
  }

  function explain() {
    px.out.textContent = num(point.x);
    py.out.textContent = num(point.y);
    shownOctave.buttons.forEach((b, i) => {
      b.disabled = i + 1 > settings.octaves;
      b.setAttribute('aria-pressed', String(i + 1 === octave));
    });
    const a = drawProfile(alongX, point.x);
    const b = drawProfile(alongY, shiftY(point.y, settings.cut));
    const z = noise2D(point.x, point.y, settings.octaves, data, settings.cut);
    total.replaceChildren(h('span', null, t.height), h('strong', null, num(z)), h('span', null, `(${num(a.mean)} + ${num(b.mean)}) / 2`));

    const sx = (i: number) => (i / (data.length - 1)) * 340;
    const sy = (v: number) => 23 - (v / settings.amplitude) * 19;
    let d = '';
    for (let i = 0; i < data.length; i += 3) d += `${i ? 'L' : 'M'}${sx(i).toFixed(1)} ${sy(data[i]).toFixed(1)}`;
    walk.replaceChildren(
      s('path', { d }),
      s('line', { class: 'x', x1: sx(a.main.i1), x2: sx(a.main.i1), y1: 0, y2: 46 }),
      s('line', { class: 'y', x1: sx(b.main.i1), x2: sx(b.main.i1), y1: 0, y2: 46 }),
    );
    walkTitle.textContent = t.list(data.length);
    walk.setAttribute('aria-label', t.list(data.length));
    walkRanks.replaceChildren(
      h('span', { class: 'pn-x' }, `x, ${t.at(a.main.i1, data[a.main.i1])}`),
      h('span', { class: 'pn-y' }, `y, ${t.at(b.main.i1, data[b.main.i1])}`),
    );
  }

  function go(to: number) {
    goal = to;
    spin = false;
    if (reducedMotion) rise = to;
    dirty();
  }

  /** As plot_surface does, the height and the colours follow the lowest and highest values of the map. */
  let low = 0;
  let high = 1;
  const level = (z: number) => (z - low) / (high - low);
  const world = (z: number) => (level(z) - 0.5) * RELIEF;

  let needsMesh = true;
  function mesh() {
    const flat = ease(rise);
    const levels = new Float32Array(shown.length);
    const heights = new Float32Array(shown.length);
    for (let i = 0; i < shown.length; i++) {
      levels[i] = level(shown[i]);
      heights[i] = world(shown[i]) * flat;
    }
    renderer.update(heights, levels, COUNT, FLOOR * flat);
  }

  function draw() {
    if (!canvas.width) return;
    if (needsMesh) {
      mesh();
      needsMesh = false;
    }
    const flat = ease(rise);
    const angle = yaw * flat;
    current = view(angle, Math.PI / 2 - 0.99 * flat, canvas.width / canvas.height, FLOOR * flat, (RELIEF / 2) * flat, zoom);
    renderer.draw({
      view: current, rise: flat, knot: settings.cut, extent: settings.extent, picked: [point.x, point.y],
      base: dark === 'dark' ? [0.13, 0.3, 0.2] : [0.1, 0.26, 0.17],
    });
    const [nx, ny] = project(current, point.x / settings.extent, world(noise2D(point.x, point.y, settings.octaves, data, settings.cut)) * flat, -point.y / settings.extent);
    marker.style.translate = `${((nx + 1) / 2) * canvas.clientWidth}px ${((1 - ny) / 2) * canvas.clientHeight}px`;
  }

  function dirty() {
    needsMesh = true;
    mapButton.setAttribute('aria-pressed', String(goal === 0));
    reliefButton.setAttribute('aria-pressed', String(goal === 1));
    morph.value = String(Math.round(rise * 100));
    handle?.wake();
  }

  const handle = loop(root, (seconds) => {
    let moving = false;
    if (blend < 1) {
      blend = Math.min(1, blend + seconds / 0.35);
      const k = ease(blend);
      for (let i = 0; i < shown.length; i++) shown[i] = from[i] + (target[i] - from[i]) * k;
      needsMesh = moving = true;
    } else if (needsMesh) shown.set(target);
    if (rise !== goal) {
      rise = goal > rise ? Math.min(goal, rise + seconds / 1.3) : Math.max(goal, rise - seconds / 1.3);
      morph.value = String(Math.round(rise * 100));
      needsMesh = moving = true;
    }
    if (spin) yaw += seconds * 0.06;
    draw();
    return moving || spin;
  });

  // Turning and picking.
  let drag: { x: number; y: number; moved: boolean } | null = null;
  canvas.addEventListener('pointerdown', (event) => {
    if (event.button) return;
    canvas.setPointerCapture(event.pointerId);
    drag = { x: event.clientX, y: event.clientY, moved: false };
    spin = false;
  });
  canvas.addEventListener('pointermove', (event) => {
    if (!drag) return;
    const dx = event.clientX - drag.x;
    if (!drag.moved && Math.hypot(dx, event.clientY - drag.y) < 5) return;
    drag.moved = true;
    drag.x = event.clientX;
    drag.y = event.clientY;
    if (goal === 0) pick(event);
    else {
      yaw -= dx * 0.008;
      dirty();
    }
  });
  canvas.addEventListener('pointerup', (event) => {
    if (drag && !drag.moved) pick(event, true);
    drag = null;
  });
  canvas.addEventListener('pointercancel', () => (drag = null));
  canvas.addEventListener('keydown', (event) => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight' && event.key !== '+' && event.key !== '-') return;
    event.preventDefault();
    spin = false;
    if (event.key === 'ArrowLeft') yaw += 0.15;
    else if (event.key === 'ArrowRight') yaw -= 0.15;
    else zoom = Math.max(0.6, Math.min(1.6, zoom * (event.key === '+' ? 0.9 : 1.1)));
    dirty();
  });

  function pick(event: PointerEvent, say = false) {
    const box = canvas.getBoundingClientRect();
    const [x, y] = [event.clientX - box.left, event.clientY - box.top];
    const axis = linspace(-1, 1, COUNT);
    let best: [number, number] | null = null;
    let near = Infinity;
    for (let i = 0; i < COUNT; i++)
      for (let j = 0; j < COUNT; j++) {
        const [nx, ny, depth] = project(current, axis[i], world(shown[i * COUNT + j]) * ease(rise), -axis[j]);
        const distance = Math.hypot(((nx + 1) / 2) * box.width - x, ((1 - ny) / 2) * box.height - y);
        // Among vertices under the pointer, the one in front wins.
        const score = distance < 9 ? depth : 100 + distance;
        if (distance < 24 && score < near) {
          near = score;
          best = [axis[i], axis[j]];
        }
      }
    if (!best) return;
    point.x = Math.round(best[0] * settings.extent * 2) / 2;
    point.y = Math.round(best[1] * settings.extent * 2) / 2;
    sync();
    explain();
    dirty();
    if (say) announce(t.said(num(point.x), num(point.y), num(noise2D(point.x, point.y, settings.octaves, data, settings.cut))));
  }

  new ResizeObserver(() => {
    const scale = Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.round(canvas.clientWidth * scale);
    canvas.height = Math.round(canvas.clientHeight * scale);
    draw();
    handle.wake();
  }).observe(canvas);
  onTheme((next) => {
    dark = next;
    draw();
  });

  compute();
  shown.set(target);
  sync();
  explain();
  dirty();
}
