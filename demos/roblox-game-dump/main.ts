import './style.css';
import type { DemoContext } from '../_kit/types';
import { announce, h } from '../_kit/dom';
import { random } from '../_kit/random';
import { loop } from '../_kit/time';
import { blocks, COLOURS, css, tile } from './draw';
import { BIOMES, BORDER, CHUNK, key, RADIUS, spreadPass, spreadStart, World, type SpreadState } from './world';

const TEXT = {
  fr: {
    map: 'Carte vue de dessus. Clic ou flèches pour déplacer le joueur.', chunk: 'Blocs du chunk où se trouve le joueur',
    live: 'Terrain en service', aside: 'Propagation mise de côté', mode: 'Fichier montré',
    seed: 'Graine', other: 'Autre monde', home: 'Retour au départ', edge: 'Aller à la bordure',
    here: 'Sous le joueur', chunkName: 'Chunk', biome: 'Biome', height: 'Cubes empilés', gen: 'Générateur de biome', yes: 'oui', no: 'non',
    loaded: 'Chunks en mémoire', cubes: 'Cubes dans ce chunk', beat: (n: number) => `Heartbeat ${n} sur 121`, idle: 'Rayon complet autour du joueur.',
    waiting: 'Les chunks manquants arrivent au prochain passage.', building: (n: number) => `${n} chunks à générer.`,
    outside: 'Au-delà de 100 chunks du centre, rien n’est généré.',
    legend: 'Biomes et leur id', square: 'Carré blanc : chunk générateur de biome',
    chance: 'chanceSpread (absent du dépôt)', one: 'Une passe', run: 'Lancer la boucle', stop: 'Arrêter', reset: 'Recommencer',
    passes: 'Passes', blank: 'Colonnes vierges', asText: 'id devenu un texte',
    intro: 'spreadBiome n’est appelée nulle part. Les chunks générateurs reçoivent un biome, puis il s’étend colonne par colonne.',
    stuck: (n: string) => `Plus aucune règle n’atteint les ${n} colonnes vierges : la boucle while du code ne s’arrêterait jamais.`,
    done: 'Toutes les colonnes ont un biome.', running: 'La boucle tourne.', blankName: 'vierge',
    said: (x: number, z: number, b: string) => `Joueur au chunk ${x}, ${z}, biome ${b}`,
  },
  en: {
    map: 'Map seen from above. Click or use arrows to move the player.', chunk: 'Blocks of the chunk the player stands in',
    live: 'Terrain in service', aside: 'Spread set aside', mode: 'File shown',
    seed: 'Seed', other: 'Another world', home: 'Back to start', edge: 'Go to the border',
    here: 'Under the player', chunkName: 'Chunk', biome: 'Biome', height: 'Stacked cubes', gen: 'Biome generator', yes: 'yes', no: 'no',
    loaded: 'Chunks in memory', cubes: 'Cubes in this chunk', beat: (n: number) => `Heartbeat ${n} of 121`, idle: 'Radius complete around the player.',
    waiting: 'Missing chunks arrive on the next run.', building: (n: number) => `${n} chunks to generate.`,
    outside: 'Beyond 100 chunks from the centre, nothing is generated.',
    legend: 'Biomes and their id', square: 'White square: biome generator chunk',
    chance: 'chanceSpread (not in the repository)', one: 'One pass', run: 'Run the loop', stop: 'Stop', reset: 'Start over',
    passes: 'Passes', blank: 'Blank columns', asText: 'id turned into text',
    intro: 'Nothing calls spreadBiome. Generator chunks get a biome, which then spreads column by column.',
    stuck: (n: string) => `No rule reaches the ${n} blank columns any more: the while loop of the code would never stop.`,
    done: 'Every column has a biome.', running: 'The loop is running.', blankName: 'blank',
    said: (x: number, z: number, b: string) => `Player at chunk ${x}, ${z}, biome ${b}`,
  },
};

/** getParameter(0) in the script. */
const SEED = 0;

export default function mount({ root, lang, reducedMotion }: DemoContext) {
  const t = TEXT[lang];
  const num = (v: number) => v.toLocaleString(lang === 'fr' ? 'fr-FR' : 'en-GB');

  let seed = SEED;
  let world = new World(seed);
  /** Player position, in blocks. */
  let player = { x: 10, z: 10 };
  const camera = { x: 10, z: 10 };
  let mode: 'live' | 'spread' = 'live';
  let spread: SpreadState | null = null;
  let rng = random(1);
  let running = false;
  let wait = 0;
  let count = 0;
  let queue: [number, number][] = [];
  const tiles = new Map<string, HTMLCanvasElement>();

  const chunkOf = () => [Math.floor(player.x / CHUNK), Math.floor(player.z / CHUNK)] as const;

  const map = h('canvas', { tabindex: 0, role: 'application', 'aria-label': t.map });
  const iso = h('canvas', { role: 'img', 'aria-label': t.chunk });
  const status = h('p', { class: 'rb-status' });
  const beat = h('progress', { max: 121, value: 0 });
  const beatLabel = h('span');
  const beatRow = h('p', { class: 'rb-beat' }, beatLabel, beat);

  // Header.
  const liveButton = h('button', { type: 'button', onclick: () => show('live') }, t.live);
  const spreadButton = h('button', { type: 'button', onclick: () => show('spread') }, t.aside);
  const seedField = h('input', { type: 'number', min: 0, max: 999999, step: 1, value: seed, 'aria-label': t.seed,
    onchange: () => restart(Math.max(0, Math.min(999999, Math.floor(Number(seedField.value) || 0)))) });
  const header = h('header', null,
    h('div', { class: 'rb-modes', role: 'group', 'aria-label': t.mode }, liveButton, spreadButton),
    h('label', { class: 'rb-seed' }, h('span', null, t.seed), seedField),
    h('button', { type: 'button', onclick: () => restart(seed + 1) }, t.other),
    h('button', { type: 'button', onclick: () => move(10, 10) }, t.home),
    h('button', { type: 'button', onclick: () => move(BORDER * CHUNK - 30, player.z) }, t.edge),
  );

  // Tray.
  const facts = h('dl', { class: 'rb-facts' });
  const chance = h('input', { type: 'range', min: 0, max: 100, step: 5, value: 60, 'aria-label': t.chance, oninput: () => { chanceOut.textContent = chance.value; } });
  const chanceOut = h('output', null, '60');
  const runButton = h('button', { type: 'button', onclick: () => { running = !running; paint(); handle.wake(); } }, t.run);
  const oneButton = h('button', { type: 'button', onclick: () => { running = false; pass(); } }, t.one);
  const counters = h('dl', { class: 'rb-facts' });
  const spreadPanel = h('div', { class: 'rb-spread' },
    h('p', null, t.intro, h('span', { class: 'rb-key' }, h('i', { 'aria-hidden': 'true' }), t.blankName)),
    h('label', { class: 'rb-range' }, h('span', null, t.chance), chanceOut, chance),
    h('div', { class: 'rb-actions' }, oneButton, runButton, h('button', { type: 'button', onclick: () => begin() }, t.reset)),
    counters);
  const livePanel = h('div', { class: 'rb-live' }, h('h2', null, t.here), facts, beatRow);
  const legend = h('div', { class: 'rb-legend' },
    h('h2', null, t.legend),
    h('ul', null, BIOMES.map((name, id) => h('li', null, h('i', { style: `background:${css(COLOURS[id])}`, 'aria-hidden': 'true' }), `${id} ${name}`))),
    h('p', null, t.square));

  root.append(h('div', { class: 'rb', tabindex: 0, role: 'group', 'aria-label': 'managerGeneration, spreadBiome' },
    header,
    h('div', { class: 'rb-map' }, map, status),
    h('div', { class: 'rb-tray' }, h('div', { class: 'rb-iso' }, iso), livePanel, spreadPanel, legend)));

  /** Screen pixels per block: fifteen chunks of height, at least nine across. */
  const scale = () => Math.min(map.clientHeight / (15 * CHUNK), map.clientWidth / (9 * CHUNK));

  function fit(canvas: HTMLCanvasElement) {
    const ratio = Math.min(devicePixelRatio || 1, 2);
    const w = canvas.clientWidth;
    const height = canvas.clientHeight;
    if (canvas.width !== Math.round(w * ratio) || canvas.height !== Math.round(height * ratio)) {
      canvas.width = Math.round(w * ratio);
      canvas.height = Math.round(height * ratio);
    }
    const context = canvas.getContext('2d')!;
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    return { context, w, height };
  }

  function image(k: string) {
    let picture = tiles.get(k);
    if (!picture) {
      const chunk = world.chunks.get(k)!;
      const cells = mode === 'spread' ? spread?.chunks.get(k) : undefined;
      picture = tile(cells?.id ?? chunk.biome, chunk.top, mode === 'spread');
      tiles.set(k, picture);
    }
    return picture;
  }

  function drawMap() {
    const { context, w, height } = fit(map);
    if (!w) return;
    const s = scale();
    const sx = (x: number) => w / 2 + (x - camera.x) * s;
    const sz = (z: number) => height / 2 + (z - camera.z) * s;
    context.clearRect(0, 0, w, height);
    context.imageSmoothingEnabled = false;
    const size = CHUNK * s;
    const from = [Math.floor((camera.x - w / 2 / s) / CHUNK), Math.floor((camera.z - height / 2 / s) / CHUNK)];
    for (let cx = from[0]; cx * CHUNK < camera.x + w / 2 / s; cx++)
      for (let cz = from[1]; cz * CHUNK < camera.z + height / 2 / s; cz++) {
        const k = key(cx, cz);
        const chunk = world.chunks.get(k);
        const x = sx(cx * CHUNK);
        const z = sz(cz * CHUNK);
        if (chunk) {
          context.drawImage(image(k), x, z, size + 0.5, size + 0.5);
          if (chunk.generator) {
            context.fillStyle = '#fff';
            context.fillRect(x + size / 2 - 3, z + size / 2 - 3, 6, 6);
            context.strokeStyle = '#1a0a08';
            context.lineWidth = 1;
            context.strokeRect(x + size / 2 - 3, z + size / 2 - 3, 6, 6);
          }
        }
        context.strokeStyle = 'rgba(128,110,105,.35)';
        context.lineWidth = 1;
        context.strokeRect(x, z, size, size);
      }
    // Border of the world.
    context.strokeStyle = '#ff4a3c';
    context.lineWidth = 4;
    context.strokeRect(sx(-BORDER * CHUNK), sz(-BORDER * CHUNK), BORDER * 2 * size, BORDER * 2 * size);
    // generationDistance around the player's chunk.
    const [px, pz] = chunkOf();
    context.beginPath();
    context.arc(sx((px + 0.5) * CHUNK), sz((pz + 0.5) * CHUNK), RADIUS * size, 0, Math.PI * 2);
    context.strokeStyle = '#1a0a08';
    context.lineWidth = 3.5;
    context.stroke();
    context.strokeStyle = '#fff';
    context.lineWidth = 1.5;
    context.stroke();
    context.beginPath();
    context.arc(sx(player.x + 0.5), sz(player.z + 0.5), 8, 0, Math.PI * 2);
    context.fillStyle = '#e0241a';
    context.fill();
    context.lineWidth = 3;
    context.strokeStyle = '#fff';
    context.stroke();
  }

  const inside = () => [((player.x % CHUNK) + CHUNK) % CHUNK, ((player.z % CHUNK) + CHUNK) % CHUNK] as const;
  let drawnIso = '';

  function drawIso(force = false) {
    const [px, pz] = chunkOf();
    const k = key(px, pz);
    const chunk = world.chunks.get(k);
    const mark = inside();
    const stamp = `${k} ${mark} ${!!chunk} ${mode} ${spread?.passes} ${iso.clientWidth} ${iso.clientHeight}`;
    if (!force && stamp === drawnIso) return;
    drawnIso = stamp;
    const { context, w, height } = fit(iso);
    context.clearRect(0, 0, w, height);
    if (chunk && w) blocks(context, w, height, (mode === 'spread' && spread?.chunks.get(k)?.id) || chunk.biome, chunk.top, [mark[0], mark[1]], mode === 'spread');
  }

  const fact = (term: string, value: string) => h('div', null, h('dt', null, term), h('dd', null, value));

  function paint() {
    const [px, pz] = chunkOf();
    const chunk = world.chunks.get(key(px, pz));
    const [i, j] = inside();
    const at = i * CHUNK + j;
    liveButton.setAttribute('aria-pressed', String(mode === 'live'));
    spreadButton.setAttribute('aria-pressed', String(mode === 'spread'));
    livePanel.hidden = mode !== 'live';
    spreadPanel.hidden = mode !== 'spread';
    facts.replaceChildren(
      fact(t.chunkName, `${px}/${pz}`),
      fact(t.biome, chunk ? `${chunk.biome[at]} ${BIOMES[chunk.biome[at]]}` : '…'),
      fact(t.height, chunk ? num(chunk.top[at] + 1) : '…'),
      fact(t.gen, chunk ? (chunk.generator ? t.yes : t.no) : '…'),
      fact(t.cubes, chunk ? num(chunk.cubes) : '…'),
      fact(t.loaded, num(world.chunks.size)),
    );
    beat.value = count;
    beatLabel.textContent = t.beat(Math.min(121, Math.floor(count)));
    runButton.textContent = running ? t.stop : t.run;
    if (spread) {
      counters.replaceChildren(fact(t.passes, num(spread.passes)), fact(t.blank, num(spread.blank)), fact(t.asText, num(spread.text)));
      const over = spread.stuck || !spread.blank;
      runButton.disabled = oneButton.disabled = over;
    }
    const outside = Math.abs(px + 0.5) + RADIUS > BORDER || Math.abs(pz + 0.5) + RADIUS > BORDER;
    let text: string;
    if (mode === 'spread') text = !spread ? '' : spread.stuck ? t.stuck(num(spread.blank)) : !spread.blank ? t.done : running ? t.running : '';
    else if (queue.length) text = t.building(queue.length);
    else if (world.missing(px, pz).length) text = t.waiting;
    else text = outside ? t.outside : t.idle;
    if (status.textContent !== text) status.textContent = text;
    status.hidden = !text;
    status.classList.toggle('bad', mode === 'spread' && !!spread?.stuck);
  }

  const render = () => {
    paint();
    drawMap();
    drawIso();
  };

  function generate(limit: number) {
    for (let n = 0; n < limit && queue.length; n++) world.generate(...queue.shift()!);
  }

  function move(x: number, z: number) {
    const limit = BORDER * CHUNK;
    player = { x: Math.max(-limit, Math.min(limit - 1, Math.round(x))), z: Math.max(-limit, Math.min(limit - 1, Math.round(z))) };
    if (mode === 'spread') show('live');
    const [px, pz] = chunkOf();
    if (reducedMotion) {
      Object.assign(camera, player);
      queue = world.missing(px, pz);
      generate(queue.length);
      const chunk = world.chunks.get(key(px, pz));
      if (chunk) announce(t.said(px, pz, BIOMES[chunk.biome[inside()[0] * CHUNK + inside()[1]]]));
    }
    render();
    handle.wake();
  }

  function restart(next: number) {
    seed = next;
    seedField.value = String(seed);
    world = new World(seed);
    tiles.clear();
    running = false;
    drawnIso = '';
    queue = world.missing(...chunkOf());
    if (reducedMotion) generate(queue.length);
    if (mode === 'spread') begin();
    render();
    handle.wake();
  }

  function begin() {
    // The spread works on the chunks in memory.
    generate(queue.length);
    spread = spreadStart(world, seed);
    rng = random(seed + 2);
    running = false;
    tiles.clear();
    drawnIso = '';
    render();
  }

  function pass() {
    if (!spread || spread.stuck || !spread.blank) return;
    spreadPass(spread, Number(chance.value), rng);
    tiles.clear();
    if (spread.stuck || !spread.blank) {
      running = false;
      announce(spread.stuck ? t.stuck(num(spread.blank)) : t.done);
    }
    render();
  }

  function show(next: 'live' | 'spread') {
    if (mode === next) return;
    mode = next;
    running = false;
    tiles.clear();
    drawnIso = '';
    if (mode === 'spread') begin();
    render();
  }

  const handle = loop(root, (seconds) => {
    let busy = false;
    const dx = player.x - camera.x;
    const dz = player.z - camera.z;
    if (Math.abs(dx) + Math.abs(dz) > 0.2) {
      const k = 1 - Math.exp(-seconds * 6);
      camera.x += dx * k;
      camera.z += dz * k;
      busy = true;
    }
    if (mode === 'live') {
      if (queue.length) {
        generate(4);
        busy = true;
      } else if (world.missing(...chunkOf()).length) {
        // everyXTimes: managerMapGeneration once the counter passes LOOP_COUNT.
        count += seconds * 60;
        if (count > 120) {
          count = 0;
          queue = world.missing(...chunkOf());
        }
        busy = true;
      }
    } else if (running) {
      wait += seconds;
      if (wait > 0.12) {
        wait = 0;
        pass();
      }
      busy = true;
    }
    paint();
    drawMap();
    drawIso();
    return busy;
  });

  let dragging = false;
  const pointed = (event: PointerEvent) => {
    const box = map.getBoundingClientRect();
    const s = scale();
    move(camera.x + (event.clientX - box.left - box.width / 2) / s - 0.5, camera.z + (event.clientY - box.top - box.height / 2) / s - 0.5);
  };
  map.addEventListener('pointerdown', (event) => {
    if (event.button) return;
    dragging = event.pointerType === 'mouse';
    map.setPointerCapture(event.pointerId);
    pointed(event);
  });
  map.addEventListener('pointermove', (event) => dragging && pointed(event));
  map.addEventListener('pointerup', () => (dragging = false));
  map.addEventListener('pointercancel', () => (dragging = false));
  map.addEventListener('keydown', (event) => {
    const step = event.shiftKey ? 1 : CHUNK;
    const moves: Record<string, [number, number]> = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
    const by = moves[event.key];
    if (!by) return;
    event.preventDefault();
    move(player.x + by[0], player.z + by[1]);
  });

  new ResizeObserver(() => {
    drawnIso = '';
    drawMap();
    drawIso();
  }).observe(map);

  // First spawn: managerMapGeneration(Vector3.zero).
  queue = world.missing(0, 0);
  if (reducedMotion) generate(queue.length);
  render();
}
