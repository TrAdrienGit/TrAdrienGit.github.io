import './style.css';
import type { DemoContext } from '../_kit/types';
import { announce, h, s } from '../_kit/dom';
import { loop, wait } from '../_kit/time';
import { engine } from './engine';
import { assets, EASES, FX, key, missing, shotAt, step, timeline, TRANSITIONS, yaml, type Ease, type Scene, type Shot, type Transition } from './scene';
import { scenes } from './scenes';

const TEXT = {
  fr: {
    scene: 'Scène', format: 'Format', tall: 'Vertical 1080 × 1920', wide: 'Paysage 1920 × 1080', tabs: 'Réglages du plan', fx: 'Effets', camera: 'Caméra', text: 'Texte', image: 'Image',
    line: 'Réplique du narrateur', title: 'Titre du carton', subtitle: 'Sous-titre du carton', zoomFrom: 'Zoom de départ', zoomTo: 'Zoom d’arrivée', panX: 'Travelling horizontal', shake: 'Tremblement', ease: 'Courbe',
    tint: 'Teinte', amount: 'Force de la teinte', particles: 'Effets à l’image', transition: 'Transition d’entrée', parallax: 'Parallaxe en trois calques', reseed: 'Autre graine pour le décor', float: 'Flottement du premier élément', glow: 'Halo du premier élément',
    noBg: 'Ce plan est un carton sur fond noir, sans décor.', yaml: 'Description du plan', picture: 'Image de la vidéo au temps affiché', play: 'Lecture', pause: 'Pause', prev: 'Image précédente', next: 'Image suivante', time: 'Position dans la vidéo', shots: 'Plans',
    chain: 'Chaîne de fabrication', steps: ['Texte', 'Voix', 'Images', 'Montage', 'Export'], files: ['scene.yaml', 'XTTS-v2', 'ComfyUI', 'timeline.json', 'MP4'],
    ok: 'à jour', redo: (n: number) => `${n} à refaire`, stale: 'à refaire', never: 'pas encore fait', running: 'en cours', build: 'Construire', export: 'Exporter', silent: 'Sans son : la durée des répliques est estimée.',
    cached: 'Tout est en cache : rien à refaire.', built: 'Construction terminée.', exported: 'Export terminé.', frames: (a: number, b: number) => `${a}/${b} images`,
  },
  en: {
    scene: 'Scene', format: 'Format', tall: 'Vertical 1080 × 1920', wide: 'Landscape 1920 × 1080', tabs: 'Shot settings', fx: 'Effects', camera: 'Camera', text: 'Text', image: 'Picture',
    line: 'Narrator line', title: 'Card title', subtitle: 'Card subtitle', zoomFrom: 'Start zoom', zoomTo: 'End zoom', panX: 'Horizontal travel', shake: 'Shake', ease: 'Easing',
    tint: 'Tint', amount: 'Tint strength', particles: 'Effects on screen', transition: 'Incoming transition', parallax: 'Three-layer parallax', reseed: 'New seed for the background', float: 'First element floating', glow: 'First element halo',
    noBg: 'This shot is a title card on black, without a background.', yaml: 'Shot description', picture: 'Video picture at the current time', play: 'Play', pause: 'Pause', prev: 'Previous frame', next: 'Next frame', time: 'Position in the video', shots: 'Shots',
    chain: 'Production chain', steps: ['Text', 'Voice', 'Pictures', 'Editing', 'Export'], files: ['scene.yaml', 'XTTS-v2', 'ComfyUI', 'timeline.json', 'MP4'],
    ok: 'up to date', redo: (n: number) => `${n} to redo`, stale: 'to redo', never: 'not done yet', running: 'running', build: 'Build', export: 'Export', silent: 'No sound: the length of each line is estimated.',
    cached: 'Everything is cached: nothing to redo.', built: 'Build finished.', exported: 'Export finished.', frames: (a: number, b: number) => `${a}/${b} frames`,
  },
};

const icon = (d: string) => s('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true' }, s('path', { d }));
const PLAY = 'M8 5l11 7-11 7z', PAUSE = 'M8 5v14M16 5v14', PREV = 'M15 6l-8 6 8 6M6 5v14', NEXT = 'M9 6l8 6-8 6M18 5v14';

export default async function mount({ root, lang, reducedMotion }: DemoContext) {
  const t = TEXT[lang];
  await document.fonts.load('300 40px "Archivo Variable"');
  const all = scenes(lang);
  let scene: Scene = all[0];
  let tl = timeline(scene);
  let time = 3.4;
  let playing = !reducedMotion;
  let tab = 'fx';
  let shown = -1;
  let busy = false;
  // The invented clips were built once before the visitor arrives.
  const files = new Set(all.flatMap((sc) => assets(sc).map((a) => a.file)));
  const edited = new Map(all.map((sc) => [sc.id, { timeline: key(sc), video: key(sc) }]));

  const canvas = h('canvas', { role: 'img', 'aria-label': t.picture });
  const draw = engine(canvas);

  const picker = h('div', { class: 'vp-switch', role: 'group', 'aria-label': t.scene },
    all.map((sc) => h('button', { type: 'button', onclick: () => open(sc) }, sc.title)));
  const format = h('select', { 'aria-label': t.format, onchange: () => { const tall = format.value === 'tall'; change(() => { scene.width = tall ? 1080 : 1920; scene.height = tall ? 1920 : 1080; }); } },
    h('option', { value: 'tall' }, t.tall), h('option', { value: 'wide' }, t.wide));
  const tabs = h('div', { class: 'vp-tabs', role: 'group', 'aria-label': t.tabs },
    (['fx', 'camera', 'text', 'image'] as const).map((id) => h('button', { type: 'button', 'data-tab': id, onclick: () => { tab = id; controls(); } }, t[id])));
  const panel = h('div', { class: 'vp-panel', tabindex: 0, role: 'group', 'aria-label': t.tabs });
  const code = h('pre', { class: 'vp-yaml', tabindex: 0, 'aria-label': t.yaml });

  const playButton = h('button', { type: 'button', class: 'vp-play', onclick: () => play(!playing) });
  const clock = h('output', { class: 'vp-clock' });
  const scrub = h('input', { type: 'range', min: 0, step: 0.01, 'aria-label': t.time, oninput: () => { play(false); seek(Number(scrub.value)); } });
  const strip = h('div', { class: 'vp-strip', role: 'group', 'aria-label': t.shots });
  const chain = h('ol', { class: 'vp-chain', 'aria-label': t.chain }, t.steps.map((name, i) => h('li', null, h('strong', null, name), h('span', null, t.files[i]), h('em'))));
  const buildButton = h('button', { type: 'button', class: 'solid', onclick: () => void build() }, t.build);
  const exportButton = h('button', { type: 'button', onclick: () => void exportVideo() }, t.export);
  const log = h('p', { class: 'vp-log' }, t.silent);

  const app = h('div', { class: 'vp' },
    h('div', { class: 'vp-top' }, picker, format),
    h('section', { class: 'vp-edit' }, tabs, panel),
    code,
    h('figure', { class: 'vp-stage' }, canvas),
    h('div', { class: 'vp-bottom' },
      h('div', { class: 'vp-transport' },
        h('button', { type: 'button', 'aria-label': t.prev, onclick: () => nudge(-1) }, icon(PREV)), playButton,
        h('button', { type: 'button', 'aria-label': t.next, onclick: () => nudge(1) }, icon(NEXT)), clock),
      h('div', { class: 'vp-line' }, strip, scrub),
      h('div', { class: 'vp-make' }, chain, h('div', { class: 'vp-actions' }, buildButton, exportButton), log),
    ),
  );
  root.append(app);
  app.addEventListener('keydown', (event) => {
    if ((event.target as HTMLElement).closest('input, textarea, select, button')) return;
    if (event.code === 'Space') { event.preventDefault(); play(!playing); }
    else if (event.code === 'ArrowLeft' || event.code === 'ArrowRight') {
      event.preventDefault();
      nudge((event.code === 'ArrowLeft' ? -1 : 1) * (event.shiftKey ? 5 * scene.fps : 1));
    }
  });
  canvas.addEventListener('click', () => play(!playing));

  const anim = loop(app, (seconds) => {
    if (!playing || busy) return false;
    time += seconds;
    if (time >= tl.duration) time = 0;
    frame();
  });

  function frame() {
    draw.render(scene, tl, time);
    scrub.value = String(time);
    const i = shotAt(tl, time);
    clock.textContent = `${time.toFixed(2)} / ${tl.duration.toFixed(2)} s`;
    if (i !== shown) {
      shown = i;
      [...strip.children].forEach((b, n) => b.setAttribute('aria-pressed', String(n === i)));
      controls();
      describe();
    }
  }

  function play(on: boolean) {
    if (busy) return;
    playing = on;
    playButton.replaceChildren(icon(on ? PAUSE : PLAY));
    playButton.setAttribute('aria-label', on ? t.pause : t.play);
    if (on) anim.wake();
  }

  function seek(value: number) {
    time = Math.min(Math.max(0, value), tl.duration - 1 / scene.fps);
    frame();
  }

  function nudge(frames: number) {
    play(false);
    seek(step(time, frames, scene.fps, tl.duration));
  }

  function open(next: Scene) {
    if (busy) return;
    scene = next;
    time = 3.4;
    reset();
    announce(scene.title);
  }

  function reset() {
    tl = timeline(scene);
    time = Math.min(time, tl.duration - 1 / scene.fps);
    scrub.max = String(tl.duration);
    format.value = scene.height > scene.width ? 'tall' : 'wide';
    canvas.parentElement!.dataset.format = format.value;
    [...picker.children].forEach((b, n) => b.setAttribute('aria-pressed', String(all[n] === scene)));
    strip.replaceChildren(...tl.shots.map((timed, n) => h('button', {
      type: 'button', style: `flex-grow:${(timed.end - timed.start).toFixed(2)}`,
      // Read again at each click: editing a line moves the shots that follow.
      onclick: () => { const { start, end } = tl.shots[n]; play(false); seek(start + Math.min(2.4, (end - start) / 2)); },
    }, timed.shot.id)));
    shown = -1;
    status();
    frame();
  }

  /** Applies an edit to the scene: picture, YAML and state of the chain follow at once. */
  function change(edit: () => void) {
    if (busy) return;
    edit();
    const index = shown;
    tl = timeline(scene);
    const { start, end } = tl.shots[index];
    time = Math.min(Math.max(time, start), end - 1 / scene.fps);
    scrub.max = String(tl.duration);
    canvas.parentElement!.dataset.format = scene.height > scene.width ? 'tall' : 'wide';
    [...strip.children].forEach((b, n) => (b as HTMLElement).style.setProperty('flex-grow', (tl.shots[n].end - tl.shots[n].start).toFixed(2)));
    describe();
    status();
    frame();
  }

  const current = (): Shot => scene.shots[Math.max(0, shown)];

  function describe() {
    const before = new Set(yaml(scenes(lang).find((sc) => sc.id === scene.id)!, shown).map((l) => l.text));
    code.replaceChildren(...yaml(scene, shown).map((l) => h('span', { class: before.has(l.text) ? '' : 'changed', style: `--depth:${l.depth}` }, l.text)));
    const mark = code.querySelector<HTMLElement>('.changed');
    if (mark) code.scrollTop = mark.offsetTop - code.clientHeight / 2;
  }

  function field(label: string, input: HTMLElement, value?: HTMLElement) {
    return h('label', { class: 'vp-field' }, h('span', null, label, value ?? null), input);
  }

  function slider(label: string, value: number, min: number, max: number, unit: number, set: (v: number) => void) {
    const out = h('output', null, String(value));
    const input = h('input', {
      type: 'range', min, max, step: unit, value, 'aria-label': label,
      oninput: () => { play(false); out.textContent = input.value; change(() => set(Number(input.value))); },
    });
    return field(label, input, out);
  }

  function select<T extends string>(label: string, values: readonly T[], value: T, set: (v: T) => void) {
    const input = h('select', { 'aria-label': label, onchange: () => change(() => set(input.value as T)) }, values.map((v) => h('option', { value: v, selected: v === value }, v)));
    return field(label, input);
  }

  function text(label: string, value: string, set: (v: string) => void, long = false) {
    const input = h(long ? 'textarea' : 'input', { 'aria-label': label, rows: long ? 3 : undefined, maxlength: long ? 140 : 24 }, long ? value : null);
    input.value = value;
    input.addEventListener('focus', () => play(false));
    input.addEventListener('input', () => change(() => set(input.value)));
    return field(label, input);
  }

  function toggle(label: string, on: boolean, set: (v: boolean) => void) {
    const input = h('input', { type: 'checkbox', checked: on, onchange: () => change(() => set(input.checked)) });
    return h('label', { class: 'vp-check' }, input, h('span', null, label));
  }

  function controls() {
    for (const b of tabs.children as HTMLCollectionOf<HTMLElement>) b.setAttribute('aria-pressed', String(b.dataset.tab === tab));
    const shot = current();
    const items: HTMLElement[] = [];
    if (tab === 'fx') {
      items.push(h('fieldset', { class: 'vp-chips' }, h('legend', null, t.particles),
        FX.map((name) => toggle(name, !!shot.fx?.includes(name), (on) => {
          shot.fx = FX.filter((f) => (f === name ? on : shot.fx?.includes(f)));
        }))));
      const grade = shot.grade ?? { tint: '#4070c0', amount: 0 };
      const tint = h('input', { type: 'color', value: grade.tint, 'aria-label': t.tint, oninput: () => change(() => { shot.grade = { ...grade, ...shot.grade, tint: tint.value }; if (!shot.grade.amount) shot.grade.amount = 0.35; }) });
      items.push(h('div', { class: 'vp-pair' }, field(t.tint, tint), slider(t.amount, grade.amount, 0, 1, 0.05, (v) => { shot.grade = { ...grade, ...shot.grade, amount: v }; })));
      items.push(select<Transition>(t.transition, TRANSITIONS, shot.transition.type, (v) => { shot.transition = { type: v, dur: v === 'cut' ? 0 : shot.transition.dur || 1 }; }));
    } else if (tab === 'camera') {
      const cam = shot.camera;
      items.push(
        slider(t.zoomFrom, cam.from[0], 1, 1.6, 0.01, (v) => { cam.from[0] = v; }),
        slider(t.zoomTo, cam.to[0], 1, 1.6, 0.01, (v) => { cam.to[0] = v; }),
        slider(t.panX, cam.to[1], -0.15, 0.15, 0.01, (v) => { cam.to[1] = v; }),
        slider(t.shake, cam.shake, 0, 3, 0.1, (v) => { cam.shake = v; }),
        select<Ease>(t.ease, EASES, cam.ease, (v) => { cam.ease = v; }),
      );
    } else if (tab === 'text') {
      for (const line of shot.lines ?? []) items.push(text(t.line, line.text, (v) => { line.text = v; }, true));
      const card = shot.card;
      if (card) items.push(text(t.title, card.title, (v) => { card.title = v; }), text(t.subtitle, card.subtitle ?? '', (v) => { card.subtitle = v; }));
    } else {
      const bg = shot.bg;
      if (bg) {
        items.push(h('p', { class: 'vp-prompt' }, h('code', null, `prompt: ${bg.prompt}`)),
          h('button', { type: 'button', onclick: () => change(() => { bg.seed += 1; }) }, t.reseed),
          toggle(t.parallax, bg.parallax, (on) => { bg.parallax = on; }));
      } else items.push(h('p', { class: 'vp-prompt' }, t.noBg));
      const first = shot.elements?.[0];
      if (first) {
        items.push(slider(t.float, first.float ?? 0, 0, 0.04, 0.002, (v) => { first.float = v; }),
          slider(t.glow, first.glow_size ?? 0, 0, 100, 5, (v) => { first.glow_size = v; first.glow ??= '#ffd27a'; }));
      }
    }
    panel.replaceChildren(...items);
  }

  function status() {
    const gone = missing(scene, files);
    const built = edited.get(scene.id)!;
    const now = key(scene);
    const count = (kind: 'voice' | 'image') => gone.filter((a) => a.kind === kind).length;
    const states: [string, boolean][] = [
      [t.ok, true],
      count('voice') ? [t.redo(count('voice')), false] : [t.ok, true],
      count('image') ? [t.redo(count('image')), false] : [t.ok, true],
      built.timeline === now ? [t.ok, true] : [t.stale, false],
      built.video === now ? [t.ok, true] : [t.stale, false],
    ];
    states.forEach(([label, ok], i) => mark(i, label, ok ? 'ok' : 'redo'));
  }

  function mark(i: number, label: string, tone: 'ok' | 'redo' | 'run') {
    const li = chain.children[i] as HTMLElement;
    li.dataset.tone = tone;
    li.querySelector('em')!.textContent = label;
  }

  function lock(on: boolean) {
    busy = on;
    for (const el of app.querySelectorAll<HTMLButtonElement>('.vp-top button, .vp-top select, .vp-edit button, .vp-edit input, .vp-edit textarea, .vp-edit select, .vp-transport button, .vp-strip button, .vp-line input, .vp-actions button')) el.disabled = on;
  }

  /** Same order as build.py: voices, pictures, then the timeline. Files already in the cache are skipped. */
  async function make() {
    const gone = missing(scene, files);
    log.textContent = gone.length || edited.get(scene.id)!.timeline !== key(scene) ? `== ${scene.title}` : t.cached;
    for (const [kind, row] of [['voice', 1], ['image', 2]] as const) {
      const todo = gone.filter((a) => a.kind === kind);
      for (const asset of todo) {
        mark(row, t.running, 'run');
        log.textContent = `${kind} ${asset.file}  ${asset.label.slice(0, 50)}`;
        await wait(reducedMotion ? 0 : 600);
        files.add(asset.file);
      }
      if (todo.length) mark(row, t.ok, 'ok');
    }
    if (edited.get(scene.id)!.timeline !== key(scene)) {
      mark(3, t.running, 'run');
      log.textContent = `duration ${tl.duration.toFixed(1)} s, ok timeline build/timeline.json`;
      await wait(reducedMotion ? 0 : 500);
      edited.get(scene.id)!.timeline = key(scene);
    }
    status();
  }

  async function build() {
    if (busy) return;
    lock(true);
    await make();
    lock(false);
    announce(t.built);
  }

  /** As export.mjs does: every frame is drawn in turn, then encoded. */
  async function exportVideo() {
    if (busy) return;
    const was = playing;
    play(false);
    lock(true);
    await make();
    const total = Math.round(tl.duration * scene.fps);
    const back = time;
    mark(4, t.running, 'run');
    const shots = reducedMotion ? 0 : 90;
    for (let i = 0; i <= shots; i++) {
      const done = shots ? Math.round((total * i) / shots) : total;
      time = Math.min(done / scene.fps, tl.duration - 1 / scene.fps);
      frame();
      log.textContent = t.frames(done, total);
      if (shots) await wait(30);
    }
    edited.get(scene.id)!.video = key(scene);
    log.textContent = `ok render/${scene.id}.mp4, ${t.frames(total, total)}`;
    lock(false);
    status();
    seek(back);
    play(was);
    announce(t.exported);
  }

  reset();
  play(playing);
}
