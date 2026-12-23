import './style.css';
import type { DemoContext } from '../_kit/types';
import { announce, h, s } from '../_kit/dom';
import { loop } from '../_kit/time';
import { DEFAULTS, generate, Kind, METHODS, type Note, type Result, type Settings } from './generator';
import { draw, type Ink } from './plan';

const FR = {
  script: 'La méthode Start()', plan: 'Plan vu de dessus, nord en haut', settings: 'Réglages', console: 'Console', log: 'Messages de la génération',
  seed: 'Graine', columns: 'Salles en largeur', rows: 'Salles en hauteur', size: 'Cases par côté de salle', other: 'Autre graine',
  cases: 'Cas à voir', repair: 'Accès refusé, puis réparé', endless: 'Génération sans fin', crash: 'Plan non carré : plantage', script_: 'Réglages du script',
  play: 'Lire', pause: 'Pause', again: 'Rejouer', back: 'Étape précédente', next: 'Étape suivante', end: 'Plan fini', position: 'Étape', speed: 'Vitesse',
  step: (a: number, b: number) => `${a} sur ${b}`,
  legend: { entrance: 'E : entrée', rooms: '1 à 4 : types de salle', removed: 'barré : détruite en fin d’image', reached: 'point : case atteinte', lost: 'croix : case isolée' },
  note: {
    grid: (n: number) => `${n} cases posées.`,
    border: 'Le bord de la grille est retiré.',
    space: (n: number) => `${n} blocs de salle numérotés.`,
    entrance: 'La salle d’entrée est choisie sur la rangée du bas.',
    kinds: 'Chaque autre bloc reçoit un type, de 1 à 4.',
    removed: (n: number) => `Salle retirée (${n}). Seules la rangée du bas et la colonne de gauche peuvent l’être.`,
    outer: 'Les côtés donnant dehors sont notés comme murs extérieurs.',
    merge: (n: number) => `Deux blocs de même type voisins fusionnent (${n}).`,
    inner: 'Un mur intérieur est noté entre deux numéros de salle différents.',
    clean: (n: number) => `Les listes vides sont ôtées : il reste ${n} salles.`,
    walls: (a: number, b: number, c: number) => (a + b + c ? `Debug.LogError : ${a} case(s) à plus de 2 murs intérieurs, ${b} à plus de 2 murs extérieurs, ${c} mur(s) superposé(s).` : 'Contrôle des murs : aucune erreur.'),
    doors: 'Des portes remplacent des murs intérieurs.',
    doubleDoor: (i: number, j: number) => `Suppression d’une porte double en (${i},${j}).`,
    entryDoor: 'La porte d’entrée est percée dans le mur du bas.',
    noEntryDoor: 'Aucune porte d’entrée n’a été posée.',
    crawl: (a: number, b: number) => `Le parcours d’accès a atteint ${a} cases sur ${b}.`,
    unreachable: (a: number, b: number) => `Des salles ne sont pas atteignables : ${a} cases sur ${b}. Les cases des salles retirées comptent encore.`,
    newDoor: (i: number, j: number) => `Création d’une porte pour joindre 2 salles en (${i},${j}).`,
    valid: (n: number) => `Map validée : ${n} cases atteintes.`,
    loop: 'Aucune porte ne peut être créée : CrawlerCheck() se rappellerait sans fin, jusqu’au dépassement de pile.',
    crash: 'Exception : la colonne de l’entrée, tirée d’après le nombre de rangées, sort de la liste.',
    built: 'Les objets sont placés dans la scène.',
  },
};
type Text = typeof FR;
const EN: Text = {
  script: 'The Start() method', plan: 'Plan seen from above, north up', settings: 'Settings', console: 'Console', log: 'Messages of the generation',
  seed: 'Seed', columns: 'Rooms across', rows: 'Rooms up', size: 'Tiles per room side', other: 'Another seed',
  cases: 'Cases to see', repair: 'Access refused, then fixed', endless: 'Endless generation', crash: 'Non-square plan: crash', script_: 'Script settings',
  play: 'Play', pause: 'Pause', again: 'Replay', back: 'Previous step', next: 'Next step', end: 'Finished plan', position: 'Step', speed: 'Speed',
  step: (a, b) => `${a} of ${b}`,
  legend: { entrance: 'E: entrance', rooms: '1 to 4: room types', removed: 'struck out: destroyed at end of frame', reached: 'dot: tile reached', lost: 'cross: tile cut off' },
  note: {
    grid: (n) => `${n} tiles laid.`,
    border: 'The border of the grid is removed.',
    space: (n) => `${n} room blocks numbered.`,
    entrance: 'The entrance room is picked on the bottom row.',
    kinds: 'Every other block gets a type, 1 to 4.',
    removed: (n) => `Room removed (${n}). Only the bottom row and the left column can be.`,
    outer: 'Sides facing outside are noted as outer walls.',
    merge: (n) => `Two neighbouring blocks of the same type merge (${n}).`,
    inner: 'An inner wall is noted between two different room numbers.',
    clean: (n) => `Empty lists are dropped: ${n} rooms are left.`,
    walls: (a, b, c) => (a + b + c ? `Debug.LogError: ${a} tile(s) with more than 2 inner walls, ${b} with more than 2 outer walls, ${c} overlapping wall(s).` : 'Wall check: no error.'),
    doors: 'Doors replace some inner walls.',
    doubleDoor: (i, j) => `Double door removed at (${i},${j}).`,
    entryDoor: 'The front door is cut in the bottom wall.',
    noEntryDoor: 'No front door was placed.',
    crawl: (a, b) => `The access check reached ${a} tiles out of ${b}.`,
    unreachable: (a, b) => `Some rooms cannot be reached: ${a} tiles out of ${b}. Tiles of removed rooms still count.`,
    newDoor: (i, j) => `Door created to join 2 rooms at (${i},${j}).`,
    valid: (n) => `Map validated: ${n} tiles reached.`,
    loop: 'No door can be created: CrawlerCheck() would call itself for ever, until the stack overflows.',
    crash: 'Exception: the entrance column, drawn from the number of rows, falls outside the list.',
    built: 'The objects are placed in the scene.',
  },
};

const PRESETS: Record<'repair' | 'endless' | 'crash', Settings> = {
  repair: { seed: 23, columns: 5, rows: 5, size: 3 },
  endless: { seed: 8, columns: 3, rows: 3, size: 4 },
  crash: { seed: 2, columns: 2, rows: 8, size: 3 },
};
const SPEEDS = [3, 6, 14, 30];
const BAD: Note['type'][] = ['unreachable', 'noEntryDoor', 'loop', 'crash'];

const INKS: Record<'light' | 'dark', Ink> = {
  light: {
    paper: '#eeeef1', ink: '#15161b', faint: '#c2c2cb', red: '#c01f1f',
    kinds: { [Kind.None]: '#dcdce2', [Kind.Entrance]: '#eeaaa4', [Kind.Room1]: '#bfdcb8', [Kind.Room2]: '#b4c9ea', [Kind.Room3]: '#eddf9f', [Kind.Room4]: '#e2bfdc', [Kind.Deleted]: '#dcdce2' },
  },
  dark: {
    paper: '#1b1c22', ink: '#f1f1f4', faint: '#34363f', red: '#ff6b61',
    kinds: { [Kind.None]: '#2d2f37', [Kind.Entrance]: '#7a3430', [Kind.Room1]: '#335031', [Kind.Room2]: '#2f466b', [Kind.Room3]: '#5f5320', [Kind.Room4]: '#5a3455', [Kind.Deleted]: '#2d2f37' },
  },
};

export default function mount({ root, lang, reducedMotion, theme, onTheme }: DemoContext) {
  const t = lang === 'fr' ? FR : EN;
  const settings: Settings = { ...PRESETS.repair };
  let result: Result = generate(settings);
  let index = reducedMotion ? result.steps.length - 1 : 0;
  let playing = !reducedMotion;
  let debt = 0;
  let speed = 1;
  let ink = INKS[theme];

  const describe = (note: Note): string => {
    const n = t.note;
    switch (note.type) {
      case 'grid': return n.grid(note.count);
      case 'space': return n.space(note.rooms);
      case 'removed': return n.removed(note.count);
      case 'merge': return n.merge(note.count);
      case 'clean': return n.clean(note.left);
      case 'walls': return n.walls(note.threeIn, note.threeOut, note.overlap);
      case 'doubleDoor': return n.doubleDoor(note.i, note.j);
      case 'newDoor': return n.newDoor(note.i, note.j);
      case 'crawl': return n.crawl(note.reached, note.total);
      case 'unreachable': return n.unreachable(note.reached, note.total);
      case 'valid': return n.valid(note.total);
      default: return n[note.type];
    }
  };

  // The calls of Start(), in order: the list is also the way to jump.
  const calls = METHODS.map((name) => h('button', { type: 'button', onclick: () => jump(result.steps.findIndex((x) => x.method === name)) }, h('code', null, `${name}();`)));
  const script = h('nav', { class: 'us-script', 'aria-label': t.script }, h('h2', null, t.script), h('ol', null, calls.map((c) => h('li', null, c))));

  const canvas = h('canvas', { role: 'img', 'aria-label': t.plan });
  const message = h('p', { class: 'us-now' });
  const legend = h('ul', { class: 'us-legend' }, Object.values(t.legend).map((text) => h('li', null, text)));

  const icon = (d: string) => s('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true' }, s('path', { d }));
  const PATHS = { play: 'M8 5l11 7-11 7z', pause: 'M9 5v14M15 5v14', back: 'M18 6l-9 6 9 6zM6 5v14', next: 'M6 6l9 6-9 6zM18 5v14', end: 'M5 6l7 6-7 6zM12 6l7 6-7 6zM21 5v14' };
  const tool = (path: keyof typeof PATHS, label: string, onclick: () => void) => h('button', { type: 'button', 'aria-label': label, title: label, onclick }, icon(PATHS[path]));
  const playButton = tool('play', t.play, () => {
    if (!playing && index === result.steps.length - 1) index = 0;
    playing = !playing;
    debt = 0;
    render();
    handle.wake();
  });
  const position = h('input', { type: 'range', min: 0, 'aria-label': t.position, oninput: () => jump(Number(position.value)) });
  const counter = h('output');
  const speedSelect = h('select', { 'aria-label': t.speed, onchange: () => (speed = Number(speedSelect.value)) },
    SPEEDS.map((_, i) => h('option', { value: i, selected: i === speed }, `× ${2 ** i}`)));
  const transport = h('div', { class: 'us-transport' },
    tool('back', t.back, () => jump(index - 1)), playButton, tool('next', t.next, () => jump(index + 1)), tool('end', t.end, () => jump(result.steps.length - 1)),
    position, counter, speedSelect);

  const seed = h('input', { type: 'number', min: 0, max: 999999, step: 1, 'aria-label': t.seed, onchange: () => apply({ seed: Math.max(0, Math.min(999999, Math.floor(Number(seed.value) || 0))) }) });
  const number = (key: 'columns' | 'rows' | 'size', min: number, max: number) => {
    const select = h('select', { 'aria-label': t[key], onchange: () => apply({ [key]: Number(select.value) }) },
      Array.from({ length: max - min + 1 }, (_, i) => h('option', { value: min + i }, String(min + i))));
    return { select, row: h('label', { class: 'us-field' }, h('span', null, t[key]), select) };
  };
  const fields = { columns: number('columns', 2, 8), rows: number('rows', 2, 8), size: number('size', 2, 4) };
  const preset = (label: string, value: Settings) => h('button', { type: 'button', class: 'us-case', onclick: () => apply(value) }, label);
  const form = h('section', { class: 'us-settings', 'aria-label': t.settings },
    h('h2', null, t.settings),
    h('div', { class: 'us-seed' }, h('label', { class: 'us-field' }, h('span', null, t.seed), seed),
      h('button', { type: 'button', class: 'us-case', onclick: () => apply({ seed: settings.seed + 1 }) }, t.other)),
    fields.columns.row, fields.rows.row, fields.size.row,
    h('h3', null, t.cases),
    preset(t.repair, PRESETS.repair), preset(t.endless, PRESETS.endless), preset(t.crash, PRESETS.crash),
    preset(t.script_, { seed: PRESETS.repair.seed, ...DEFAULTS }));

  const log = h('ol', { class: 'us-log', tabindex: 0, 'aria-label': t.log });
  const consolePanel = h('section', { class: 'us-console', 'aria-label': t.console }, h('h2', null, t.console), log);

  root.append(h('div', { class: 'us', tabindex: 0, role: 'group', 'aria-label': 'LevelGenerator.cs' }, script,
    h('div', { class: 'us-board' }, message, h('div', { class: 'us-sheet' }, canvas), legend, transport),
    h('div', { class: 'us-side' }, form, consolePanel)));

  function apply(change: Partial<Settings>) {
    Object.assign(settings, change);
    result = generate(settings);
    index = reducedMotion ? result.steps.length - 1 : 0;
    playing = !reducedMotion;
    debt = 0;
    render();
    handle.wake();
    announce(describe(result.steps.at(-1)!.note));
  }

  function jump(to: number) {
    if (to < 0 || to >= result.steps.length) return;
    index = to;
    playing = false;
    render();
    handle.wake();
  }

  function paint() {
    const scale = Math.min(devicePixelRatio || 1, 2);
    const w = canvas.clientWidth;
    const h_ = canvas.clientHeight;
    if (!w || !h_) return;
    if (canvas.width !== Math.round(w * scale) || canvas.height !== Math.round(h_ * scale)) {
      canvas.width = Math.round(w * scale);
      canvas.height = Math.round(h_ * scale);
    }
    const context = canvas.getContext('2d')!;
    context.setTransform(scale, 0, 0, scale, 0, 0);
    draw(context, result.steps[index], result.width, result.height, w, h_, ink, getComputedStyle(root).fontFamily);
  }

  function render() {
    const step = result.steps[index];
    const last = index === result.steps.length - 1;
    seed.value = String(settings.seed);
    for (const key of ['columns', 'rows', 'size'] as const) fields[key].select.value = String(settings[key]);
    position.max = String(result.steps.length - 1);
    position.value = String(index);
    counter.textContent = t.step(index + 1, result.steps.length);
    const label = playing ? t.pause : last ? t.again : t.play;
    playButton.setAttribute('aria-label', label);
    playButton.title = label;
    playButton.replaceChildren(icon(playing ? PATHS.pause : PATHS.play));
    message.textContent = describe(step.note);
    message.classList.toggle('bad', BAD.includes(step.note.type));
    calls.forEach((button, i) => {
      const present = result.steps.some((x) => x.method === METHODS[i]);
      button.disabled = !present;
      if (METHODS[i] === step.method) button.setAttribute('aria-current', 'step');
      else button.removeAttribute('aria-current');
    });
    // Console: one line per distinct kind of message, the latest at the bottom.
    const lines: { note: Note; text: string }[] = [];
    for (const x of result.steps.slice(0, index + 1)) {
      const entry = { note: x.note, text: describe(x.note) };
      if (lines.at(-1)?.note.type === x.note.type && !['newDoor', 'doubleDoor', 'unreachable'].includes(x.note.type)) lines[lines.length - 1] = entry;
      else lines.push(entry);
    }
    log.replaceChildren(...lines.map(({ note, text }) => h('li', { class: BAD.includes(note.type) ? 'bad' : '' }, text)));
    log.scrollTop = log.scrollHeight;
    paint();
  }

  const handle = loop(root, (seconds) => {
    if (!playing) return false;
    // Failures stay longer on screen.
    const hold = BAD.includes(result.steps[index].note.type) || result.steps[index].note.type === 'newDoor' ? 0.25 : 1;
    debt += seconds * SPEEDS[speed] * hold;
    if (debt < 1) return true;
    debt = 0;
    if (index < result.steps.length - 1) index++;
    else playing = false;
    if (!playing || index === result.steps.length - 1) {
      playing = false;
      announce(describe(result.steps[index].note));
    }
    render();
    return playing;
  });

  new ResizeObserver(() => paint()).observe(canvas);
  onTheme((next) => {
    ink = INKS[next];
    paint();
  });
  render();
}
