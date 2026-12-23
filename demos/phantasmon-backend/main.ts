import './style.css';
import type { DemoContext } from '../_kit/types';
import { announce, h, s } from '../_kit/dom';
import { emblem } from '../_kit/emblem';
import { loop, wait } from '../_kit/time';
import { prepare, rest, ROUTES, type RouteId } from './api';
import { openingScene, receive, type View } from './client';
import { connect, createWorld, cut, disconnect, expiresIn, find, other, send, team, tick, type Trace, type Who, type World } from './server';
import { TEXT } from './text';

/** Simulated time runs this much faster while a client is cut, so that the 30 s TTL can be watched. */
const SPEED = 4;
const FLIGHT = 620;
type Tab = 'db' | 'log' | 'api';
type Way = 'up' | 'down';

const short = (uuid: unknown) => String(uuid).slice(0, 8);
const icon = (ok: boolean) => s('svg', { viewBox: '0 0 16 16', 'aria-hidden': 'true', class: 'pb-icon' },
  s('path', { d: ok ? 'M3 8.5l3.2 3.2L13 4.5' : 'M4 4l8 8M12 4l-8 8' }));

export default function mount({ root, lang, reducedMotion }: DemoContext) {
  const t = TEXT[lang];

  let world: World;
  let views: Record<Who, View>;
  let journal: { who: Who; way: Way; name: string; data: unknown; lost: boolean }[] = [];
  let last: Partial<Record<`${Who}-${Way}`, { name: string; lost: boolean }>> = {};
  let lastTrace: Trace | null = null;
  let lastRows = new Set<string>();
  /** Last write of the current action: a later message of the same action that writes nothing does not hide it. */
  let written: { kind: 'commit' | 'rollback'; rows: number } | null = null;
  /** Raised by a reset: animations started before it are dropped. */
  let era = 0;
  let queue = Promise.resolve();
  let queued = 0;
  let tab: Tab = 'db';
  const api = { route: 'list' as RouteId, who: 'a' as Who, foreign: false, answer: null as null | { status: number; body: unknown } };

  const name = (who: Who) => world.players[who].name;
  const species = (uuid: string | null) => {
    const p = uuid ? find(world, uuid) : undefined;
    return p ? p.species[0].toUpperCase() + p.species.slice(1) : '—';
  };
  const crest = (uuid: string) => emblem(find(world, uuid)?.species ?? uuid);

  // ---- Layout ----
  const status = h('p', { class: 'pb-status' });
  const clients = { a: h('section', { class: 'pb-client a' }), b: h('section', { class: 'pb-client b' }) };
  const lanes = { a: makeLane('a'), b: makeLane('b') };
  const server = h('section', { class: 'pb-server', 'aria-label': t.server });
  const panel = h('div', { class: 'pb-panel', role: 'tabpanel', tabindex: 0 });
  const tabs = h('div', { class: 'pb-tabs', role: 'tablist' },
    (['db', 'log', 'api'] as Tab[]).map((id) => h('button', { type: 'button', role: 'tab', 'data-tab': id, onclick: () => show(id) }, t.tabs[id])));

  root.append(h('div', { class: 'pb' },
    h('header', { class: 'pb-cases' },
      h('h2', null, t.cases),
      h('button', { type: 'button', onclick: () => scenario(doubleReady) }, t.caseDouble),
      h('button', { type: 'button', onclick: () => scenario(networkCut) }, t.caseCut),
      h('button', { type: 'button', onclick: () => scenario(forbidden) }, t.caseForbidden),
      h('button', { type: 'button', onclick: () => scenario(movedAway) }, t.caseMoved),
      h('button', { type: 'button', class: 'pb-reset', onclick: () => { reset(); say(t.intro); } }, t.reset),
    ),
    status,
    h('div', { class: 'pb-stage' }, clients.a, lanes.a.element, server, lanes.b.element, clients.b),
    h('div', { class: 'pb-drawer' }, tabs, panel),
  ));

  function makeLane(who: Who) {
    const up = h('div', { class: 'pb-slot up' });
    const down = h('div', { class: 'pb-slot down' });
    const note = h('p', { class: 'pb-cutnote' });
    return { element: h('div', { class: `pb-lane ${who}` }, h('div', { class: 'pb-wire' }), up, down, note), up, down, note };
  }

  // ---- State ----
  function reset() {
    era++;
    queue = Promise.resolve();
    queued = 0;
    world = createWorld();
    const scene = openingScene(world);
    views = scene.views;
    journal = scene.log.map((m) => ({ who: m.from, way: 'up' as Way, name: m.message.type, data: m.message.data, lost: false }));
    for (const d of scene.last) journal.push({ who: d.to, way: 'down', name: d.message.type, data: d.message.data, lost: false });
    last = { 'b-up': { name: 'TradeSetReady', lost: false }, 'a-down': { name: 'TradeSessionUpdate', lost: false }, 'b-down': { name: 'TradeSessionUpdate', lost: false } };
    lastTrace = { checks: [{ rule: 'session', ok: true }, { rule: 'offers', ok: true }], out: [], rows: [], tx: null };
    lastRows = new Set();
    written = null;
    api.answer = null;
    lanes.a.up.replaceChildren();
    lanes.a.down.replaceChildren();
    lanes.b.up.replaceChildren();
    lanes.b.down.replaceChildren();
    renderAll();
  }

  function say(message: string) {
    status.textContent = message;
    announce(message);
  }

  function enqueue(job: (mine: number) => Promise<void>) {
    const mine = era;
    queued++;
    queue = queue.then(async () => {
      if (mine !== era) return;
      await job(mine);
      if (mine === era) queued--;
    });
  }

  // ---- Flights ----
  function chip(who: Who, way: Way, label: string, lost: boolean) {
    return h('button', { type: 'button', class: `pb-packet ${way}${lost ? ' lost' : ''}`, onclick: () => show('log'), title: label },
      h('span', null, way === 'up' ? name(who) : t.serverShort), h('code', null, label), lost && h('em', null, t.lost));
  }

  function stillChip(who: Who, way: Way) {
    const known = last[`${who}-${way}`];
    const slot = lanes[who][way];
    slot.replaceChildren(...(known ? [chip(who, way, known.name, known.lost)] : []));
    slot.classList.add('still');
  }

  async function fly(who: Who, way: Way, label: string, data: unknown, lost = false) {
    const mine = era;
    const lane = lanes[who];
    const packet = chip(who, way, label, lost);
    const slot = lane[way];
    slot.classList.remove('still');
    slot.replaceChildren(packet);
    journal.push({ who, way, name: label, data, lost });
    if (journal.length > 60) journal.shift();
    if (!reducedMotion) {
      const vertical = lane.element.offsetHeight > lane.element.offsetWidth * 0.6 && window.matchMedia('(max-width: 60rem)').matches;
      // A goes right towards the server, B goes left; on a narrow screen both go down to it.
      const towardsEnd = vertical ? way === 'up' : (who === 'a') === (way === 'up');
      const room = vertical ? slot.clientHeight - packet.offsetHeight : slot.clientWidth - packet.offsetWidth;
      const reach = Math.max(0, room) * (lost ? 0.5 : 1);
      const from = towardsEnd ? 0 : Math.max(0, room);
      const to = towardsEnd ? reach : Math.max(0, room) - reach;
      const at = (v: number) => (vertical ? `0 ${v}px` : `${v}px 0`);
      await packet.animate([{ translate: at(from) }, { translate: at(to) }], { duration: FLIGHT, easing: 'cubic-bezier(.45,.05,.3,1)', fill: 'forwards' }).finished.catch(() => {});
    }
    if (mine !== era) return;
    last[`${who}-${way}`] = { name: label, lost };
  }

  /** Server messages reach the two clients at the same time; several for one client follow each other. */
  async function deliver(result: Trace, mine: number) {
    await Promise.all((['a', 'b'] as Who[]).map(async (who) => {
      for (const d of result.out.filter((o) => o.to === who)) {
        await fly(who, 'down', d.message.type, d.message.data, d.lost);
        if (mine !== era) return;
        if (!d.lost) receive(views[who], world, who, d.message);
        if (d.message.type === 'TradeAccepted') views[who].team = team(world, who).map((p) => p.uuid);
        renderClient(who);
        if (!reducedMotion) await wait(120);
      }
    }));
  }

  function settle(result: Trace) {
    lastTrace = result;
    if (result.tx) written = { kind: result.tx, rows: result.rows.length };
    if (result.rows.length) lastRows = new Set(result.rows);
    renderServer();
    renderPanel();
    if (result.tx === 'commit' && result.out.some((d) => d.message.type === 'TradeSessionCompleted')) say(t.swapped);
  }

  /** One C2S message: the flight, then the server's treatment, then what it sends back. */
  function emit(who: Who, type: string, data: Record<string, unknown> = {}, after?: () => void) {
    enqueue(async (mine) => {
      if (world.players[who].link !== 'up') return;
      written = null;
      await fly(who, 'up', type, data);
      if (mine !== era) return;
      const result = send(world, who, { type, data });
      settle(result);
      renderClient(who);
      await deliver(result, mine);
      if (mine === era) after?.();
    });
  }

  function call(who: Who, id: RouteId, foreign: boolean) {
    enqueue(async (mine) => {
      if (world.players[who].link !== 'up') return;
      written = null;
      const request = prepare(world, who, id, foreign);
      const label = `${request.method} ${request.path.replace(/[0-9a-f]{8}-[0-9a-f-]{27}/g, (u) => `${short(u)}…`)}`;
      await fly(who, 'up', label, request.body ?? null);
      if (mine !== era) return;
      const response = rest(world, who, id, request);
      api.answer = { status: response.status, body: response.body };
      if (request.method !== 'GET' && response.status < 300) views[who].team = team(world, who).map((p) => p.uuid);
      settle(response.trace);
      await Promise.all([
        fly(who, 'down', `HTTP ${response.status}`, response.body).then(() => renderClient(who)),
        deliver(response.trace, mine),
      ]);
      if (mine === era) announce(`HTTP ${response.status}`);
    });
  }

  // ---- Connection ----
  function cutLink(who: Who) {
    cut(world, who);
    say(t.saidCut(name(who)));
    renderAll();
    clock.wake();
  }

  function reconnect(who: Who) {
    const how = connect(world, who);
    if (how === 'replaced') {
      say(t.saidReplaced(name(who)));
      renderAll();
      return;
    }
    // A new session: the client reads its team again from the database, then joins its server group.
    views[who] = { team: team(world, who).map((p) => p.uuid), trade: null, invite: null, invited: false, ghosts: { own: null, partner: null }, notice: null };
    say(t.saidBack(name(who)));
    renderAll();
    emit(who, 'JoinServerGroup', { server_fingerprint: '7c1e9a44', dimension: 'minecraft:overworld' });
  }

  function closeLink(who: Who) {
    enqueue(async (mine) => {
      const result = disconnect(world, who);
      say(t.saidClosed(name(who)));
      settle(result);
      renderAll();
      await deliver(result, mine);
    });
  }

  const clock = loop(root, (seconds) => {
    if (!world || !(['a', 'b'] as Who[]).some((w) => world.players[w].link === 'cut')) return false;
    const expired = tick(world, seconds * 1000 * SPEED);
    for (const { who, trace: result } of expired) {
      enqueue(async (mine) => {
        settle(result);
        say(t.saidExpired(name(who)));
        renderAll();
        await deliver(result, mine);
      });
    }
    renderCountdowns();
    return true;
  });

  // ---- Hard cases ----
  /** Both players connected, a live trade open with both offers made, only Brume ready. */
  function scenario(run: () => void) {
    const open = world.session;
    const ready = open?.offers.a && open.offers.b && !open.ready.a && open.ready.b && world.players.a.link === 'up' && world.players.b.link === 'up' && !queued;
    if (!ready) reset();
    run();
  }

  function doubleReady() {
    written = null;
    world.session!.ready.b = false;
    views.a.trade!.partnerReady = false;
    views.b.trade!.ownReady = false;
    renderAll();
    say(t.saidDouble);
    enqueue(async (mine) => {
      const message = { type: 'TradeSetReady', data: { ready: true } };
      // Both players, then a double click: three messages in flight together, treated one at a time under the lock.
      await Promise.all([fly('a', 'up', message.type, message.data), fly('b', 'up', message.type, message.data)]);
      for (const who of ['a', 'b', 'a'] as Who[]) {
        if (mine !== era) return;
        const result = send(world, who, message);
        settle(result);
        await deliver(result, mine);
      }
      if (mine === era) say(t.saidDoubleDone);
    });
  }

  function networkCut() {
    cutLink('b');
  }

  function forbidden() {
    say(t.saidForbidden);
    emit('a', 'TradeSelectOffer', { pokemon_uuid: team(world, 'b')[0].uuid });
  }

  function movedAway() {
    say(t.saidMoved);
    const offered = world.session!.offers.a!;
    enqueue(async (mine) => {
      const request = prepare(world, 'a', 'patch');
      request.path = `/pokemon/${offered}`;
      await fly('a', 'up', `PATCH /pokemon/${short(offered)}…`, request.body);
      if (mine !== era) return;
      const response = rest(world, 'a', 'patch', request);
      settle(response.trace);
      await fly('a', 'down', `HTTP ${response.status}`, response.body);
      if (!reducedMotion) await wait(300);
    });
    emit('a', 'TradeSetReady', { ready: true }, () => say(t.saidMovedDone));
  }

  // ---- Clients ----
  function button(key: string, label: string, onclick: () => void, props: Record<string, unknown> = {}) {
    return h('button', { type: 'button', 'data-k': key, onclick, ...props }, label);
  }

  /** Re-renders without losing the keyboard focus. */
  function keepFocus(element: Element, render: () => void) {
    const active = document.activeElement as HTMLElement | null;
    const key = active && element.contains(active) ? active.dataset.k : undefined;
    render();
    if (key) (element.querySelector<HTMLElement>(`[data-k="${key}"]`) ?? element.querySelector<HTMLElement>('button:not(:disabled)'))?.focus();
  }

  function renderClient(who: Who) {
    const view = views[who];
    const player = world.players[who];
    const partner = other(who);
    const element = clients[who];
    const up = player.link === 'up';
    const off = !up;
    element.dataset.link = player.link;
    element.setAttribute('aria-label', `${t.client} ${player.name}`);

    keepFocus(element, () => {
      const body: (Node | false | null)[] = [];
      const row = (uuid: string) => [crest(uuid), h('span', { class: 'n' }, h('strong', null, species(uuid)), h('small', null, `${t.level} ${find(world, uuid)?.level ?? '?'}`))];

      if (player.link === 'closed') {
        body.push(h('p', { class: 'pb-empty' }, t.noSession), button('connect', t.connect, () => reconnect(who), { class: 'solid' }));
      } else if (view.trade) {
        const trade = view.trade;
        body.push(
          h('h4', null, t.tradeWith(name(partner))),
          h('ul', { class: 'pb-team' }, view.team.map((uuid) => h('li', null,
            h('button', { type: 'button', 'data-k': uuid, 'aria-pressed': String(trade.ownOffer === uuid), disabled: off, onclick: () => emit(who, 'TradeSelectOffer', { pokemon_uuid: uuid }) },
              row(uuid), h('em', null, trade.ownOffer === uuid ? t.offered : t.offer))))),
          h('div', { class: `pb-facing${trade.partnerReady ? ' ready' : ''}` },
            trade.partnerOffer && find(world, trade.partnerOffer) ? crest(trade.partnerOffer) : h('span', { class: 'hole' }),
            h('span', { class: 'n' }, h('strong', null, trade.partnerOffer ? species(trade.partnerOffer) : t.noOffer), h('small', null, trade.partnerReady ? t.isReady(name(partner)) : t.notReady(name(partner))))),
          h('div', { class: 'pb-actions' },
            button('ready', trade.ownReady ? t.unready : t.ready, () => emit(who, 'TradeSetReady', { ready: !trade.ownReady }), { class: trade.ownReady ? '' : 'solid', disabled: off }),
            button('leave', t.leave, () => emit(who, 'TradeLeave', {}, () => { views[who].trade = null; renderClient(who); }), { disabled: off })),
        );
      } else {
        if (view.invite) {
          body.push(h('h4', null, t.invites(name(partner))), h('div', { class: 'pb-actions' },
            button('accept', t.accept, () => emit(who, 'TradeInviteResponse', { invite_uuid: view.invite!.uuid, accept: true }), { class: 'solid', disabled: off }),
            button('decline', t.decline, () => emit(who, 'TradeInviteResponse', { invite_uuid: view.invite!.uuid, accept: false }, () => { views[who].invite = null; renderClient(who); }), { disabled: off })));
        }
        body.push(
          h('h4', null, t.team),
          h('ul', { class: 'pb-team' }, view.team.map((uuid) => {
            const out = view.ghosts.own === uuid;
            return h('li', null, h('button', { type: 'button', 'data-k': uuid, 'aria-pressed': String(out), disabled: off, onclick: () => (out ? emit(who, 'RecallGhost') : emit(who, 'SendOutGhost', { pokemon_uuid: uuid })) },
              row(uuid), h('em', null, out ? t.recall : t.sendOut)));
          })),
          h('div', { class: 'pb-actions' }, button('invite', view.invited ? t.invited : t.invite, () => emit(who, 'TradeInvite', { target_uuid: world.players[partner].uuid }), { class: 'solid', disabled: off || view.invited })),
        );
      }

      const notice = view.notice && t.notices[view.notice];
      element.replaceChildren(
        h('header', null,
          h('h3', null, player.name),
          h('span', { class: 'pb-link' }, t.link[player.link])),
        h('dl', { class: 'pb-ghosts' },
          h('div', null, h('dt', null, t.myGhost), h('dd', null, species(view.ghosts.own))),
          h('div', null, h('dt', null, t.theirGhost(name(partner))), h('dd', null, species(view.ghosts.partner)))),
        h('div', { class: 'pb-screen' }, body),
        h('p', { class: 'pb-notice' }, view.notice && /^(ERROR_|PARTNER_|Trade)/.test(view.notice) && h('code', null, view.notice), notice && h('span', null, notice)),
        h('footer', null,
          player.link === 'cut' ? button('restore', t.restore, () => reconnect(who), { class: 'solid' }) : button('cut', t.cut, () => cutLink(who), { disabled: !up }),
          button('close', t.close, () => closeLink(who), { disabled: player.link === 'closed' })),
      );
    });
    lanes[who].element.dataset.link = player.link;
    lanes[who].note.textContent = player.link === 'cut' ? t.laneCut : player.link === 'closed' ? t.laneClosed : '';
  }

  // ---- Server ----
  const countdowns: Partial<Record<Who, HTMLElement>> = {};
  function renderCountdowns() {
    for (const who of ['a', 'b'] as Who[]) {
      const node = countdowns[who];
      if (node && world.players[who].link === 'cut') node.textContent = t.expiry(expiresIn(world, who), SPEED);
    }
  }

  function renderServer() {
    const session = world.session;
    const trace = lastTrace;
    server.replaceChildren(
      h('h3', null, t.server),
      h('div', { class: 'pb-checks' },
        h('h4', null, t.rules),
        h('ul', null, (trace?.checks ?? []).slice(-4).map((c) => h('li', { class: c.ok ? 'ok' : 'ko' }, icon(c.ok), h('span', null, t.rule[c.rule]), h('b', null, c.ok ? t.yes : t.no)))),
        !trace?.checks.length && h('p', { class: 'pb-muted' }, t.noRule),
      ),
      h('div', { class: 'pb-memory' },
        h('h4', null, t.memory),
        h('table', null,
          h('thead', null, h('tr', null, h('td', null), (['a', 'b'] as Who[]).map((w) => h('th', { scope: 'col' }, name(w))))),
          h('tbody', null,
            h('tr', null, h('th', { scope: 'row' }, t.presence), (['a', 'b'] as Who[]).map((w) => h('td', null, world.presence[w] ? t.here : t.gone))),
            h('tr', null, h('th', { scope: 'row' }, t.ghost), (['a', 'b'] as Who[]).map((w) => h('td', null, species(world.presence[w]?.ghost ?? null)))),
            h('tr', null, h('th', { scope: 'row' }, t.offerRow), (['a', 'b'] as Who[]).map((w) => h('td', null, species(session?.offers[w] ?? null)))),
            h('tr', null, h('th', { scope: 'row' }, t.readyRow), (['a', 'b'] as Who[]).map((w) => h('td', { class: session?.ready[w] ? 'on' : '' }, session ? (session.ready[w] ? t.yes : t.no) : '—'))))),
        h('p', { class: 'pb-muted' }, session ? t.sessionOpen(short(session.uuid)) : t.noTrade),
        (['a', 'b'] as Who[]).filter((w) => world.players[w].link === 'cut').map((w) => h('p', { class: 'pb-expiry' }, `${name(w)} : `, (countdowns[w] = h('span')))),
      ),
      h('p', { class: `pb-tx ${written?.kind ?? ''}` }, written?.kind === 'commit' ? t.commit(written.rows) : written?.kind === 'rollback' ? t.rollback : t.noTx),
    );
    renderCountdowns();
  }

  // ---- Drawer ----
  function show(id: Tab) {
    tab = id;
    renderPanel();
    if (window.matchMedia('(max-width: 60rem)').matches) panel.scrollIntoView({ block: 'nearest', behavior: reducedMotion ? 'auto' : 'smooth' });
  }

  function table(title: string, columns: string[], rows: { id: string; cells: (string | number | null)[] }[]) {
    return h('div', { class: 'pb-table', tabindex: 0, role: 'group', 'aria-label': title }, h('h4', null, h('code', null, title)),
      h('table', null,
        h('thead', null, h('tr', null, columns.map((c) => h('th', { scope: 'col' }, c)))),
        h('tbody', null, rows.map((r) => h('tr', { class: lastRows.has(r.id) ? 'hit' : '' }, r.cells.map((c) => h('td', null, c === null ? h('span', { class: 'null' }, 'null') : String(c))))),
          !rows.length && h('tr', null, h('td', { colspan: columns.length, class: 'null' }, t.noRow)))));
  }

  function renderPanel() {
    for (const b of tabs.children as HTMLCollectionOf<HTMLElement>) b.setAttribute('aria-selected', String(b.dataset.tab === tab));
    panel.dataset.tab = tab;
    keepFocus(panel, () => {
      if (tab === 'db') {
        panel.replaceChildren(
          table('pokemon', ['uuid', 'species', 'owner', 'team_slot', 'box_id', 'box_slot'],
            world.pokemon.map((p) => ({ id: p.uuid, cells: [short(p.uuid), p.species, name(p.owner), p.teamSlot, p.boxId, p.boxSlot] }))),
          h('div', null,
            table('trades', ['uuid', 'offered', 'requested', 'status'],
              world.trades.map((x) => ({ id: x.uuid, cells: [short(x.uuid), `${name(x.initiator)} : ${short(x.offered)}`, `${name(x.recipient)} : ${short(x.requested)}`, x.status] }))),
            table('idempotency_keys', ['request_uuid', 'endpoint'], world.keys.map((k) => ({ id: k.requestUuid, cells: [short(k.requestUuid), k.endpoint] })))),
        );
      } else if (tab === 'log') {
        panel.replaceChildren(h('ol', { class: 'pb-log' }, [...journal].reverse().map((m) => h('li', null,
          h('span', { class: 'way' }, m.way === 'up' ? `${name(m.who)} → ${t.serverShort}` : `${t.serverShort} → ${name(m.who)}`),
          h('code', { class: 'type' }, m.name),
          h('code', { class: 'data' }, m.data === null ? '' : JSON.stringify(m.data)),
          m.lost && h('b', null, t.lost)))));
      } else {
        renderApi();
      }
    });
  }

  function renderApi() {
    const request = prepare(world, api.who, api.route, api.foreign);
    const pick = (next: Partial<typeof api>) => {
      Object.assign(api, next, { answer: null });
      renderPanel();
    };
    panel.replaceChildren(
      h('ul', { class: 'pb-routes', 'aria-label': t.routes }, ROUTES.map((r) => h('li', null,
        h('button', { type: 'button', 'data-k': `r-${r.id}`, 'aria-pressed': String(r.id === api.route), onclick: () => pick({ route: r.id }) }, h('b', null, r.method), h('code', null, r.path))))),
      h('div', { class: 'pb-try' },
        h('div', { class: 'pb-as' },
          h('div', { class: 'pb-switch', role: 'group', 'aria-label': t.as }, (['a', 'b'] as Who[]).map((w) => button(`as-${w}`, name(w), () => pick({ who: w }), { 'aria-pressed': String(api.who === w) }))),
          h('label', null, h('input', { type: 'checkbox', 'data-k': 'foreign', checked: api.foreign, onchange: (e: Event) => pick({ foreign: (e.target as HTMLInputElement).checked }) }), t.foreign),
          button('send', t.send, () => call(api.who, api.route, api.foreign), { class: 'solid', disabled: world.players[api.who].link !== 'up' })),
        h('pre', { tabindex: 0, 'aria-label': t.request }, `${request.method} ${request.path}${request.body ? `\n${JSON.stringify(request.body, null, 1)}` : ''}`),
        h('pre', { tabindex: 0, class: api.answer ? (api.answer.status < 300 ? 'ok' : 'ko') : 'idle', 'aria-label': t.response }, api.answer ? `HTTP ${api.answer.status}\n${api.answer.body === null ? '' : JSON.stringify(api.answer.body, null, 1)}` : t.waiting),
        h('p', { class: 'pb-muted' }, t.apiNote(ROUTES.length)),
      ),
    );
  }

  function renderAll() {
    renderClient('a');
    renderClient('b');
    renderServer();
    renderPanel();
    for (const who of ['a', 'b'] as Who[]) {
      if (!lanes[who].up.childElementCount) stillChip(who, 'up');
      if (!lanes[who].down.childElementCount) stillChip(who, 'down');
    }
  }

  reset();
  status.textContent = t.intro;
}
