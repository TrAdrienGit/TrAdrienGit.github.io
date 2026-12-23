import './style.css';
import type { DemoContext } from '../_kit/types';
import { announce, h, s } from '../_kit/dom';
import { emblem, hash } from '../_kit/emblem';
import { wait } from '../_kit/time';
import * as game from './game';
import { ME, type BotPolicy, type Game } from './game';
import { mark } from './icons';
import { room, type Room } from './rooms';
import { DOORS, resolve, SEATS, WIN_POINTS, type Color, type Vote } from './rules';
import { TEXT } from './text';

const NAMES = ['Orlo', 'Nive', 'Sable', 'Ferran', 'Ilse', 'Corvin', 'Lumi', 'Tasso'];
/** A draw where the visitor starts with two doors open to him and allies are not a sure thing. */
const FIRST_SEED = 4821;

export default function mount({ root, lang, reducedMotion }: DemoContext) {
  const t = TEXT[lang];
  const names = [t.you, ...NAMES];
  const list = new Intl.ListFormat(lang, { type: 'conjunction' });
  const listing = (seats: number[]) => list.format(seats.map((seat) => names[seat]));
  const pause = (ms: number) => (reducedMotion ? Promise.resolve() : wait(ms));

  let state: Game = game.newGame(FIRST_SEED);
  let master = false;
  let policy: BotPolicy = 'random';
  let choice: Vote | null = null;
  let current: Room | null = null;
  let busy = false;
  let shown: number[] = [...state.points];

  // ---------------------------------------------------------------- frame

  const stepper = h('ol', { class: 'steps', 'aria-label': t.progress }, t.steps.map((label) => h('li', null, label)));
  const counter = h('p', { class: 'round' });
  const views = [false, true].map((isMaster) =>
    h('button', { type: 'button', 'aria-pressed': String(!isMaster), onclick: () => setView(isMaster) }, isMaster ? t.master : t.player));
  const line = h('p', { class: 'hostess' });
  const stage = h('section', { class: 'stage' });
  const identity = h('div', { class: 'identity' });
  const bracelets = Array.from({ length: SEATS }, (_, seat) => {
    const color = h('span', { class: 'kind' });
    const value = h('strong');
    const meter = h('span', { class: 'meter', 'aria-hidden': 'true' }, Array.from({ length: WIN_POINTS }, () => h('i')));
    const delta = h('em', { class: 'delta', 'aria-hidden': 'true' });
    const element = h('li', { class: seat === ME ? 'me' : '' }, emblem(names[seat], { round: true }), h('span', { class: 'name' }, names[seat]), color, value, meter, delta);
    return { element, color, value, meter, delta };
  });
  const secrets = h('div', { class: 'secrets' });
  const side = h('aside', { class: 'side', 'aria-label': t.roster }, identity, h('ul', null, bracelets.map((b) => b.element)), secrets);

  root.append(h('div', { class: 'pe' },
    h('header', { class: 'bar' },
      h('h1', null, t.title), counter, stepper,
      h('div', { class: 'view', role: 'group', 'aria-label': t.view }, views)),
    h('div', { class: 'floor' }, h('div', { class: 'main' }, line, stage), side),
  ));

  // ---------------------------------------------------------------- shared pieces

  const kind = (seat: number) => {
    const { color, status } = state.assignment[seat];
    return [mark(color), h('span', { class: 'hue' }, `${t.colors[color]}, `), t.status[status]];
  };
  const person = (seat: number) => h('span', { class: 'person' }, emblem(names[seat], { round: true }), h('span', null, names[seat]), mark(state.assignment[seat].color));
  const button = (label: string, run: () => void, cls = 'main-button') => h('button', { type: 'button', class: cls, onclick: run }, label);
  const title = (text: string) => h('h2', { tabindex: -1 }, text);

  function setView(next: boolean) {
    master = next;
    views.forEach((b, i) => b.setAttribute('aria-pressed', String(master === (i === 1))));
    drawSecrets();
  }

  function drawRoster() {
    bracelets.forEach((bracelet, seat) => {
      const points = state.points[seat];
      const ghost = !state.alive[seat];
      bracelet.color.replaceChildren(...(ghost ? [kind(seat)[0], kind(seat)[1], t.ghost] : kind(seat)));
      bracelet.value.textContent = String(points);
      bracelet.value.setAttribute('aria-label', ghost ? t.ghost : t.points(points));
      [...bracelet.meter.children].forEach((bar, i) => bar.classList.toggle('on', i < points));
      bracelet.element.classList.toggle('ghost', ghost);
      bracelet.element.title = ghost ? t.ghost : '';
      const change = points - shown[seat];
      bracelet.delta.textContent = change ? `${change > 0 ? '+' : '−'}${Math.abs(change)}` : '';
      bracelet.delta.className = `delta ${change > 0 ? 'up' : 'down'}`;
      if (change && !reducedMotion) {
        bracelet.delta.getAnimations().forEach((a) => a.cancel());
        bracelet.delta.animate([{ opacity: 0, translate: '0 .7rem' }, { opacity: 1, translate: '0 0', offset: 0.15 }, { opacity: 1, offset: 0.8 }, { opacity: 0 }], { duration: 3200, fill: 'forwards' });
      }
    });
    shown = [...state.points];

    const mine = state.assignment[ME];
    const role = state.roles.get(ME);
    identity.replaceChildren(
      h('p', null, t.yours(t.colors[mine.color], t.status[mine.status])),
      role ? h('p', { class: 'role' }, h('strong', null, `${t.role}${lang === 'fr' ? '\u00a0' : ''}: ${t.roles[role]}.`), ` ${t.goals[role]}`) : '',
    );
  }

  function drawSecrets() {
    secrets.replaceChildren();
    secrets.hidden = !master;
    if (!master) return;
    const select = h('select', { onchange: () => { policy = select.value as BotPolicy; drawSecrets(); } },
      (['random', 'ally', 'betray'] as const).map((p) => h('option', { value: p, selected: p === policy }, t.policies[p])));
    const facts: [string, string][] = [...state.roles].map(([seat, role]) => [t.roles[role], names[seat]]);
    if (state.phase === 'room' && current) facts.push([t.solution, current.solution()]);
    if (state.phase === 'vote') {
      const group = game.groupOf(state, ME);
      const opponents = group.solo === ME ? group.pair : [group.solo];
      const voter = opponents.find((seat) => state.alive[seat]);
      facts.push([t.pending, voter === undefined ? t.ally : t[game.botVote(state, voter, policy)]]);
    }
    secrets.append(
      h('h3', null, t.masterTitle),
      h('dl', null, facts.map(([term, value]) => h('div', null, h('dt', null, term), h('dd', null, value)))),
      h('label', null, t.bots, select),
      h('p', null, `${t.secret} ${t.seed(state.seed)}`),
    );
  }

  /** Redraws the whole screen after a stage change. */
  function show() {
    const keep = stage.contains(document.activeElement);
    const step = { doors: 0, room: 1, vote: 2, results: 3, final: 4, ended: 4 }[state.phase];
    [...stepper.children].forEach((item, i) => (i === step ? item.setAttribute('aria-current', 'step') : item.removeAttribute('aria-current')));
    counter.textContent = state.finalLoop ? t.loop(state.finalLoop) : t.round(state.round);
    line.replaceChildren(h('strong', null, t.hostess), h('span', null, t.say[state.phase]));
    stage.className = `stage ${state.phase}`;
    stage.replaceChildren(...{ doors, room: roomStage, vote, results, final, ended }[state.phase]());
    drawRoster();
    drawSecrets();
    // On a narrow frame the bracelets sit above the stage: after a move, bring the stage up.
    const frame = root.querySelector('.pe')!;
    const narrow = frame.clientWidth < 700 && state.phase !== 'doors';
    frame.scrollTo({ top: narrow ? line.parentElement!.offsetTop : 0 });
    if (keep) stage.querySelector<HTMLElement>('h2')?.focus({ preventScroll: true });
    if (state.phase !== 'doors') announce(stage.querySelector('h2')?.textContent ?? '');
  }

  // ---------------------------------------------------------------- stages

  function doors(): Node[] {
    const mine = state.assignment[ME];
    const need = (pair: Color, solo: Color) => h('span', { class: 'need' }, `${t.needs.pair[pair]} + ${t.needs.solo[solo]}`);
    const cards = DOORS.map(([a, b], door) => {
      const split = game.splitThrough(state, door);
      const group = split?.[door];
      const open = h('button', { type: 'button', class: 'door', disabled: !split || !state.alive[ME], 'aria-label': t.door(t.colors[a], t.colors[b]), onclick: () => pass(door, open) },
        h('span', { class: `leaf ${a}` }, mark(a)), h('span', { class: `leaf ${b}` }, mark(b)));
      return h('li', { class: split ? '' : 'closed' }, open,
        h('h3', null, t.door(t.colors[a], t.colors[b])),
        group
          ? h('div', { class: 'who' }, h('span', null, t.withYou), [...group.pair, group.solo].filter((seat) => seat !== ME).map(person))
          : h('p', { class: 'refused' }, t.refuses(t.colors[mine.color])),
        h('p', { class: 'needs' }, h('span', null, t.need), need(a, b), h('span', null, t.or), need(b, a)),
      );
    });
    return [title(t.pick), h('ul', { class: 'doorway' }, cards)];
  }

  async function pass(door: number, element: HTMLButtonElement) {
    if (busy) return;
    busy = true;
    element.classList.add('opening');
    await pause(560);
    busy = false;
    game.chooseDoor(state, door);
    current = room(state.round - 1, hash(`${state.seed}:room:${state.round}`), t, solved);
    show();
  }

  const exit = h('div', { class: 'exit' });

  function roomStage(): Node[] {
    const group = game.groupOf(state, ME);
    const mates = [...group.pair, group.solo].filter((seat) => seat !== ME);
    exit.replaceChildren(
      button(t.giveUp, () => leave(false), 'ghost-button'),
      h('p', null, t.giveUpNote));
    return [
      h('header', null, title(t.room(t.mechanisms[state.round - 1])), h('p', null, t.mates(listing(mates)))),
      current!.element,
      exit,
    ];
  }

  function solved() {
    const out = button(t.leave, () => leave(true));
    exit.replaceChildren(out, h('p', { class: 'good' }, t.solved));
    out.focus({ preventScroll: true });
    out.scrollIntoView({ block: 'nearest', behavior: reducedMotion ? 'auto' : 'smooth' });
  }

  function leave(success: boolean) {
    game.leaveRoom(state, success);
    choice = null;
    current = null;
    show();
  }

  function vote(): Node[] {
    const group = game.groupOf(state, ME);
    const solo = group.solo === ME;
    const opponents = solo ? group.pair : [group.solo];
    const guardian = state.roles.get(ME) === 'guardian';
    const [a, b] = DOORS[group.door];
    const confirm = button(t.pickVote, () => cast(choice), 'main-button confirm');
    confirm.disabled = true;

    const rows = (['ally', 'betray'] as const).flatMap((mine) => (['ally', 'betray'] as const).map((theirs) => {
      const outcome = resolve(mine, theirs);
      const signed = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : '0');
      return h('tr', { 'data-mine': mine }, h('th', { scope: 'row' }, t[mine]), h('td', null, t[theirs]), h('td', null, signed(outcome.pair)), h('td', null, signed(outcome.solo)));
    }));
    const options = (['ally', 'betray'] as const).map((option) =>
      h('button', {
        type: 'button', class: `ballot ${option}`, 'aria-pressed': 'false', disabled: guardian && option === 'betray',
        onclick: () => {
          choice = option;
          options.forEach((o, i) => o.setAttribute('aria-pressed', String((i === 0) === (option === 'ally'))));
          rows.forEach((row) => row.classList.toggle('on', row.dataset.mine === option));
          confirm.disabled = false;
          confirm.textContent = t.confirm(t[option]);
        },
      }, ballot(option), h('span', null, t[option])));

    const dead = opponents.every((s) => !state.alive[s]);
    return [
      h('header', null, title(t.cabin(t.door(t.colors[a], t.colors[b]))),
        h('p', null, solo ? t.faceSolo(listing(group.pair)) : t.facePair(names[group.pair.find((seat) => seat !== ME)!], names[group.solo]))),
      h('div', { class: 'booth' },
        h('div', { class: 'opponents' }, opponents.map((seat) =>
          h('div', { class: 'opponent' }, person(seat),
            h('p', null, t.past),
            h('p', { class: 'history' }, state.votes[seat].length ? state.votes[seat].map((v) => h('span', { class: `chip ${v}` }, t[v])) : t.none)))),
        h('div', { class: 'ballots' }, options),
        dead ? h('p', { class: 'note' }, t.deadOpponent) : '',
        guardian ? h('p', { class: 'note' }, t.forbidden) : '',
        confirm,
        h('table', null, h('caption', null, t.matrix),
          h('thead', null, h('tr', null, [t.mine, t.theirs, t.gets, t.them].map((c) => h('th', { scope: 'col' }, c)))),
          h('tbody', null, rows)),
      ),
    ];
  }

  function cast(mine: Vote | null) {
    game.castVote(state, mine, policy);
    show();
  }

  function results(): Node[] {
    const sideBlock = (seats: number[], v: Vote, delta: number) =>
      h('div', { class: 'team' }, h('div', null, seats.map(person)),
        h('span', { class: `chip ${v}` }, t[v]),
        h('strong', { class: delta > 0 ? 'up' : delta < 0 ? 'down' : '' }, delta > 0 ? `+${delta}` : delta < 0 ? `−${-delta}` : '0'));
    const cabins = state.results.map(({ group, pairVote, soloVote, pairDelta, soloDelta }, i) => {
      const [a, b] = DOORS[group.door];
      const item = h('li', { class: group === game.groupOf(state, ME) ? 'mine' : '' },
        h('h3', null, mark(a), mark(b), h('span', null, t.door(t.colors[a], t.colors[b]))),
        sideBlock(group.pair, pairVote, pairDelta), h('span', { class: 'versus' }, t.versus), sideBlock([group.solo], soloVote, soloDelta));
      item.style.setProperty('--delay', `${i * 0.35}s`);
      return item;
    });
    const last = !!state.finalLoop || state.round >= 3;
    const actions = !state.alive[ME]
      ? [h('p', { class: 'note bad' }, t.dead), button(t.watch, () => { game.finish(state, policy); show(); })]
      : [button(last ? t.toFinal : t.nextRound, () => { game.next(state); show(); })];
    return [
      title(state.finalLoop ? t.finalResults(state.finalLoop) : t.resultsTitle(state.round)),
      h('ul', { class: 'cabins' }, cabins),
      h('div', { class: 'after' }, state.died.length ? h('p', null, t.ghosts(listing(state.died))) : '', actions),
    ];
  }

  const finalDoor = (open: boolean) => h('div', { class: `final-door${open ? ' open' : ''}`, 'aria-hidden': 'true' }, h('span', null, open ? '' : '9'), h('i'), h('i'));

  function final(): Node[] {
    const able = game.openers(state);
    const can = able.includes(ME);
    const door = finalDoor(false);
    const actions = can
      ? [button(t.open, async () => {
          if (busy) return;
          busy = true;
          door.classList.add('open');
          await pause(700);
          busy = false;
          game.openDoor(state);
          show();
        }), h('p', null, t.openNote)]
      : [
          h('p', null, t.lacking(WIN_POINTS - state.points[ME])),
          button(t.again, () => { game.voteAgain(state); choice = null; show(); }),
          state.finalLoop >= 1 ? button(t.closeGame, () => { game.close(state); show(); }, 'ghost-button') : '',
        ].filter((node) => node !== '');
    return [title(t.finalTitle), door, h('div', { class: 'after' }, actions)];
  }

  function ended(): Node[] {
    const out = state.winners.includes(ME);
    const goals = game.met(state);
    const kindOfEnd = t.endings[state.winners.length === 0 ? 'nobody' : state.winners.length === 1 ? 'solo' : state.winners.length === SEATS ? 'all' : 'some'];
    return [
      title(kindOfEnd),
      finalDoor(state.winners.length > 0),
      h('div', { class: 'after' },
        state.opener !== null && state.opener !== ME ? h('p', null, t.openedBy(names[state.opener])) : '',
        state.winners.length ? h('p', null, t.outList(listing(state.winners))) : '',
        h('p', { class: out ? 'good' : '' }, out ? t.youOut : t.youIn),
        h('h3', null, t.rolesTitle),
        h('ul', { class: 'reveal' }, [...state.roles].map(([seat, role]) =>
          h('li', null, person(seat), h('span', null, `${t.roles[role]}, ${goals.includes(seat) ? t.met : t.unmet}`)))),
        button(t.replay, () => {
          state = game.newGame(state.seed + 1);
          shown = [...state.points];
          show();
        }),
      ),
    ];
  }

  show();
}

/** Two linked rings for an alliance, a blade for a betrayal. */
const ballot = (vote: Vote) =>
  s('svg', { viewBox: '0 0 48 48', 'aria-hidden': 'true' },
    s('path', { d: vote === 'ally' ? 'M18 14a10 10 0 1 0 .1 0M30 14a10 10 0 1 0 .1 0' : 'M36 6 40 8 41 12 22 31 16 25zM12 24l12 12M15 33l-8 8' }));
