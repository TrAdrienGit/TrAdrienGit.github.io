import './style.css';
import type { DemoContext } from '../_kit/types';
import { announce, h } from '../_kit/dom';
import { random } from '../_kit/random';
import { loop } from '../_kit/time';
import { round2, search, type Search } from './search';

const TEXT = {
  fr: {
    target: 'Cible', numbers: 'La liste', value: (n: number) => `Nombre ${n}`, remove: (n: number) => `Retirer le nombre ${n}`, add: 'Ajouter un nombre', draw: 'Tirer une autre liste',
    play: 'Chercher', pause: 'Pause', again: 'Recommencer', step: 'Un essai', speed: 'Vitesse', slow: 'Lente', normal: 'Normale', fast: 'Rapide',
    built: (n: string) => `Le script construit d’abord les ${n} combinaisons, puis les additionne une à une.`,
    attempt: (i: string, n: string) => `Essai ${i} sur ${n}`, under: (d: string) => `il manque ${d}`, over: (d: string) => `${d} de trop`, exact: 'égal à la cible',
    empty: 'combinaison vide', map: 'Toutes les combinaisons, dans l’ordre des essais. Hauteur : la somme.', sizes: 'Nombre d’éléments par combinaison', scrub: 'Revoir un essai',
    found: (i: string) => `Trouvé à l’essai ${i}. Le script affiche la combinaison puis s’arrête.`, missing: (n: string) => `Aucune des ${n} combinaisons ne tombe juste. Le script se termine sans rien afficher.`,
    output: 'Sortie du script', silent: '(rien)', running: '…', invalid: 'La cible et les nombres doivent être remplis.',
  },
  en: {
    target: 'Target', numbers: 'The list', value: (n: number) => `Number ${n}`, remove: (n: number) => `Remove number ${n}`, add: 'Add a number', draw: 'Draw another list',
    play: 'Search', pause: 'Pause', again: 'Start over', step: 'One try', speed: 'Speed', slow: 'Slow', normal: 'Normal', fast: 'Fast',
    built: (n: string) => `The script first builds all ${n} combinations, then sums them one by one.`,
    attempt: (i: string, n: string) => `Try ${i} of ${n}`, under: (d: string) => `${d} short`, over: (d: string) => `${d} too much`, exact: 'equal to the target',
    empty: 'empty combination', map: 'Every combination, in the order it is tried. Height: the sum.', sizes: 'Elements per combination', scrub: 'Look back at a try',
    found: (i: string) => `Found on try ${i}. The script prints the combination and stops.`, missing: (n: string) => `None of the ${n} combinations matches. The script ends without printing anything.`,
    output: 'Script output', silent: '(nothing)', running: '…', invalid: 'The target and the numbers must be filled in.',
  },
};

const MAX = 14;
const START = [18.5, 42, 7.25, 63.4, 29.1, 11.35, 35.9, 54.75, 23];
const SPEEDS = { slow: 3, normal: 45, fast: 500 };

export default function mount({ root, lang, reducedMotion, onTheme }: DemoContext) {
  const t = TEXT[lang];
  const locale = lang === 'fr' ? 'fr-FR' : 'en-GB';
  const money = (v: number) => v.toLocaleString(locale, { maximumFractionDigits: 2 });
  const count = (v: number) => v.toLocaleString(locale);

  let result: Search = search(START, 133.1);
  let at = 0; // index of the combination on screen
  let reached = 0; // furthest try
  let playing = !reducedMotion;
  let pending = 0;
  let seed = 3;

  const target = h('input', { type: 'number', min: 0, step: 0.01, value: result.target, inputmode: 'decimal', oninput: rebuild });
  const play = h('button', { type: 'button', class: 'go', onclick: toggle });
  const step = h('button', { type: 'button', onclick: () => { playing = false; advance(1); } }, t.step);
  const speed = h('select', null, (['slow', 'normal', 'fast'] as const).map((s) => h('option', { value: s, selected: s === 'normal' }, t[s])));
  const list = h('ol', { class: 'list' });
  const add = h('button', { type: 'button', onclick: () => { inputs.push(numberInput(random(++seed).int(4, 80))); renderList(); rebuild(); inputs.at(-1)!.focus(); } }, t.add);
  const redraw = h('button', { type: 'button', onclick: drawList }, t.draw);

  const sum = h('strong');
  const gap = h('span', { class: 'gap' });
  const attempt = h('p', { class: 'attempt' });
  const rods = h('div', { class: 'rods' });
  const mark = h('div', { class: 'mark' }, h('span'));
  const goal = h('div', { class: 'goal' });
  const ruler = h('div', { class: 'ruler', 'aria-hidden': 'true' }, goal, rods, mark);
  const canvas = h('canvas', { 'aria-hidden': 'true' });
  const sizes = h('div', { class: 'sizes', 'aria-hidden': 'true' });
  const scrub = h('input', { type: 'range', min: 1, step: 1, 'aria-label': t.scrub, oninput: () => { playing = false; at = Number(scrub.value) - 1; reached = Math.max(reached, at); render(); } });
  const verdict = h('p', { class: 'verdict' });
  const output = h('pre');

  let inputs = START.map(numberInput);

  root.append(h('div', { class: 'sc' },
    h('aside', null,
      h('label', { class: 'target' }, h('span', null, t.target), target),
      h('h2', null, t.numbers), list, h('div', { class: 'listacts' }, add, redraw)),
    h('section', { class: 'bench' },
      h('div', { class: 'controls' }, play, step, h('label', null, h('span', null, t.speed), speed)),
      h('div', { class: 'now' }, h('div', null, attempt, h('p', { class: 'total' }, sum, gap)), h('p', { class: 'note' })),
      ruler,
      h('figure', null, h('figcaption', null, t.map), h('div', { class: 'map' }, canvas), h('div', { class: 'axis' }, h('span', null, t.sizes), sizes), scrub),
      h('div', { class: 'end' }, verdict, h('div', { class: 'out' }, h('span', null, t.output), output)),
    ),
  ));
  const note = root.querySelector<HTMLElement>('.note')!;

  const animation = loop(root, (seconds) => {
    if (!playing) return false;
    pending += Math.max(0, seconds) * SPEEDS[speed.value as keyof typeof SPEEDS];
    const tries = Math.floor(pending);
    pending -= tries;
    if (tries) advance(tries);
    return playing;
  });

  function numberInput(value: number) {
    return h('input', { type: 'number', min: 0, step: 0.01, value, inputmode: 'decimal', oninput: rebuild });
  }

  function drawList() {
    const r = random(++seed * 77);
    inputs = Array.from({ length: 9 }, () => numberInput(round2(r.between(4, 70))));
    const values = inputs.map((i) => Number(i.value));
    target.value = String(round2(r.shuffle(values).slice(0, 4).reduce((a, b) => a + b, 0)));
    renderList();
    rebuild();
  }

  function renderList() {
    list.replaceChildren(...inputs.map((input, i) => {
      input.setAttribute('aria-label', t.value(i + 1));
      return h('li', { style: `--c: var(--c${i % 7})` }, input, h('div', { class: 'bar' }, h('i')),
        h('button', { type: 'button', class: 'x', 'aria-label': t.remove(i + 1), disabled: inputs.length <= 1, onclick: () => { inputs.splice(i, 1); renderList(); rebuild(); add.focus(); } }, '×'));
    }));
    add.disabled = inputs.length >= MAX;
  }

  function rebuild() {
    const values = inputs.map((i) => i.valueAsNumber);
    const goalValue = target.valueAsNumber;
    const valid = values.every((v) => v >= 0) && goalValue >= 0;
    play.disabled = step.disabled = !valid;
    playing = false;
    if (!valid) { note.textContent = t.invalid; render(); return; }
    result = search(values.map(round2), round2(goalValue));
    at = reached = 0;
    render();
  }

  function toggle() {
    if (done()) { at = reached = 0; playing = true; }
    else playing = !playing;
    render();
    animation.wake();
  }

  const done = () => reached >= result.tries - 1;

  function advance(tries: number) {
    at = Math.min(result.tries - 1, reached + tries);
    if (reached >= result.tries - 1) at = result.tries - 1;
    reached = at;
    if (done()) {
      playing = false;
      announce(result.found >= 0 ? t.found(count(result.tries)) : t.missing(count(result.tries)));
    }
    render();
  }

  /** Longest length the ruler shows: the target, with room for what goes past it. */
  const scale = () => Math.max(result.target * 1.3, 1);

  function render() {
    const combo = result.combos[at];
    const value = result.sums[at];
    const exact = value === result.target;
    const over = value > result.target;
    play.textContent = playing ? t.pause : done() ? t.again : t.play;
    attempt.textContent = t.attempt(count(at + 1), count(result.combos.length));
    sum.textContent = money(value);
    gap.textContent = exact ? t.exact : over ? t.over(money(round2(value - result.target))) : t.under(money(round2(result.target - value)));
    gap.className = `gap ${exact ? 'exact' : over ? 'over' : 'under'}`;
    note.textContent = play.disabled ? t.invalid : t.built(count(result.combos.length));

    const full = Math.max(scale(), value);
    rods.replaceChildren(...combo.map((i) => h('div', { class: 'rod', style: `--c: var(--c${i % 7}); width: ${(result.numbers[i] / full) * 100}%` }, h('span', null, money(result.numbers[i])))));
    if (!combo.length) rods.append(h('p', null, t.empty));
    const share = `${(result.target / full) * 100}%`;
    mark.style.left = goal.style.width = share;
    mark.firstChild!.textContent = money(result.target);
    goal.textContent = `${t.target} ${money(result.target)}`;
    ruler.classList.toggle('exact', exact);

    const largest = Math.max(...result.numbers, 1);
    [...list.children].forEach((li, i) => {
      li.classList.toggle('in', combo.includes(i));
      li.querySelector('i')!.style.width = `${((result.numbers[i] ?? 0) / largest) * 100}%`;
    });

    scrub.max = String(reached + 1);
    scrub.value = String(at + 1);
    const finished = done();
    verdict.textContent = finished ? (result.found >= 0 ? t.found(count(result.tries)) : t.missing(count(result.tries))) : '';
    verdict.classList.toggle('hit', finished && result.found >= 0);
    output.textContent = !finished ? t.running : result.found < 0 ? t.silent : `(${result.combos[result.found].map((i) => result.numbers[i]).join(', ')}${result.combos[result.found].length === 1 ? ',' : ''})\n${result.sums[result.found]}`;
    drawMap();
  }

  function drawMap() {
    const box = canvas.parentElement!;
    const [w, height] = [box.clientWidth, box.clientHeight];
    if (!w || !height) return;
    const ratio = Math.min(devicePixelRatio, 2);
    if (canvas.width !== Math.round(w * ratio) || canvas.height !== Math.round(height * ratio)) {
      canvas.width = Math.round(w * ratio);
      canvas.height = Math.round(height * ratio);
    }
    const g = canvas.getContext('2d')!;
    g.setTransform(ratio, 0, 0, ratio, 0, 0);
    g.clearRect(0, 0, w, height);
    const css = getComputedStyle(canvas);
    const ink = css.getPropertyValue('--sc-ink').trim();
    const faint = css.getPropertyValue('--sc-faint').trim();
    const top = Math.max(...result.sums, result.target, 1);
    const n = result.combos.length;
    const cell = w / n;
    const y = (v: number) => height - (v / top) * (height - 6);
    for (let i = 0; i < n; i++) {
      g.fillStyle = i <= reached ? ink : faint;
      g.fillRect(i * cell, y(result.sums[i]), Math.max(0.8, cell - (cell > 4 ? 1 : 0)), height - y(result.sums[i]));
    }
    g.fillStyle = css.getPropertyValue('--sc-goal').trim();
    g.fillRect(0, y(result.target) - 1, w, 2);
    if (done() && result.found >= 0) g.fillRect(result.found * cell - 1, 0, Math.max(3, cell), height);
    // The try on screen: a marker above and below the column.
    g.fillStyle = ink;
    const x = (at + 0.5) * cell;
    g.beginPath();
    g.moveTo(x - 6, 0); g.lineTo(x + 6, 0); g.lineTo(x, 9); g.fill();

    let from = 0;
    sizes.replaceChildren();
    for (let size = 0; size <= result.numbers.length; size++) {
      let to = from;
      while (to < n && result.combos[to].length === size) to++;
      const width = ((to - from) / n) * w;
      sizes.append(h('b', { style: `left:${(from / n) * 100}%;width:${((to - from) / n) * 100}%` }, width >= 14 ? String(size) : ''));
      from = to;
    }
  }

  canvas.addEventListener('click', (event) => {
    const i = Math.floor((event.offsetX / canvas.clientWidth) * result.combos.length);
    playing = false;
    at = Math.min(reached, Math.max(0, i));
    render();
  });
  new ResizeObserver(() => drawMap()).observe(canvas.parentElement!);
  onTheme(() => requestAnimationFrame(drawMap));
  renderList();
  if (reducedMotion) at = reached = result.tries - 1;
  render();
}
