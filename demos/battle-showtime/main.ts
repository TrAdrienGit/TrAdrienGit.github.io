import './style.css';
import { ACESFilmicToneMapping, BoxGeometry, Group, PCFShadowMap, PerspectiveCamera, Scene, WebGLRenderer } from 'three';
import { announce, h } from '../_kit/dom';
import { random } from '../_kit/random';
import { loop } from '../_kit/time';
import type { DemoContext } from '../_kit/types';
import { AMBIANCES, type Ambiance } from './ambiances';
import { braisoc, galerne, trainer, type Act } from './creatures';
import { effects } from './effects';
import { dispose, flat, part } from './mesh';
import {
  ATTACKS, INTRO, INTRO_LENGTH, OURS, THEIRS, attackPlan, clamp, frieze, indexAt, introStart, plan, poseAt, prune, rateAt, smooth, splice,
  type AttackId, type AttackPlan, type Pose, type Shot, type ShotKind,
} from './timeline';
import { world } from './world';

const NAMES = ['Braisoc', 'Galerne'];
const RIVAL = 'Orso';

const TEXT = {
  fr: {
    scene: 'Scène de combat en trois dimensions. Avec la caméra libre, les flèches font tourner la vue, plus et moins zooment.',
    ambiance: 'Ambiance', ambiances: { sakura: 'Festival Sakura', storm: 'Orage', inferno: 'Inferno', spectral: 'Spectral', blizzard: 'Blizzard' },
    intro: 'Lancer l’intro', attacks: 'Attaques', moves: { charge: 'Charge', flames: 'Jet de flammes', bolt: 'Foudre', finale: 'Final en 3 actes' },
    camera: 'Caméra', staged: 'Mise en scène', free: 'Libre', calm: 'Effets calmes',
    shots: {
      orbit: 'Orbite', dolly: 'Travelling', crane: 'Grue', shoulder: 'Épaule', closeup: 'Gros plan', sweep: 'Balayage', low: 'Contre-plongée',
      spiral: 'Spirale', windup: 'Attaquant', impact: 'Cible', eyes: 'Regards', wipe: 'Volet', panel: 'Défi', sendTheirs: 'Envoi adverse', sendOurs: 'Envoi allié',
    },
    frieze: 'Suite des plans', cut: 'coupe', blend: 'fondu', freeNote: 'Caméra libre',
    challenge: `${RIVAL} vous défie !`, uses: (who: string, move: string) => `${who} : ${move}`, faces: (who: string) => `Sort ${who}`,
    fallback: 'La scène en 3D demande WebGL, indisponible ici. Les captures de la fiche montrent le mod en jeu.',
  },
  en: {
    scene: 'Three-dimensional battle scene. With the free camera, arrow keys turn the view, plus and minus zoom.',
    ambiance: 'Ambiance', ambiances: { sakura: 'Sakura Festival', storm: 'Storm', inferno: 'Inferno', spectral: 'Spectral', blizzard: 'Blizzard' },
    intro: 'Play the intro', attacks: 'Moves', moves: { charge: 'Charge', flames: 'Flame jet', bolt: 'Lightning', finale: 'Three-act finale' },
    camera: 'Camera', staged: 'Staged', free: 'Free', calm: 'Calm effects',
    shots: {
      orbit: 'Orbit', dolly: 'Dolly', crane: 'Crane', shoulder: 'Shoulder', closeup: 'Close-up', sweep: 'Sweep', low: 'Low angle',
      spiral: 'Spiral', windup: 'Attacker', impact: 'Target', eyes: 'Eyes meet', wipe: 'Wipe', panel: 'Challenge', sendTheirs: 'Their throw', sendOurs: 'Our throw',
    },
    frieze: 'Shot sequence', cut: 'cut', blend: 'blend', freeNote: 'Free camera',
    challenge: `${RIVAL} challenges you!`, uses: (who: string, move: string) => `${who}: ${move}`, faces: (who: string) => `Out comes ${who}`,
    fallback: 'The 3D scene needs WebGL, which is not available here. The pictures on the project page show the mod in game.',
  },
};

export default function mount({ root, lang, reducedMotion }: DemoContext) {
  const t = TEXT[lang];
  let renderer: WebGLRenderer;
  try {
    renderer = new WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  } catch {
    root.append(h('div', { class: 'bs' }, h('p', { class: 'fallback' }, t.fallback)));
    return;
  }
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));

  const scene = new Scene();
  const camera = new PerspectiveCamera(45, 1, 0.3, 140);
  const stageWorld = world(scene);
  const creatures = [braisoc(), galerne()];
  const trainers = [trainer('#c43d5c', '#f1e3c8'), trainer('#2f6d5a', '#2a1c22')];
  [OURS, THEIRS].forEach((spot, i) => {
    creatures[i].group.position.set(spot[0], 0, spot[2]);
    creatures[i].group.rotation.y = i ? Math.PI : 0;
    trainers[i].position.set(spot[0] * 2.15, 0, -2.3);
    trainers[i].rotation.y = i ? Math.PI : 0;
    scene.add(creatures[i].group, trainers[i]);
  });
  // The "!" over the opponent when the trainers' eyes meet.
  const mark = new Group();
  part(mark, new BoxGeometry(0.16, 0.5, 0.16), flat('#ffd23e'), [0, 0.3, 0]);
  part(mark, new BoxGeometry(0.16, 0.16, 0.16), flat('#ffd23e'), [0, -0.16, 0]);
  mark.position.set(THEIRS[0] * 2.15, 2.6, -2.3);
  scene.add(mark);
  const moves = effects(scene);

  // ---- State ----
  const seeded = random(1201);
  let ambiance: Ambiance = AMBIANCES[0];
  let shots: Shot[] = [];
  let sim = 0;
  let introAt: number | null = null;
  let attack: { id: AttackId; side: 1 | -1; start: number; plan: AttackPlan } | null = null;
  let nextSide: 1 | -1 = 1;
  let calm = false;
  let free = false;
  const orbit = { yaw: 0.5, pitch: 0.3, distance: 11 };
  let still: Pose = { eye: [-4.2, 3.4, 9.6], look: [0, 1, 0] };
  let lightning = { next: 4, at: -9 };
  let release: ReturnType<typeof setTimeout> | undefined;

  // ---- Interface ----
  const canvas = renderer.domElement;
  canvas.tabIndex = 0;
  canvas.setAttribute('aria-label', t.scene);
  canvas.setAttribute('role', 'img');
  const wipe = h('div', { class: 'wipe', 'aria-hidden': 'true' });
  const panel = h('div', { class: 'panel', hidden: true }, h('strong', null, t.challenge));
  const flash = h('div', { class: 'flash', 'aria-hidden': 'true' });
  const plate = h('p', { class: 'plate', hidden: true });
  const screen = h('div', { class: 'screen' }, canvas, wipe, panel, h('div', { class: 'bar-top' }), h('div', { class: 'bar-bottom' }), plate, flash);

  const segments = Array.from({ length: 12 }, () => h('span', { class: 'segment', hidden: true }, h('b')));
  const shotName = h('strong');
  const shotHow = h('span');
  const strip = h('div', { class: 'frieze' },
    h('p', null, h('span', { class: 'label' }, t.frieze), shotName, shotHow),
    h('div', { class: 'track', 'aria-hidden': 'true' }, segments, h('i', { class: 'head' })),
  );

  const pressed = (group: HTMLElement, index: number) => [...group.querySelectorAll('button')].forEach((b, i) => b.setAttribute('aria-pressed', String(i === index)));
  const ambiances = h('div', { class: 'choice ambiances', role: 'group', 'aria-label': t.ambiance },
    AMBIANCES.map((a, i) => h('button', { type: 'button', 'aria-pressed': String(i === 0), onclick: () => choose(i) },
      h('i', { style: `background:linear-gradient(${a.top} 0 50%,${a.horizon} 50%)` }), t.ambiances[a.id])));
  const introButton = h('button', { type: 'button', class: 'intro', onclick: playIntro }, t.intro);
  const attacks = h('div', { class: 'choice attacks', role: 'group', 'aria-label': t.attacks },
    ATTACKS.map((id) => h('button', { type: 'button', 'data-attack': id, onclick: () => strike(id) }, t.moves[id])));
  const cameras = h('div', { class: 'choice cameras', role: 'group', 'aria-label': t.camera },
    [false, true].map((isFree) => h('button', { type: 'button', 'aria-pressed': String(!isFree), onclick: () => setFree(isFree) }, isFree ? t.free : t.staged)));
  const calmBox = h('input', { type: 'checkbox', onchange: () => { calm = calmBox.checked; loopHandle.wake(); } });
  const controls = h('div', { class: 'controls' }, ambiances,
    h('div', { class: 'row' }, introButton, attacks, cameras, h('label', { class: 'calm' }, calmBox, t.calm)));
  root.append(h('div', { class: 'bs' }, screen, h('div', { class: 'dock' }, strip, controls)));

  // ---- Actions ----
  function choose(index: number) {
    ambiance = AMBIANCES[index];
    pressed(ambiances, index);
    stageWorld.set(ambiance, reducedMotion);
    announce(`${t.ambiance} ${t.ambiances[ambiance.id]}`);
    loopHandle.wake();
  }

  function setFree(next: boolean) {
    if (next && !free) {
      const { eye, look } = reducedMotion ? still : poseAt(shots, sim);
      const [x, y, z] = [eye[0] - look[0], eye[1] - look[1], eye[2] - look[2]];
      orbit.distance = clamp(Math.hypot(x, y, z), 6, 18);
      orbit.yaw = Math.atan2(x, z);
      orbit.pitch = clamp(Math.asin(y / Math.hypot(x, y, z)), 0.04, 1.3);
    }
    free = next;
    pressed(cameras, free ? 1 : 0);
    screen.classList.toggle('free', free);
    strip.classList.toggle('off', free);
    loopHandle.wake();
  }

  /** In reduced motion, jump straight to the telling moment, hold it, then come back. */
  function hold(seconds: number) {
    clearTimeout(release);
    release = setTimeout(() => {
      introAt = null;
      attack = null;
      shots = [];
      loopHandle.wake();
    }, seconds * 1000);
  }

  function playIntro() {
    attack = null;
    setFree(false);
    shots = splice(shots, sim, INTRO);
    introAt = sim;
    if (reducedMotion) {
      sim += introStart('sendOurs') + 1;
      hold(2.5);
    }
    announce(t.challenge);
    loopHandle.wake();
  }

  function strike(id: AttackId) {
    const side = nextSide;
    nextSide = side === 1 ? -1 : 1;
    introAt = null;
    const planned = attackPlan(id, side, seeded.next() < 0.5 ? 1 : -1);
    shots = splice(shots, sim, planned.cues);
    attack = { id, side, start: sim, plan: planned };
    if (reducedMotion) {
      sim += planned.hit + 0.16;
      hold(2.5);
    }
    announce(t.uses(NAMES[side === 1 ? 0 : 1], t.moves[id]));
    loopHandle.wake();
  }

  // ---- Free camera ----
  let drag: { x: number; y: number; id: number } | null = null;
  const turn = (yaw: number, pitch: number, zoom = 1) => {
    if (!free) setFree(true);
    orbit.yaw += yaw;
    orbit.pitch = clamp(orbit.pitch + pitch, 0.04, 1.3);
    orbit.distance = clamp(orbit.distance * zoom, 6, 18);
    loopHandle.wake();
  };
  canvas.addEventListener('pointerdown', (e) => {
    drag = { x: e.clientX, y: e.clientY, id: e.pointerId };
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!drag || drag.id !== e.pointerId) return;
    const [dx, dy] = [e.clientX - drag.x, e.clientY - drag.y];
    if (!free && Math.hypot(dx, dy) < 6) return;
    turn(-dx * 0.006, dy * 0.005);
    drag = { x: e.clientX, y: e.clientY, id: e.pointerId };
  });
  for (const type of ['pointerup', 'pointercancel'] as const) canvas.addEventListener(type, () => (drag = null));
  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    turn(0, 0, e.deltaY > 0 ? 1.08 : 0.92);
  }, { passive: false });
  canvas.addEventListener('keydown', (e) => {
    const step: Record<string, [number, number, number]> = {
      ArrowLeft: [-0.12, 0, 1], ArrowRight: [0.12, 0, 1], ArrowUp: [0, 0.08, 1], ArrowDown: [0, -0.08, 1], '+': [0, 0, 0.9], '-': [0, 0, 1.1],
    };
    if (!step[e.key]) return;
    e.preventDefault();
    turn(...step[e.key]);
  });

  // ---- Frame ----
  function acts(): [Act, Act] {
    const time = reducedMotion ? 0 : sim;
    const list: [Act, Act] = [
      { time, charge: 0, lunge: 0, recoil: 0, appear: 1 },
      { time, charge: 0, lunge: 0, recoil: 0, appear: 1 },
    ];
    if (introAt !== null) {
      const since = sim - introAt;
      const out = (kind: ShotKind, delay: number) => {
        const k = clamp((since - introStart(kind) - delay) / 0.45, 0, 1);
        return k + Math.sin(k * Math.PI) * 0.25;
      };
      list[0].appear = out('sendOurs', 0.5);
      list[1].appear = out('sendTheirs', 0.35);
      list[1].charge = clamp(Math.sin(clamp((since - introStart('sendTheirs') - 0.9) / 0.8, 0, 1) * Math.PI), 0, 1);
    }
    let advance = 0;
    if (attack) {
      const a = list[attack.side === 1 ? 0 : 1];
      const b = list[attack.side === 1 ? 1 : 0];
      const s = sim - attack.start;
      const { hit } = attack.plan;
      const after = s - hit;
      if (attack.id === 'charge') {
        a.charge = smooth(s / 0.5) * (1 - smooth((s - hit + 0.4) / 0.15));
        advance = smooth((s - hit + 0.4) / 0.4) * (1 - smooth((after - 0.35) / 0.7));
        a.lunge = advance;
      } else {
        a.charge = smooth(s / (hit * 0.6)) * (1 - smooth((s - hit + 0.45) / 0.2));
        a.lunge = smooth((s - hit + 0.45) / 0.2) * (1 - smooth((after - 0.2) / 0.5)) * 0.55;
      }
      if (after >= 0) b.recoil = smooth(after / 0.12) * (1 - smooth((after - 0.25) / 0.8)) * (attack.id === 'finale' ? 1.6 : 1);
    }
    creatures.forEach((creature, i) => {
      const side = i ? -1 : 1;
      creature.group.position.x = (i ? THEIRS : OURS)[0] + (attack && attack.side === side && attack.id === 'charge' ? side * advance * 2.2 : 0);
    });
    return list;
  }

  let shown = '';
  function overlays(since: number | null, shot: Shot) {
    const bars = !free && (since !== null || attack !== null);
    screen.classList.toggle('cinema', bars);
    const inShot = sim - shot.start;
    const inPanel = since !== null && shot.kind === 'panel';
    panel.hidden = !inPanel;
    if (inPanel) panel.style.setProperty('--in', String(smooth(inShot / 0.35)));
    // The diamond wipe: closes on the trainers, then stays closed behind the challenger panel.
    const closed = since !== null && shot.kind === 'wipe' ? smooth(inShot / shot.length) : 0;
    wipe.style.setProperty('--k', `${closed * 24}px`);
    wipe.hidden = !closed;
    mark.visible = since !== null && shot.kind === 'eyes' && inShot > 0.25;
    let text = '';
    if (since !== null && (shot.kind === 'sendTheirs' || shot.kind === 'sendOurs') && inShot > 0.4) text = t.faces(NAMES[shot.kind === 'sendOurs' ? 0 : 1]);
    else if (attack && sim - attack.start < attack.plan.length) text = t.uses(NAMES[attack.side === 1 ? 0 : 1], t.moves[attack.id]);
    if (text !== shown) {
      shown = text;
      plate.textContent = text;
      plate.hidden = !text;
    }
    // White flash at the end of the challenger panel and on a critical hit.
    let light = 0;
    if (!calm && !reducedMotion) {
      if (since !== null && shot.kind === 'sendTheirs' && inShot < 0.3) light = 1 - inShot / 0.3;
      if (attack && (attack.id === 'bolt' || attack.id === 'finale')) {
        const after = sim - attack.start - attack.plan.hit;
        if (after >= 0 && after < 0.16) light = 0.35 * (1 - after / 0.16);
      }
    }
    flash.style.opacity = String(light);
    flash.style.background = attack ? ambiance.moment : '#fff';
  }

  function timeline() {
    const index = indexAt(shots, sim);
    const shot = shots[index];
    shotName.textContent = free ? t.freeNote : t.shots[shot.kind];
    shotHow.textContent = free ? '' : shot.cut ? t.cut : t.blend;
    const parts = frieze(shots, sim);
    segments.forEach((segment, i) => {
      const item = parts[i];
      segment.hidden = !item;
      if (!item) return;
      segment.style.left = `${item.left * 100}%`;
      segment.style.width = `${item.width * 100}%`;
      segment.className = `segment ${item.shot.cut ? 'cut' : 'blend'}${item.current ? ' now' : ''}`;
      const label = segment.firstChild!;
      const name = t.shots[item.shot.kind];
      if (label.textContent !== name) label.textContent = name;
    });
  }

  function draw(seconds: number) {
    if (attack && !reducedMotion && sim - attack.start > attack.plan.length) attack = null;
    if (introAt !== null && sim - introAt > INTRO_LENGTH) introAt = null;
    shots = prune(plan(shots, sim + 14, seeded.next, sim), sim);
    const since = introAt === null ? null : sim - introAt;
    const index = indexAt(shots, sim);
    const shot = shots[index];

    const [ours, theirs] = acts();
    creatures[0].pose(ours);
    creatures[1].pose(theirs);
    moves.update(attack ? { id: attack.id, side: attack.side, t: sim - attack.start, hit: attack.plan.hit, moment: ambiance.moment } : null);

    let strikeLight = 0;
    if (ambiance.id === 'storm' && !calm && !reducedMotion) {
      if (sim > lightning.next) lightning = { at: sim, next: sim + 3 + seeded.next() * 6 };
      const age = sim - lightning.at;
      strikeLight = age < 0.3 ? (Math.floor(age * 22) % 3 === 1 ? 0.15 : 1 - age / 0.3) : 0;
    }
    stageWorld.update(reducedMotion ? 6 : sim, reducedMotion ? 100 : seconds, strikeLight);

    let pose = reducedMotion && !attack && introAt === null ? still : poseAt(shots, sim);
    if (free) {
      const flatDistance = Math.cos(orbit.pitch) * orbit.distance;
      pose = { look: [0, 1.1, 0], eye: [Math.sin(orbit.yaw) * flatDistance, 1.1 + Math.sin(orbit.pitch) * orbit.distance, Math.cos(orbit.yaw) * flatDistance] };
    }
    camera.position.set(...pose.eye);
    if (attack && !calm && !reducedMotion && !free) {
      const after = sim - attack.start - attack.plan.hit;
      if (after > 0 && after < 0.6) {
        const amount = (attack.id === 'finale' ? 0.3 : 0.14) * (1 - after / 0.6);
        camera.position.x += Math.sin(after * 91) * amount;
        camera.position.y += Math.sin(after * 67) * amount;
      }
    }
    camera.lookAt(...pose.look);
    overlays(since, shot);
    timeline();
    renderer.render(scene, camera);
  }

  const loopHandle = loop(screen, (elapsed) => {
    // The first frame after a pause can be dated just before the moment the loop was woken.
    const seconds = Math.max(0, elapsed);
    if (reducedMotion) {
      draw(seconds);
      return false;
    }
    sim += seconds * (attack ? rateAt(attack.plan, sim - attack.start) : 1);
    draw(seconds);
  });

  const resize = new ResizeObserver(() => {
    const { width, height } = screen.getBoundingClientRect();
    if (!width || !height) return;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    // A narrow screen keeps the same width of field by opening the angle.
    camera.fov = camera.aspect >= 1.5 ? 45 : Math.min(76, (Math.atan((Math.tan(Math.PI / 8) * 1.5) / camera.aspect) * 360) / Math.PI);
    camera.updateProjectionMatrix();
    // And brings the trainers in, so that both are seen when their eyes meet.
    const reach = camera.aspect < 1.2 ? 1.7 : 2.15;
    trainers.forEach((model, i) => (model.position.x = (i ? THEIRS : OURS)[0] * reach));
    mark.position.x = THEIRS[0] * reach;
    draw(0);
    loopHandle.wake();
  });

  stageWorld.set(ambiance, true);
  if (reducedMotion) shots = plan([], 14, seeded.next);
  else {
    shots = splice([], 0, INTRO);
    introAt = 0;
  }
  resize.observe(screen);

  addEventListener('pagehide', (event) => {
    if (event.persisted) return;
    clearTimeout(release);
    loopHandle.stop();
    resize.disconnect();
    dispose(scene);
    renderer.dispose();
  });
}
