import './style.css';
import type { DemoContext } from '../_kit/types';
import { announce, h, s } from '../_kit/dom';
import { wait } from '../_kit/time';
import { board } from './board';
import { COMPOSITION, GUIDES, STAGES, UNITS, type Stage } from './data';
import { fan, initial, insert, move, reachesGame, run, SCREEN, VERTICES, ZONES, type Files, type Overlay, type ZoneGroup } from './program';

const TEXT = {
  fr: {
    situations: 'Situation', views: { play: 'En partie', capture: 'Capture d’écran', launch: 'Au lancement' },
    stages: { early: 'Début', mid: 'Milieu', late: 'Fin' }, stage: 'Moment de la partie', screen: 'Écran de jeu inventé, 1920 × 1080',
    window: 'Fenêtre Debug de la surimpression', drag: 'Déplacer la fenêtre (flèches du clavier)', collapse: 'Replier la fenêtre', expand: 'Déplier la fenêtre', opacity: 'Forme dessinée',
    insert: 'Touche Inser', on: 'La surimpression prend la souris : un clic n’atteint pas le jeu.', off: 'La souris traverse la surimpression : le jeu reçoit les clics.', closed: 'Le programme est fermé.', restart: 'Relancer le programme',
    blocked: (name: string) => `Clic arrêté par la surimpression : ${name} n’est pas acheté. Appuyez sur Inser.`, bought: (name: string, gold: number) => `${name} acheté. Il reste ${gold} or.`, poor: 'Pas assez d’or.',
    stopped: 'Clic arrêté par la surimpression. Appuyez sur Inser.', gained: (gold: number) => `4 points d’expérience achetés. Il reste ${gold} or.`, refreshed: (gold: number) => `Nouvelle boutique. Il reste ${gold} or.`,
    try: 'Cliquez sur une carte de la boutique, puis appuyez sur Inser et recommencez.', passthrough: 'Fenêtre masquée',
    buy: (name: string, cost: number) => `Acheter ${name}, ${cost} or`, refresh: 'Relancer', buyXp: 'Acheter XP', level: 'Niv.', sold: 'Achetée',
    real: 'La fenêtre du programme ne contient qu’un bouton «\u00a0Exit\u00a0» et le texte «\u00a0tt\u00a0». Aucun conseil n’est affiché.',
    mask: 'Ne garder que la grande zone', maskNote: 'Ce que le programme enregistre dans testimg.jpg : tout est noir sauf boundaries_test.',
    zonesNote: 'Les rectangles sont écrits en dur pour cette résolution. Le programme les définit mais ne lit pas encore leur contenu.', zones: 'Zones définies dans le code',
    groups: { bar: 'Bandeau du bas', gold: 'Or, niveau, XP', shop: 'Cinq emplacements de boutique', name: 'Noms des synergies', count: 'Compteurs de synergies' },
    files: 'Fichiers au lancement', wanted: 'Guides demandés (scrap_url.json)', add: 'Ajouter un guide', remove: 'Retirer le dernier', wipe: 'Effacer compositions.json', launch: 'Lancer le programme', console: 'Console du programme',
    decide: { keep: 'Rien n’a changé : ni téléchargement ni calcul.', compute: 'compositions.json sera recalculé sans rien télécharger.', scrape: 'Les pages des guides seront retéléchargées puis triées.' },
    sheet: 'Une composition enregistrée', notShown: 'Exemple inventé, au format de compositions.json. La fenêtre ne l’affiche pas encore.',
    board: 'Placement, 4 rangées de 7', champions: 'Unités', early: 'Début', mid: 'Milieu', late: 'Fin', carry: 'Porteurs', items: 'Objets du premier porteur', synergy: 'Synergies', carousel: 'Priorité au carrousel', augment: 'Augmentations',
    empty: 'relu vide : la clé cherchée diffère de la clé écrite', lost: 'Le placement n’est pas repris à la relecture du fichier.', meta: (d: string, r: string) => `Difficulté ${d}, rang ${r}`,
  },
  en: {
    situations: 'Situation', views: { play: 'In game', capture: 'Screenshot', launch: 'At launch' },
    stages: { early: 'Early', mid: 'Middle', late: 'Late' }, stage: 'Moment of the game', screen: 'Invented game screen, 1920 × 1080',
    window: 'Debug window of the overlay', drag: 'Move the window (arrow keys)', collapse: 'Collapse the window', expand: 'Expand the window', opacity: 'Drawn shape',
    insert: 'Insert key', on: 'The overlay takes the mouse: a click does not reach the game.', off: 'The mouse goes through the overlay: the game receives the clicks.', closed: 'The program is closed.', restart: 'Start the program again',
    blocked: (name: string) => `Click stopped by the overlay: ${name} is not bought. Press Insert.`, bought: (name: string, gold: number) => `${name} bought. ${gold} gold left.`, poor: 'Not enough gold.',
    stopped: 'Click stopped by the overlay. Press Insert.', gained: (gold: number) => `4 experience points bought. ${gold} gold left.`, refreshed: (gold: number) => `New shop. ${gold} gold left.`,
    try: 'Click a card of the shop, then press Insert and try again.', passthrough: 'Window hidden',
    buy: (name: string, cost: number) => `Buy ${name}, ${cost} gold`, refresh: 'Refresh', buyXp: 'Buy XP', level: 'Lvl.', sold: 'Bought',
    real: 'The window of the program holds an “Exit” button and the text “tt”, nothing else. No advice is shown.',
    mask: 'Keep the large zone only', maskNote: 'What the program saves in testimg.jpg: everything is black except boundaries_test.',
    zonesNote: 'The rectangles are hard-coded for this resolution. The program defines them but does not read their content yet.', zones: 'Zones defined in the code',
    groups: { bar: 'Bottom bar', gold: 'Gold, level, XP', shop: 'Five shop slots', name: 'Synergy names', count: 'Synergy counters' },
    files: 'Files at launch', wanted: 'Requested guides (scrap_url.json)', add: 'Add a guide', remove: 'Remove the last one', wipe: 'Delete compositions.json', launch: 'Run the program', console: 'Program console',
    decide: { keep: 'Nothing changed: no download, no computing.', compute: 'compositions.json will be computed again without downloading.', scrape: 'The guide pages will be downloaded again, then sorted.' },
    sheet: 'A saved composition', notShown: 'Invented example, in the compositions.json format. The window does not show it yet.',
    board: 'Positioning, 4 rows of 7', champions: 'Units', early: 'Early', mid: 'Middle', late: 'Late', carry: 'Carries', items: 'Items of the first carry', synergy: 'Synergies', carousel: 'Carousel priority', augment: 'Augments',
    empty: 'read back empty: the key looked up differs from the key written', lost: 'The positioning is not carried over when the file is read back.', meta: (d: string, r: string) => `Difficulty ${d}, rank ${r}`,
  },
};

type View = 'play' | 'capture' | 'launch';

export default function mount({ root, lang, reducedMotion }: DemoContext) {
  const t = TEXT[lang];
  let view: View = 'play';
  let stage: Stage = STAGES[1];
  let overlay: Overlay = initial();
  let gold = stage.gold;
  let shop = [...stage.shop];
  let xp = stage.xp;
  let bought = new Set<number>();
  let mask = false;
  let busy = false;
  let wanted = [...GUIDES.slice(0, 3)];
  let files: Files = { wanted, compositions: [...wanted], scrapped: [...wanted] };

  const switcher = <T extends string>(label: string, ids: readonly T[], names: Record<T, string>, pick: (id: T) => void) =>
    h('div', { class: 'tf-switch', role: 'group', 'aria-label': label }, ids.map((id) => h('button', { type: 'button', 'data-id': id, onclick: () => pick(id) }, names[id])));
  const press = (group: HTMLElement, id: string) => { for (const b of group.children as HTMLCollectionOf<HTMLElement>) b.setAttribute('aria-pressed', String(b.dataset.id === id)); };

  const views = switcher<View>(t.situations, ['play', 'capture', 'launch'], t.views, (id) => { view = id; draw(); });
  const moments = switcher<Stage['id']>(t.stage, ['early', 'mid', 'late'], t.stages, (id) => {
    stage = STAGES.find((x) => x.id === id)!;
    gold = stage.gold;
    shop = [...stage.shop];
    xp = stage.xp;
    bought = new Set();
    say(t.try);
    draw();
  });

  const svg = s('svg', { viewBox: `0 0 ${SCREEN.width} ${SCREEN.height}`, role: 'group', 'aria-label': t.screen });
  const screen = h('div', { class: 'tf-screen' }, svg);
  const note = h('p', { class: 'tf-note' });
  const say = (message: string) => { note.textContent = message; };

  // The ImGui window, placed in screen coordinates over the game.
  const fold = h('button', { type: 'button', class: 'im-fold', onclick: () => { overlay = { ...overlay, collapsed: !overlay.collapsed }; place(); } });
  const bar = h('button', { type: 'button', class: 'im-bar', 'aria-label': `Debug. ${t.drag}`, onkeydown: nudge, onpointerdown: grab }, 'Debug');
  const body = h('div', { class: 'im-body' }, h('button', { type: 'button', class: 'im-button', onclick: exit }, 'Exit'), h('span', null, 'tt'));
  const imgui = h('div', { class: 'im', role: 'group', 'aria-label': t.window }, h('div', { class: 'im-head' }, fold, bar), body);
  screen.append(imgui);

  const insertButton = h('button', { type: 'button', class: 'tf-key', onclick: toggle }, t.insert);
  const restart = h('button', { type: 'button', onclick: () => { overlay = initial(); say(t.try); place(); state(); } }, t.restart);
  const status = h('p', { class: 'tf-state' });
  const consoleLine = h('code', { class: 'tf-echo' });
  const playSide = h('div', { class: 'tf-side' }, status, h('div', { class: 'tf-row' }, insertButton, restart), consoleLine, h('p', { class: 'tf-soft' }, t.real));

  const maskBox = h('input', { type: 'checkbox', onchange: () => { mask = maskBox.checked; draw(); } });
  const maskNote = h('p', { class: 'tf-soft' });
  const swatches = (['bar', 'gold', 'shop', 'name', 'count'] as ZoneGroup[]).map((group) => {
    const zones = ZONES.filter((z) => z.group === group);
    return h('li', null, h('button', { type: 'button', 'data-group': group, 'aria-pressed': 'false', onclick: (event: Event) => {
      const button = event.currentTarget as HTMLElement;
      const on = button.getAttribute('aria-pressed') !== 'true';
      for (const b of list.querySelectorAll('button')) b.setAttribute('aria-pressed', 'false');
      button.setAttribute('aria-pressed', String(on));
      coords.textContent = on ? zones.map((z) => `${z.id}  x ${z.x.join('-')}  y ${z.y.join('-')}`).join('\n') : '';
      draw();
    } }, h('i', { 'data-group': group }), h('span', null, t.groups[group]), h('b', null, String(zones.length))));
  });
  const list = h('ul', { class: 'tf-zones', 'aria-label': t.zones }, swatches);
  const coords = h('pre', { class: 'tf-coords', tabindex: 0, 'aria-label': t.zones });
  const captureSide = h('div', { class: 'tf-side' }, h('label', { class: 'tf-check' }, maskBox, h('span', null, t.mask)), maskNote, list, coords);

  const urls = h('ul', { class: 'tf-urls', 'aria-label': t.wanted });
  const decision = h('p', { class: 'tf-state' });
  const terminal = h('pre', { class: 'tf-console', tabindex: 0, 'aria-label': t.console });
  const add = h('button', { type: 'button', onclick: () => edit([...wanted, GUIDES[wanted.length]]) }, t.add);
  const remove = h('button', { type: 'button', onclick: () => edit(wanted.slice(0, -1)) }, t.remove);
  const wipe = h('button', { type: 'button', onclick: () => { files = { ...files, compositions: null }; draw(); } }, t.wipe);
  const start = h('button', { type: 'button', class: 'solid', onclick: () => void launchProgram() }, t.launch);
  const launchView = h('div', { class: 'tf-launch' },
    h('section', null, h('h2', null, t.files), urls, h('div', { class: 'tf-row' }, add, remove, wipe), decision, h('div', { class: 'tf-row' }, start), terminal),
    sheet(),
  );

  const main = h('div', { class: 'tf-main' }, h('div', { class: 'tf-game' }, screen, note), playSide, captureSide, launchView);
  root.append(h('div', { class: 'tf' }, h('div', { class: 'tf-top' }, views, moments), main));
  new ResizeObserver(place).observe(screen);

  function sheet() {
    const c = COMPOSITION;
    const row = (label: string, value: string) => [h('dt', null, label), h('dd', null, value)];
    const cells = c.formation.map((name) => h('li', { class: name ? 'on' : '' }, name ? name[0].toUpperCase() + name.slice(1) : ''));
    return h('section', { class: 'tf-sheet' },
      h('h2', null, t.sheet), h('p', { class: 'tf-soft' }, t.notShown),
      h('h3', null, c.name), h('p', null, t.meta(c.difficulty, c.rank)), h('p', null, c.overall_strategy),
      h('ol', { class: 'tf-formation', 'aria-label': t.board }, cells),
      h('p', { class: 'tf-soft' }, t.lost),
      h('dl', null,
        row(t.early, c.early_champion.join(', ')), row(t.mid, c.mid_champion.join(', ')), row(t.late, c.late_champion.join(', ')),
        row(t.carry, c.carry_champion.join(', ')), row(t.items, c.carry_item_1.join(', ')),
        row(t.synergy, Object.entries(c.full_synergy_list).map(([k, v]) => `${k} ${v}`).join(', ')),
        [h('dt', null, t.carousel), h('dd', null, c.carousel_prioriy.join(', '), h('em', null, ` ${t.empty} (carousel_prioriy / carousel_priority)`))],
        [h('dt', null, t.augment), h('dd', null, Object.values(c.augment).flat().join(', '), h('em', null, ` ${t.empty} (augment / augments)`))],
      ),
    );
  }

  function draw() {
    press(views, view);
    press(moments, stage.id);
    main.dataset.view = view;
    moments.hidden = view === 'launch';
    note.hidden = view !== 'play';
    if (view === 'launch') return launchState();
    const shape = fan(VERTICES).map((points) => s('polygon', { points, fill: 'rgb(128,0,255)', 'fill-opacity': 0.1 }));
    const picture = board(view === 'play' ? { ...stage, gold, shop, xp } : stage, buy, view === 'play' ? bought : new Set(), t, side);
    svg.replaceChildren(picture);
    if (view === 'play') {
      if (overlay.running) svg.append(s('g', { 'pointer-events': 'none' }, shape));
    } else {
      const chosen = list.querySelector<HTMLElement>('[aria-pressed="true"]')?.dataset.group;
      picture.setAttribute('inert', '');
      const [bar] = ZONES;
      if (mask) svg.append(s('path', { d: `M0 0H1920V1080H0Z M${bar.x[0]} ${bar.y[0]}H${bar.x[1]}V${bar.y[1]}H${bar.x[0]}Z`, fill: '#000', 'fill-rule': 'evenodd' }));
      svg.append(s('g', { class: 'tf-marks' }, ZONES.map((z) => s('rect', {
        x: z.x[0], y: z.y[0], width: z.x[1] - z.x[0], height: z.y[1] - z.y[0], 'data-group': z.group,
        class: chosen ? (chosen === z.group ? 'lit' : 'dim') : '',
      }))));
    }
    maskNote.textContent = mask ? t.maskNote : t.zonesNote;
    imgui.hidden = view !== 'play' || !overlay.running || !overlay.shown;
    place();
    state();
  }

  function state() {
    status.textContent = !overlay.running ? t.closed : overlay.shown ? t.on : t.off;
    status.dataset.tone = reachesGame(overlay) ? 'through' : 'held';
    insertButton.disabled = !overlay.running;
    restart.hidden = overlay.running;
    insertButton.setAttribute('aria-pressed', String(!overlay.shown));
  }

  function place() {
    const k = screen.clientWidth / SCREEN.width;
    imgui.hidden = view !== 'play' || !overlay.running || !overlay.shown;
    const width = imgui.offsetWidth, height = imgui.offsetHeight;
    imgui.style.left = `${Math.max(0, Math.min(overlay.x * k, screen.clientWidth - width))}px`;
    imgui.style.top = `${Math.max(0, Math.min(overlay.y * k, screen.clientHeight - height))}px`;
    body.hidden = overlay.collapsed;
    fold.setAttribute('aria-label', overlay.collapsed ? t.expand : t.collapse);
    fold.setAttribute('aria-expanded', String(!overlay.collapsed));
    fold.replaceChildren(s('svg', { viewBox: '0 0 10 10', 'aria-hidden': 'true' }, s('path', { d: overlay.collapsed ? 'M3 1l6 4-6 4z' : 'M1 3h8L5 9z' })));
  }

  function grab(event: PointerEvent) {
    const k = SCREEN.width / screen.clientWidth;
    const from = { x: imgui.offsetLeft * k, y: imgui.offsetTop * k, px: event.clientX, py: event.clientY };
    bar.setPointerCapture(event.pointerId);
    const drag = (e: PointerEvent) => { overlay = move(overlay, from.x + (e.clientX - from.px) * k, from.y + (e.clientY - from.py) * k); place(); };
    const drop = () => { bar.removeEventListener('pointermove', drag); bar.removeEventListener('pointerup', drop); bar.removeEventListener('pointercancel', drop); };
    bar.addEventListener('pointermove', drag);
    bar.addEventListener('pointerup', drop);
    bar.addEventListener('pointercancel', drop);
  }

  function nudge(event: KeyboardEvent) {
    const delta = { ArrowLeft: [-40, 0], ArrowRight: [40, 0], ArrowUp: [0, -40], ArrowDown: [0, 40] }[event.key];
    if (!delta) return;
    event.preventDefault();
    const k = SCREEN.width / screen.clientWidth;
    overlay = move(overlay, imgui.offsetLeft * k + delta[0], imgui.offsetTop * k + delta[1]);
    place();
  }

  function toggle() {
    if (!overlay.running) return;
    const result = insert(overlay);
    overlay = result.overlay;
    consoleLine.textContent = result.log;
    say(overlay.shown ? t.on : t.off);
    draw();
    announce(result.log);
  }

  function exit() {
    overlay = { ...overlay, running: false };
    consoleLine.textContent = '';
    say(t.closed);
    draw();
    restart.focus();
    announce(t.closed);
  }

  function buy(slot: number) {
    if (view !== 'play') return;
    const unit = UNITS[shop[slot]];
    if (!reachesGame(overlay)) say(t.blocked(unit.name));
    else if (gold < unit.cost) say(t.poor);
    else {
      gold -= unit.cost;
      bought.add(slot);
      say(t.bought(unit.name, gold));
      draw();
    }
    announce(note.textContent!);
  }

  /** Experience and new cards: the other two clicks of the invented game. */
  function side(action: 'xp' | 'refresh') {
    if (view !== 'play') return;
    const cost = action === 'xp' ? 4 : 2;
    if (!reachesGame(overlay)) say(t.stopped);
    else if (gold < cost) say(t.poor);
    else {
      gold -= cost;
      if (action === 'xp') {
        const [have, goal] = xp.split('/').map(Number);
        xp = `${Math.min(goal, have + 4)}/${goal}`;
        say(t.gained(gold));
      } else {
        shop = shop.map((unit, i) => (unit + i + 3) % UNITS.length);
        bought = new Set();
        say(t.refreshed(gold));
      }
      draw();
    }
    announce(note.textContent!);
  }

  function edit(next: string[]) {
    wanted = next;
    files = { ...files, wanted };
    draw();
  }

  function launchState() {
    urls.replaceChildren(...wanted.map((url) => h('li', null, url)));
    add.disabled = busy || wanted.length >= GUIDES.length;
    remove.disabled = busy || wanted.length <= 1;
    wipe.disabled = busy || !files.compositions;
    start.disabled = busy;
    const next = run(files);
    decision.textContent = next.scrape ? t.decide.scrape : next.compute ? t.decide.compute : t.decide.keep;
    decision.dataset.tone = next.scrape || next.compute ? 'held' : 'through';
  }

  async function launchProgram() {
    if (busy) return;
    busy = true;
    const result = run(files);
    launchState();
    terminal.textContent = '';
    for (const line of result.log) {
      terminal.textContent += `${line}\n`;
      terminal.scrollTop = terminal.scrollHeight;
      if (!reducedMotion) await wait(line.startsWith('Start of') ? 700 : 110);
    }
    files = { ...result.files, wanted };
    busy = false;
    launchState();
    announce(result.log[result.log.length - 1]);
  }

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Insert' && view === 'play') { event.preventDefault(); toggle(); }
  });

  say(t.try);
  terminal.textContent = run(files).log.join('\n');
  draw();
}
