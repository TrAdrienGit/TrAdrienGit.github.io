import './style.css';
import type { DemoContext } from '../_kit/types';
import { announce, h, s } from '../_kit/dom';
import { loop } from '../_kit/time';
import type { Cloth, Vec3 } from '@/bll/cloth/engine';
import { activeObjects, initialState, run, type Flag } from './commands';
import { Renderer } from './renderer';
import {
  arrange, basis, buildCloth, collider, corners, linkCount, OBJECTS, pickFront, ray, RESOLUTIONS, restiffen, side, toObj,
  type Camera, type ObjectKind, type Stiffness,
} from './scene';

const TEXT = {
  fr: {
    scene: 'Scène : un drap tombe sur un objet. Flèches pour tourner, plus et moins pour approcher.',
    objects: 'Objet sous le drap', shapes: { sphere: 'Sphère', box: 'Cube', cylinder: 'Cylindre', cone: 'Cône' },
    again: 'Recommencer', pause: 'Pause', resume: 'Reprendre', step: 'Image suivante', bare: 'Points et liens', settings: 'Réglages', console: 'Console',
    hint: 'Le tissu s’attrape et se tire. Le fond fait tourner la vue.', close: 'Fermer',
    wind: 'Vent', gravity: 'Gravité', stiffness: 'Raideur', soft: 'Souple', canvas: 'Toile', stiff: 'Raide', mesh: 'Maillage', off: 'coupé',
    pins: 'Points fixés', corners: 'Les 4 coins', side: 'Un côté', self: 'Auto-collision', colour: 'Couleur du tissu', garance: 'Garance', ecru: 'Écru',
    points: (n: number) => `${n.toLocaleString('fr-FR')} points`, links: (n: number) => `${n.toLocaleString('fr-FR')} liens`,
    cost: (ms: string) => `calcul ${ms} ms par image`, frame: (n: number) => `image ${n}`,
    strain: { pulled: 'étiré', rest: 'au repos', pushed: 'comprimé' },
    command: 'Commande', send: 'Exécuter', history: 'Historique des commandes', help: 'help liste les commandes.',
    exit: 'exit ferme la fenêtre du programme d’origine. Ici, seule la console se ferme.',
    recorded: (n: number) => `${n} image${n > 1 ? 's' : ''} en mémoire`, full: ' (maximum atteint)', download: (name: string) => `Télécharger ${name}`,
    unsupported: 'Cette démo a besoin de WebGL2, absent de ce navigateur.',
    say: { reset: 'Le drap retombe.', bare: 'Vue des points et des liens.', solid: 'Vue du tissu.' },
  },
  en: {
    scene: 'Scene: a cloth falls on an object. Arrows to turn, plus and minus to zoom.',
    objects: 'Object under the cloth', shapes: { sphere: 'Sphere', box: 'Cube', cylinder: 'Cylinder', cone: 'Cone' },
    again: 'Restart', pause: 'Pause', resume: 'Resume', step: 'Next frame', bare: 'Points and links', settings: 'Settings', console: 'Console',
    hint: 'Grab the fabric and pull. Drag the background to turn around.', close: 'Close',
    wind: 'Wind', gravity: 'Gravity', stiffness: 'Stiffness', soft: 'Soft', canvas: 'Canvas', stiff: 'Stiff', mesh: 'Mesh', off: 'off',
    pins: 'Held points', corners: 'The 4 corners', side: 'One side', self: 'Self-collision', colour: 'Cloth colour', garance: 'Madder', ecru: 'Ecru',
    points: (n: number) => `${n.toLocaleString('en-GB')} points`, links: (n: number) => `${n.toLocaleString('en-GB')} links`,
    cost: (ms: string) => `${ms} ms of physics per frame`, frame: (n: number) => `frame ${n}`,
    strain: { pulled: 'stretched', rest: 'at rest', pushed: 'compressed' },
    command: 'Command', send: 'Run', history: 'Command history', help: 'help lists the commands.',
    exit: 'exit closes the window of the original program. Here only the console closes.',
    recorded: (n: number) => `${n} frame${n > 1 ? 's' : ''} in memory`, full: ' (maximum reached)', download: (name: string) => `Download ${name}`,
    unsupported: 'This demo needs WebGL2, which this browser lacks.',
    say: { reset: 'The cloth falls again.', bare: 'Points and links view.', solid: 'Cloth view.' },
  },
};

const DYES: Record<'garance' | 'ecru', Vec3> = { garance: [0.66, 0.15, 0.12], ecru: [0.8, 0.745, 0.625] };
const STIFFNESS: Stiffness[] = ['soft', 'canvas', 'stiff'];
const FORCE = { soft: 500, canvas: 2000, stiff: 8000 };
const STEP = 1 / 60;
const MAX_RECORD = 300;

const ICONS = {
  sphere: 'M12 3a9 9 0 1 1 0 18a9 9 0 1 1 0-18zM3.4 12c2 3.6 15.2 3.6 17.2 0',
  box: 'M12 3l8 4v10l-8 4-8-4V7zM4 7l8 4 8-4M12 11v10',
  cylinder: 'M5 6c0-4 14-4 14 0s-14 4-14 0v12c0 4 14 4 14 0V6',
  cone: 'M12 3L5 18c0 4 14 4 14 0zM5 18c0-4 14-4 14 0',
  again: 'M5 12a7 7 0 1 0 2.2-5.1M5 3.5v4h4',
  pause: 'M9 5v14M15 5v14',
  play: 'M8 5l11 7-11 7z',
  step: 'M6 5l9 7-9 7zM18 5v14',
  bare: 'M5 5h14v14H5zM5 12h14M12 5v14M5 5l14 14M3.6 5a1.4 1.4 0 1 0 2.8 0a1.4 1.4 0 1 0-2.8 0M17.6 19a1.4 1.4 0 1 0 2.8 0a1.4 1.4 0 1 0-2.8 0',
  settings: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 4.5v5M9 14.5v5',
  console: 'M5 7l5 5-5 5M12.5 17H19',
  close: 'M6 6l12 12M18 6L6 18',
};
const icon = (name: keyof typeof ICONS) => s('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true' }, s('path', { d: ICONS[name] }));

export default function mount({ root, lang, reducedMotion, onTheme, theme }: DemoContext) {
  const t = TEXT[lang];
  const decimal = (value: number, digits = 1) => value.toLocaleString(lang === 'fr' ? 'fr-FR' : 'en-GB', { minimumFractionDigits: digits, maximumFractionDigits: digits });

  const canvas = h('canvas', { tabindex: 0, role: 'application', 'aria-label': t.scene });
  const gl = canvas.getContext('webgl2', { antialias: true });
  if (!gl) {
    root.append(h('p', { class: 'dp-none' }, t.unsupported));
    return;
  }
  const renderer = new Renderer(gl);

  const state = initialState();
  let resolution = window.innerWidth < 700 ? 32 : 44;
  let stiffness: Stiffness = 'canvas';
  let wind = 8;
  let gravity = 9.81;
  let dye: keyof typeof DYES = 'garance';
  let dark = theme === 'dark';
  let cloth: Cloth = buildCloth(resolution, stiffness);
  renderer.use(cloth);
  const camera: Camera = { yaw: 0.55, pitch: 0.5, distance: 7, target: [0, 0.62, 0], fov: 0.56, aspect: 1, lift: 0.1 };
  let zoom = 1;
  let debt = 0;
  /** Frames without movement; the simulation sleeps beyond a second. */
  let still = 0;
  let frameNumber = 0;
  let cost = 0;
  let shown = 0;
  const last = new Float32Array(60 * 60 * 3);
  let records: Float32Array[] = [];
  state.cameraPaused = reducedMotion;

  // Readout, hint, legend of the bare view.
  const readout = h('p', { class: 'dp-readout' });
  const hint = h('p', { class: 'dp-hint' }, t.hint);
  const legend = h('p', { class: 'dp-legend', hidden: true },
    h('span', { class: 'pulled' }, t.strain.pulled), h('span', { class: 'rest' }, t.strain.rest), h('span', { class: 'pushed' }, t.strain.pushed));
  const vertex = h('span', { class: 'dp-vertex', hidden: true });

  // Bar.
  const button = (name: keyof typeof ICONS, label: string, onclick: () => void, extra: Record<string, unknown> = {}) =>
    h('button', { type: 'button', onclick, title: label, ...extra }, icon(name), h('span', null, label));
  const shapeButtons = OBJECTS.map((kind) => button(kind, t.shapes[kind], () => choose(kind), { 'data-kind': kind }));
  const pauseButton = button('pause', t.pause, () => command('pause'));
  const stepButton = button('step', t.step, () => { if (!state.paused) command('pause'); simulate(); loopHandle.wake(); });
  const bareButton = button('bare', t.bare, () => command(state.flags.tissuWire ? 'disable tissuWire' : 'enable tissuWire'), { 'aria-pressed': 'false' });
  const settingsButton = button('settings', t.settings, () => toggle(settings), { 'aria-expanded': 'false' });
  const consoleButton = button('console', t.console, () => toggle(terminal), { 'aria-expanded': 'false' });
  const bar = h('div', { class: 'dp-bar' },
    h('div', { class: 'dp-shapes', role: 'group', 'aria-label': t.objects }, shapeButtons),
    h('div', { class: 'dp-tools' },
      button('again', t.again, () => command('resetPos')), pauseButton, stepButton, bareButton, settingsButton, consoleButton),
  );

  // Settings.
  const range = (label: string, min: number, max: number, step: number, value: number, input: (v: number) => void, done: () => void) => {
    const out = h('output');
    const field = h('input', { type: 'range', min, max, step, value, 'aria-label': label, oninput: () => input(Number(field.value)), onchange: done });
    return { field, out, row: h('label', { class: 'dp-range' }, h('span', null, label), out, field) };
  };
  const windRange = range(t.wind, 0, 20, 1, 0, (v) => {
    if (v > 0) wind = v;
    state.flags.wind = v > 0;
    changed();
  }, () => {
    note(state.flags.wind ? 'enable wind' : 'disable wind', `${state.flags.wind ? 'wind set to enabled' : 'wind set to disabled'}`);
    if (state.flags.wind) config(`physics.wind.amplitude = ${wind}`);
  });
  const gravityRange = range(t.gravity, 1, 20, 0.2, 9.8, (v) => {
    gravity = v;
    state.flags.gravity = true;
    changed();
  }, () => config(`physics.gravity.amplitude = ${(gravity * 0.005).toFixed(4)}`));

  const choices = <T extends string | number>(label: string, values: T[], name: (v: T) => string, pick: (v: T) => void) => {
    const buttons = values.map((value) => h('button', { type: 'button', 'data-value': value, onclick: () => pick(value) }, name(value)));
    return {
      row: h('div', { class: 'dp-choice', role: 'group', 'aria-label': label }, h('span', null, label), h('div', null, buttons)),
      set(current: T) {
        for (const b of buttons) b.setAttribute('aria-pressed', String(b.dataset.value === String(current)));
      },
    };
  };
  const stiffnessChoice = choices(t.stiffness, STIFFNESS, (v) => t[v], (v) => {
    stiffness = v;
    cloth = restiffen(cloth, v);
    renderer.use(cloth);
    config(`physics.tension.force = ${FORCE[v]}`);
    changed();
  });
  const meshChoice = choices(t.mesh, RESOLUTIONS, (v) => `${v}²`, (v) => {
    resolution = v;
    config(`tissu.resolutionX = ${v}, resolutionY = ${v}`);
    rebuild();
  });
  const dyeChoice = choices(t.colour, ['garance', 'ecru'] as const as ('garance' | 'ecru')[], (v) => t[v], (v) => {
    dye = v;
    changed();
  });
  const check = (label: string, onchange: (on: boolean) => void) => {
    const box = h('input', { type: 'checkbox', onchange: () => onchange(box.checked) });
    return { box, row: h('label', { class: 'dp-check' }, box, label) };
  };
  const cornersCheck = check(t.corners, (on) => command(on ? 'lockCorner' : 'unlockCorner'));
  const sideCheck = check(t.side, (on) => command(on ? 'lockSide' : 'unlockSide'));
  const selfCheck = check(t.self, (on) => command(on ? 'enable selfCollision' : 'disable selfCollision'));

  const panel = (title: string, ...children: Node[]) => {
    const element: HTMLElement = h('section', { class: 'dp-panel', 'aria-label': title, hidden: true },
      h('header', null, h('h2', null, title), h('button', { type: 'button', 'aria-label': `${t.close} : ${title}`, onclick: () => toggle(element, false) }, icon('close'))),
      ...children);
    return element;
  };
  const settings = panel(t.settings,
    windRange.row, gravityRange.row, stiffnessChoice.row, meshChoice.row,
    h('fieldset', null, h('legend', null, t.pins), cornersCheck.row, sideCheck.row),
    selfCheck.row, dyeChoice.row);
  settings.classList.add('dp-settings');

  const history = h('ol', { class: 'dp-history', 'aria-label': t.history, tabindex: 0 }, h('li', { class: 'reply' }, t.help));
  const input = h('input', { type: 'text', 'aria-label': t.command, placeholder: 'enable selfCollision', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false' });
  const record = h('p', { class: 'dp-record', hidden: true });
  const terminal = panel(t.console, history, record,
    h('form', { onsubmit: (event: Event) => { event.preventDefault(); const line = input.value; input.value = ''; if (line.trim()) command(line, true); } },
      input, h('button', { type: 'submit' }, t.send)));
  terminal.classList.add('dp-terminal');

  root.append(h('div', { class: 'dp' }, canvas, h('div', { class: 'dp-top' }, readout, legend, hint), vertex, settings, terminal, bar));

  function toggle(target: HTMLElement, open = target.hidden) {
    target.hidden = !open;
    // On a narrow screen the two panels would cover each other.
    if (open && root.clientWidth < 900) (target === settings ? terminal : settings).hidden = true;
    settingsButton.setAttribute('aria-expanded', String(!settings.hidden));
    consoleButton.setAttribute('aria-expanded', String(!terminal.hidden));
    if (open) {
      history.scrollTop = history.scrollHeight;
      // Ready to type, except by touch: the keyboard of a phone would cover the cloth.
      if (target === terminal && matchMedia('(pointer: fine)').matches) terminal.querySelector('input')?.focus();
    } else if (target.contains(document.activeElement) || document.activeElement === document.body) (target === settings ? settingsButton : consoleButton).focus();
  }

  function add(kind: 'typed' | 'reply' | 'config', text: string) {
    history.append(h('li', { class: kind }, text));
    while (history.childElementCount > 80) history.firstElementChild!.remove();
    history.scrollTop = history.scrollHeight;
  }
  /** A setting that the original reads from its config.json rather than from a command. */
  const config = (text: string) => add('config', `config.json  ${text}`);
  function note(line: string, reply: string) {
    add('typed', line);
    add('reply', reply);
  }

  /** Every control of the screen goes through the console of the original. */
  function command(line: string, typed = false) {
    const pinned = cloth;
    const result = run(line, state, pinned);
    add('typed', line.trim());
    for (const reply of result.lines) add('reply', reply);
    if (result.effect === 'reset') rebuild();
    if (result.effect === 'exit') {
      add('reply', t.exit);
      announce(t.exit);
      if (typed) toggle(terminal, false);
    }
    if (result.effect === 'clearRecords') records = [];
    showRecords();
    changed();
    if (typed) announce(result.lines.join(', '));
  }

  function showRecords() {
    record.hidden = !records.length && !state.recording;
    if (record.hidden) return;
    record.replaceChildren(h('span', null, t.recorded(records.length) + (records.length >= MAX_RECORD ? t.full : '')));
    if (!state.recording && records.length) {
      const name = `frame_${String(records.length - 1).padStart(4, '0')}.obj`;
      record.append(h('button', { type: 'button', onclick: () => download(name) }, t.download(name)));
    }
  }

  function download(name: string) {
    const url = URL.createObjectURL(new Blob([toObj(records[records.length - 1], cloth.triangles)], { type: 'text/plain' }));
    h('a', { href: url, download: name }).click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  /** The chosen object replaces the others, and the cloth falls again. */
  function choose(kind: ObjectKind) {
    for (const other of activeObjects(state)) if (other !== kind) command(`disable ${other}`);
    if (!state.flags[kind]) command(`enable ${kind}`);
    command('resetPos');
  }

  function rebuild() {
    const held = { corners: corners(cloth).every((i) => cloth.fixed[i]), side: side(cloth).every((i) => cloth.fixed[i]) };
    cloth = buildCloth(resolution, stiffness);
    // The pins of the four corners or of one side stay where the visitor put them.
    if (held.corners) for (const i of corners(cloth)) cloth.pin(i);
    else if (held.side) for (const i of side(cloth)) cloth.pin(i);
    renderer.use(cloth);
    records = [];
    frameNumber = 0;
    changed();
    if (reducedMotion) settle();
    announce(t.say.reset);
  }

  function changed() {
    still = 0;
    const flags = state.flags;
    for (const b of shapeButtons) b.setAttribute('aria-pressed', String(flags[b.dataset.kind as Flag]));
    pauseButton.replaceChildren(icon(state.paused ? 'play' : 'pause'), h('span', null, state.paused ? t.resume : t.pause));
    pauseButton.title = state.paused ? t.resume : t.pause;
    if (bareButton.getAttribute('aria-pressed') !== String(flags.tissuWire)) announce(flags.tissuWire ? t.say.bare : t.say.solid);
    bareButton.setAttribute('aria-pressed', String(flags.tissuWire));
    legend.hidden = !flags.tissuWire;
    if (!flags.tissuWire) vertex.hidden = true;
    windRange.field.value = String(flags.wind ? wind : 0);
    windRange.out.textContent = flags.wind ? String(wind) : t.off;
    gravityRange.field.value = String(gravity);
    gravityRange.out.textContent = flags.gravity ? `${decimal(gravity)} m/s²` : t.off;
    stiffnessChoice.set(stiffness);
    meshChoice.set(resolution);
    dyeChoice.set(dye);
    cornersCheck.box.checked = corners(cloth).every((i) => cloth.fixed[i]);
    sideCheck.box.checked = side(cloth).every((i) => cloth.fixed[i]);
    selfCheck.box.checked = flags.selfCollision;
    shown = 0;
    loopHandle?.wake();
  }

  /** One image of 1/60 s. */
  function simulate() {
    const f = state.flags;
    cloth.gravity = [0, -gravity, 0];
    cloth.gravityOn = f.gravity;
    cloth.tensionOn = f.tension;
    cloth.collisionOn = f.collision;
    cloth.selfCollisionOn = f.selfCollision;
    // The wind blows across the scene, slightly upwards, so that it lifts the edges.
    cloth.wind = { direction: [1, 0.35, 0.25], strength: f.wind ? wind : 0, frequency: 0.35 };
    cloth.colliders = arrange(activeObjects(state)).map(collider);
    last.set(cloth.positions);
    const before = performance.now();
    cloth.step(STEP);
    cost += (performance.now() - before - cost) * (cost ? 0.05 : 1);
    frameNumber++;
    let moved = 0;
    for (let i = 0; i < cloth.positions.length; i++) moved = Math.max(moved, Math.abs(cloth.positions[i] - last[i]));
    still = moved < 4e-4 && !cloth.isGrabbed && !f.wind ? still + 1 : 0;
    if (state.recording && records.length < MAX_RECORD) {
      records.push(cloth.positions.slice());
      if (records.length % 30 === 0 || records.length === MAX_RECORD) showRecords();
    }
  }

  function settle() {
    for (let i = 0; i < 200; i++) simulate();
  }

  function draw() {
    const f = state.flags;
    renderer.draw({
      camera, objects: arrange(activeObjects(state)), cloth: f.tissu, floorDisk: f.disk, bare: f.tissuWire,
      wires: { sphere: f.sphereWire, box: f.boxWire, cylinder: f.cylinderWire, cone: f.coneWire }, diskWire: f.diskWire,
      dye: DYES[dye], dark,
    });
  }

  function report(now: number) {
    if (now - shown < 500) return;
    shown = now;
    const parts = [t.points(cloth.count), t.links(linkCount(cloth.columns, cloth.rows)), t.cost(decimal(cost))];
    if (state.paused) parts.push(t.frame(frameNumber));
    readout.replaceChildren(...parts.map((p) => h('span', null, p)));
  }

  // Pointer: the cloth is pulled, the background turns the view, two fingers zoom.
  const pointers = new Map<number, { x: number; y: number }>();
  let grabbing: { id: number; depth: number } | null = null;
  let pinch = 0;
  const local = (event: PointerEvent): [number, number] => {
    const box = canvas.getBoundingClientRect();
    return [((event.clientX - box.left) / box.width) * 2 - 1, 1 - ((event.clientY - box.top) / box.height) * 2];
  };
  const touched = () => root.querySelector('.dp')!.classList.add('touched');
  const approach = (factor: number) => {
    zoom = Math.min(1.8, Math.max(0.5, zoom * factor));
    frame();
    loopHandle.wake();
  };
  const turn = (yaw: number, pitch: number) => {
    camera.yaw += yaw;
    camera.pitch = Math.min(1.45, Math.max(0.08, camera.pitch + pitch));
    if (!state.cameraPaused) command('pauseCamera');
    loopHandle.wake();
  };
  canvas.addEventListener('pointerdown', (event) => {
    if (event.button) return;
    canvas.setPointerCapture(event.pointerId);
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    touched();
    if (pointers.size > 1) {
      cloth.release();
      grabbing = null;
      pinch = 0;
      return;
    }
    if (!state.flags.grab || !state.flags.tissu) return;
    const { eye, forward } = basis(camera);
    const point = pickFront(cloth.positions, eye, ray(camera, ...local(event)), 0.09);
    if (point < 0) return;
    cloth.grabAt(point, 0.28);
    // A pinned point stays put: nothing to pull.
    if (cloth.fixed[point]) return;
    const depth = [0, 1, 2].reduce((sum, c) => sum + (cloth.positions[point * 3 + c] - eye[c]) * forward[c], 0);
    grabbing = { id: event.pointerId, depth };
    canvas.dataset.state = 'grabbing';
    still = 0;
    loopHandle.wake();
  });
  canvas.addEventListener('pointermove', (event) => {
    const before = pointers.get(event.pointerId);
    if (!before) {
      hover(event);
      return;
    }
    const [dx, dy] = [event.clientX - before.x, event.clientY - before.y];
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (pointers.size > 1) {
      const [a, b] = [...pointers.values()];
      const distance = Math.hypot(a.x - b.x, a.y - b.y);
      if (pinch) approach(pinch / distance);
      pinch = distance;
    } else if (grabbing?.id === event.pointerId) {
      const { eye, forward } = basis(camera);
      const d = ray(camera, ...local(event));
      const along = grabbing.depth / (d[0] * forward[0] + d[1] * forward[1] + d[2] * forward[2]);
      cloth.moveGrab([eye[0] + d[0] * along, Math.max(0.03, eye[1] + d[1] * along), eye[2] + d[2] * along]);
      still = 0;
      loopHandle.wake();
    } else if (dx || dy) turn(-dx * 0.006, dy * 0.005);
  });
  const release = (event: PointerEvent) => {
    pointers.delete(event.pointerId);
    pinch = 0;
    if (grabbing?.id === event.pointerId) {
      grabbing = null;
      cloth.release();
      canvas.dataset.state = '';
    }
  };
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointercancel', release);
  canvas.addEventListener('pointerleave', () => (vertex.hidden = true));

  /** Under the mouse: a hand on the cloth and, in the bare view, the (i, j) that fixVertex expects. */
  function hover(event: PointerEvent) {
    if (event.pointerType !== 'mouse' || !state.flags.tissu) return;
    const point = pickFront(cloth.positions, basis(camera).eye, ray(camera, ...local(event)), 0.06);
    canvas.dataset.state = point >= 0 && state.flags.grab ? 'over' : '';
    vertex.hidden = point < 0 || !state.flags.tissuWire;
    if (vertex.hidden) return;
    const box = canvas.getBoundingClientRect();
    vertex.textContent = `i = ${point % cloth.columns}, j = ${Math.floor(point / cloth.columns)}`;
    vertex.style.translate = `${event.clientX - box.left + 14}px ${event.clientY - box.top + 14}px`;
  }

  canvas.addEventListener('wheel', (event) => {
    event.preventDefault();
    approach(Math.exp(event.deltaY * 0.001));
  }, { passive: false });
  canvas.addEventListener('keydown', (event) => {
    const moves: Record<string, () => void> = {
      ArrowLeft: () => turn(-0.12, 0), ArrowRight: () => turn(0.12, 0), ArrowUp: () => turn(0, 0.1), ArrowDown: () => turn(0, -0.1),
      '+': () => approach(0.9), '=': () => approach(0.9), '-': () => approach(1.1),
    };
    if (!moves[event.key]) return;
    event.preventDefault();
    moves[event.key]();
  });
  root.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape') return;
    if (!terminal.hidden) toggle(terminal, false);
    else if (!settings.hidden) toggle(settings, false);
  });

  /** Picture size, and a distance that keeps the whole cloth in view on any shape of screen. */
  function frame() {
    const { clientWidth: width, clientHeight: height } = canvas;
    if (!width || !height) return;
    const scale = Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    camera.aspect = width / height;
    const tan = Math.tan(camera.fov / 2);
    camera.distance = Math.max(1.72 / tan, 1.8 / (tan * camera.aspect)) * zoom;
    camera.lift = width < 700 ? 0.04 : 0.08;
    camera.target = [0, camera.aspect < 1 ? 0.55 : 0.68, 0];
  }

  const loopHandle = loop(root, (seconds, now) => {
    if (!state.cameraPaused && !pointers.size) camera.yaw += seconds * 0.05;
    const asleep = state.paused || still > 60;
    if (!asleep) {
      debt = Math.min(debt + seconds, STEP * 2);
      for (; debt >= STEP * 0.8; debt -= STEP) simulate();
    }
    draw();
    report(now);
    return !(state.paused || still > 60) || !state.cameraPaused || pointers.size > 0;
  });

  new ResizeObserver(() => {
    frame();
    draw();
    loopHandle.wake();
  }).observe(canvas);
  onTheme((next) => {
    dark = next === 'dark';
    draw();
  });
  canvas.addEventListener('webglcontextlost', (event) => event.preventDefault());

  frame();
  changed();
  if (reducedMotion) settle();
  draw();
}
