import './style.css';
import type { DemoContext } from '../_kit/types';
import { announce, h } from '../_kit/dom';
import { emblem } from '../_kit/emblem';
import { service, ServiceError, STATES, TESTS, type Player, type State, type Tournament } from './service';

const NAMES = ['Orlo', 'Nive', 'Sable', 'Ferran', 'Ilse', 'Corvin', 'Lumi', 'Tasso', 'Maren', 'Quill', 'Brume', 'Hask', 'Vesna', 'Aubin', 'Pim', 'Rook'];

const TEXT = {
  fr: {
    first: 'Coupe d’hiver', second: 'Ligue du vendredi', list: 'Tournois en mémoire', create: 'Créer', newName: 'Nouveau tournoi',
    state: 'État du tournoi', states: { CREATED: 'Créé', REGISTRATION_OPEN: 'Inscriptions ouvertes', REGISTRATION_CLOSED: 'Inscriptions fermées', IN_PROGRESS: 'En cours', FINISHED: 'Terminé', CANCELLED: 'Annulé' },
    players: (n: number) => `${n} joueur${n > 1 ? 's' : ''} inscrit${n > 1 ? 's' : ''}`, empty: 'Aucun joueur pour l’instant.', playerName: 'Nom du joueur', join: 'Inscrire', again: 'Inscrire encore', againLabel: (n: string) => `Inscrire encore ${n}`,
    accepts: 'Le service accepte une inscription.', refuses: 'Le service refuse toute inscription dans cet état.',
    calls: 'Appels au service', clear: 'Vider', ok: 'accepté', tests: 'Rejouer les deux tests', passed: 'réussi', failed: 'échoué',
    scope: 'Le mod s’arrête ici : pas encore d’arbre, de matchs ni de scores.',
  },
  en: {
    first: 'Winter Cup', second: 'Friday League', list: 'Tournaments in memory', create: 'Create', newName: 'New tournament',
    state: 'State of the tournament', states: { CREATED: 'Created', REGISTRATION_OPEN: 'Registration open', REGISTRATION_CLOSED: 'Registration closed', IN_PROGRESS: 'In progress', FINISHED: 'Finished', CANCELLED: 'Cancelled' },
    players: (n: number) => `${n} player${n === 1 ? '' : 's'} registered`, empty: 'No player yet.', playerName: 'Player name', join: 'Register', again: 'Register again', againLabel: (n: string) => `Register again: ${n}`,
    accepts: 'The service accepts a registration.', refuses: 'The service refuses every registration in this state.',
    calls: 'Calls to the service', clear: 'Clear', ok: 'accepted', tests: 'Replay the two tests', passed: 'passed', failed: 'failed',
    scope: 'The mod stops here: no bracket, matches or scores yet.',
  },
};

export default function mount({ root, lang, reducedMotion }: DemoContext) {
  const t = TEXT[lang];
  const api = service(2026);
  let current: Tournament = api.createTournament(t.first);
  let next = 0;
  const invented = () => NAMES[next++ % NAMES.length] + (next > NAMES.length ? ` ${Math.ceil(next / NAMES.length)}` : '');
  for (let i = 0; i < 6; i++) api.addPlayer(current.id, { uuid: api.uuid(), name: invented() });
  api.createTournament(t.second);

  const tabs = h('div', { class: 'tabs', role: 'group', 'aria-label': t.list });
  const newName = h('input', { 'aria-label': t.newName, placeholder: t.newName, maxlength: 32, autocomplete: 'off', required: true });
  const title = h('h2');
  const identifier = h('code', { class: 'id' });
  const states = h('div', { class: 'states', role: 'group', 'aria-label': t.state },
    STATES.map((state) => h('button', { type: 'button', 'data-state': state, onclick: () => setState(state) }, h('strong', null, t.states[state]), h('code', null, state))));
  const count = h('h3');
  const rule = h('p', { class: 'rule' });
  const playerName = h('input', { 'aria-label': t.playerName, maxlength: 16, autocomplete: 'off', spellcheck: 'false' });
  const roster = h('ul', { class: 'roster' });
  const log = h('ol', { class: 'log', 'aria-label': t.calls });

  function suggest() {
    playerName.value = NAMES[next % NAMES.length];
  }

  /** Runs one call of the service and writes it down with its result or its exception. */
  function call(code: string, run: () => void) {
    let failure: ServiceError | null = null;
    try {
      run();
    } catch (error) {
      if (!(error instanceof ServiceError)) throw error;
      failure = error;
    }
    const result = failure ? `${failure.type}: ${failure.message}` : t.ok;
    write(code, result, !!failure);
    announce(result);
    return !failure;
  }

  function write(code: string, result: string, failed: boolean) {
    log.prepend(h('li', { class: failed ? 'failed' : '' }, h('code', null, code), h('span', null, result)));
    while (log.children.length > 30) log.lastChild!.remove();
    log.scrollTop = 0;
  }

  function join(player: Player) {
    const accepted = call(`addPlayer(id, "${player.name}")`, () => api.addPlayer(current.id, player));
    draw(accepted);
    if (!accepted && !reducedMotion) rule.animate([{ translate: '0' }, { translate: '-8px' }, { translate: '7px' }, { translate: '0' }], 350);
    return accepted;
  }

  function setState(state: State) {
    call(`setState(id, ${state})`, () => api.setState(current.id, state));
    draw();
  }

  function register(event: Event) {
    event.preventDefault();
    const name = playerName.value.trim();
    if (!name) return;
    const suggested = name === NAMES[next % NAMES.length];
    if (join({ uuid: api.uuid(), name }) && suggested) {
      next++;
      suggest();
    }
  }

  function create(event: Event) {
    event.preventDefault();
    const name = newName.value.trim();
    if (!name) return;
    call(`createTournament("${name}")`, () => (current = api.createTournament(name)));
    newName.value = '';
    draw();
  }

  function draw(added = false) {
    const all = api.getAllTournaments();
    tabs.replaceChildren(...all.map((tournament) =>
      h('button', { type: 'button', 'aria-pressed': String(tournament === current), onclick: () => { current = tournament; draw(); } }, tournament.name)));
    title.textContent = current.name;
    identifier.textContent = current.id;
    for (const button of states.children as HTMLCollectionOf<HTMLElement>) button.setAttribute('aria-pressed', String(button.dataset.state === current.state));
    count.textContent = t.players(current.players.length);
    const open = current.state === 'CREATED';
    rule.textContent = open ? t.accepts : t.refuses;
    rule.classList.toggle('shut', !open);
    roster.replaceChildren(...current.players.map((player, i) =>
      h('li', { class: added && !reducedMotion && i === current.players.length - 1 ? 'new' : '' },
        emblem(player.name),
        h('div', null, h('strong', null, player.name), h('code', null, player.uuid.slice(0, 8))),
        h('button', { type: 'button', 'aria-label': t.againLabel(player.name), onclick: () => join(player) }, t.again))));
    if (!current.players.length) roster.append(h('li', { class: 'empty' }, t.empty));
  }

  function replay() {
    for (const test of TESTS) {
      const passed = test.run();
      write(`${test.name}()`, passed ? t.passed : t.failed, !passed);
    }
    announce(t.passed);
  }

  root.append(h('div', { class: 'lw' },
    h('header', null,
      h('h1', null, 'LeagueWay Tournament'),
      tabs,
      h('form', { onsubmit: create }, newName, h('button', { type: 'submit' }, t.create))),
    h('section', { class: 'main' },
      h('div', { class: 'name' }, title, identifier),
      states,
      h('section', { class: 'main' },
        h('div', { class: 'head' }, count, h('form', { onsubmit: register }, playerName, h('button', { type: 'submit', class: 'primary' }, t.join))),
        rule, roster)),
    h('aside', null,
      h('div', { class: 'head' }, h('h3', null, t.calls), h('button', { type: 'button', onclick: () => log.replaceChildren() }, t.clear)),
      log,
      h('button', { type: 'button', class: 'run', onclick: replay }, t.tests),
      h('p', null, t.scope)),
  ));
  suggest();
  write(`addPlayer(id, "${current.players[5].name}")`, t.ok, false);
  draw();
}
