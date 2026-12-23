import { h } from '../_kit/dom';
import { card } from './card';
import { creatureArt } from './creatures';
import { partnerTeam, TEAM_SIZE, type Creature } from './data';
import { at, displayName } from './rules';
import { OWN_NAME, PARTNER_NAME } from './text';
import { exchange, handle, openSession, type Message, type Session, type Side } from './trade';
import { button, confirmBox, icon, say, type App, type Screen } from './ui';

export function tradeScreen(app: App): Screen {
  const { t, lang } = app;
  let partner = partnerTeam();
  let session: Session = openSession();
  let timers: number[] = [];
  /** The first time the player gets ready, the partner changes their offer: both agreements fall. */
  let hesitated = false;

  const name = (c: Creature) => displayName(c, lang);
  const own = () => app.list.filter((c) => 'team' in c.place);
  const teams = (): Record<Side, readonly Creature[]> => ({ own: own(), partner });
  const later = (ms: number, run: () => void) => timers.push(window.setTimeout(run, ms));
  const offered = (side: Side) => teams()[side].find((c) => c.uuid === session.offers[side]);

  const rail = (side: Side) => Array.from({ length: TEAM_SIZE }, (_, i) => {
    const slot = h(side === 'own' ? 'button' : 'div', side === 'own' ? { type: 'button', class: 'slot', onclick: () => choose(i) } : { class: 'slot', role: 'img' });
    return slot;
  });
  const rails = { own: rail('own'), partner: rail('partner') };
  const cards = { own: h('div', { class: 'cardbox' }), partner: h('div', { class: 'cardbox' }) };
  const marks = { own: h('span', { class: 'ready' }), partner: h('span', { class: 'ready' }) };
  const status = h('p', { class: 'msg' });
  const main = h('button', { type: 'button', class: 'go', onclick: toggle });
  const veil = h('div', { class: 'veil', hidden: true });

  const element = h('section', { class: 'window trade' },
    h('header', { class: 'bar' }, h('div', { class: 'plate' }, h('h2', null, OWN_NAME), marks.own), main, h('div', { class: 'plate right' }, marks.partner, h('h2', null, PARTNER_NAME))),
    h('div', { class: 'body' },
      h('section', { class: 'team', 'aria-label': t.railOwn }, h('h3', null, t.team), h('div', null, rails.own)),
      cards.own,
      cards.partner,
      h('section', { class: 'team other', 'aria-label': t.railPartner(PARTNER_NAME) }, h('h3', null, PARTNER_NAME), h('div', null, rails.partner))),
    h('footer', { class: 'bar' }, status, button(t.quit, () => confirmBox(app, t.quitTitle, t.quitText, t.quit, t.cancel, () => { send('own', { type: 'TradeLeave' }); app.go('pc'); }), { class: 'danger' })),
    veil);

  function send(from: Side, message: Message) {
    const { type, ...data } = message;
    if (from === 'own') app.log(true, type, 'pokemon' in data ? JSON.stringify({ pokemon_uuid: data.pokemon }) : JSON.stringify(data));
    const reply = handle(session, teams(), from, message);
    session = reply.session;
    app.log(false, reply.event, reply.error ?? (reply.event === 'TradeSessionUpdate' ? JSON.stringify({ own_ready: session.ready.own, partner_ready: session.ready.partner }) : ''));
    render();
    if (reply.event === 'TradeSessionCompleted') complete();
  }

  function render() {
    for (const side of ['own', 'partner'] as const) {
      rails[side].forEach((slot, i) => {
        const c = at(teams()[side], { team: i + 1 });
        const chosen = !!c && c.uuid === session.offers[side];
        slot.classList.toggle('selected', chosen);
        slot.classList.toggle('vacant', !c);
        slot.replaceChildren(...(c ? [h('span', { class: 'lv' }, t.lv(c.level)), h('span', { class: 'model' }, creatureArt(c.species, c.shiny)), h('span', { class: 'nm' }, name(c))] : []));
        slot.setAttribute('aria-label', c ? (side === 'own' ? t.offer(name(c)) : name(c)) : t.empty);
        if (side === 'own') slot.setAttribute('aria-pressed', String(chosen));
      });
      cards[side].replaceChildren(card(offered(side), t, lang));
      marks[side].replaceChildren(...(session.ready[side] ? [icon('check'), t.ready] : []));
    }
    main.replaceChildren(icon(session.ready.own ? 'check' : 'swap'), h('span', null, session.ready.own ? t.ready : t.tradeButton));
    main.setAttribute('aria-pressed', String(session.ready.own));
    main.disabled = !session.offers.own || !session.offers.partner || session.phase !== 'active';
  }

  function note() {
    if (!session.offers.own) return t.choose;
    if (!session.offers.partner) return t.waitingOffer(PARTNER_NAME);
    if (session.ready.partner) return t.partnerReady(PARTNER_NAME);
    return session.ready.own ? t.waiting(PARTNER_NAME) : t.tradeHint;
  }

  function choose(index: number) {
    const c = at(own(), { team: index + 1 });
    if (!c || c.uuid === session.offers.own || session.phase !== 'active') return;
    timers.forEach(clearTimeout);
    send('own', { type: 'TradeSelectOffer', pokemon: c.uuid });
    say(status, note());
    if (!session.offers.partner) later(700, () => partnerOffers(0));
  }

  function partnerOffers(index: number) {
    send('partner', { type: 'TradeSelectOffer', pokemon: partner[index].uuid });
    say(status, note());
  }

  function toggle() {
    timers.forEach(clearTimeout);
    send('own', { type: 'TradeSetReady', ready: !session.ready.own });
    if (session.phase !== 'active') return;
    say(status, note());
    if (!session.ready.own) return;
    later(1100, () => {
      if (!hesitated) {
        hesitated = true;
        partnerOffers((partner.findIndex((c) => c.uuid === session.offers.partner) + 1) % partner.length);
        say(status, t.changed(PARTNER_NAME), 'bad');
      } else {
        send('partner', { type: 'TradeSetReady', ready: true });
      }
    });
  }

  function complete() {
    const swapped = exchange(own(), partner, session);
    const [given, received] = [name(swapped.given), name(swapped.received)];
    // Both sides change in one operation, as in the backend's transaction.
    app.list = [...app.list.filter((c) => !('team' in c.place)), ...swapped.own];
    partner = swapped.partner;
    app.selected = swapped.received.uuid;
    const orb = (c: Creature, cls: string) => h('div', { class: `orb ${cls}` }, creatureArt(c.species, c.shiny));
    const title = h('h2', null, t.inProgress);
    const text = h('p', null, t.inProgressText(given, received));
    veil.replaceChildren(h('div', { class: 'transfer', role: 'status' }, title, h('div', { class: 'lane' }, orb(swapped.given, 'out'), orb(swapped.received, 'back')), text));
    veil.hidden = false;
    say(status, t.inProgressText(given, received));
    later(app.still ? 0 : 1700, () => {
      title.textContent = t.done;
      text.textContent = t.doneText(given, received);
      veil.classList.add('done');
      say(status, t.doneText(given, received), 'good');
    });
    later(app.still ? 2000 : 3600, () => app.go('pc'));
  }

  return {
    element,
    show() {
      session = openSession();
      veil.hidden = true;
      veil.classList.remove('done');
      app.log(false, 'TradeSessionStarted', JSON.stringify({ partner_name: PARTNER_NAME }));
      render();
      const first = own()[0];
      if (first) send('own', { type: 'TradeSelectOffer', pokemon: first.uuid });
      say(status, note());
      later(600, () => partnerOffers(0));
    },
    hide() {
      timers.forEach(clearTimeout);
      timers = [];
    },
  };
}
