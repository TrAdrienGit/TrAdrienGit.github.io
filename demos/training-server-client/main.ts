import './style.css';
import type { DemoContext } from '../_kit/types';
import { announce, h } from '../_kit/dom';
import { random } from '../_kit/random';
import { loop } from '../_kit/time';
import { bytes, repr, SIZE, Sim, type Client, type Line, type Message } from './sim';
import { TEXT } from './text';

const TRAVEL = 480;
/** Seconds between two requests of the listener (time.sleep(0.5)) and two cells of the Filler thread. */
const POLL = 0.5;
const FILL = 2;
const MAX_CLIENTS = 3;
const COMMANDS = ['/ping', '/display', '/broadcast salut', '/dig 1 3', '/fill 0 4', 'bonjour', '/t_start', '/t_stop', '/disconnect'];

export default function mount({ root, lang, reducedMotion }: DemoContext) {
  const t = TEXT[lang];
  const sim = new Sim();
  const chance = random(12800);
  let listener = sim.open(true)!;
  const travel = reducedMotion ? 0 : TRAVEL;
  let carried = 0;
  let showPolls = false;

  const consoleBox = h('pre', { class: 'ts-out', tabindex: 0, 'aria-label': t.serverOutput });
  const state = h('p', { class: 'ts-state' });
  const restart = h('button', { type: 'button', class: 'ts-primary', onclick: () => { sim.start(); announce(t.restarted); render(); } }, t.restart);
  const wireLog = h('ol', { class: 'ts-log', tabindex: 0, 'aria-label': t.wire });
  const total = h('span');
  const polls = h('input', { type: 'checkbox', onchange: () => { showPolls = polls.checked; wireLog.querySelectorAll<HTMLElement>('.poll').forEach((li) => (li.hidden = !showPolls)); } });
  const open = h('button', { type: 'button', onclick: add }, h('span', { 'aria-hidden': 'true' }, '+ '), t.open);
  const row = h('div', { class: 'ts-clients' });
  const windows = new Map<number, ReturnType<typeof clientWindow>>();

  root.append(h('div', { class: 'ts' },
    h('section', { class: 'ts-window ts-server' },
      h('header', null, h('h1', null, 'python server.py'), state),
      consoleBox,
      restart,
    ),
    h('section', { class: 'ts-window ts-wirelog' },
      h('header', null, h('h2', null, t.wire), total),
      wireLog,
      h('label', null, polls, t.polls),
    ),
    row,
  ));

  const slot = h('div', { class: 'ts-col ts-add' }, h('div', { class: 'ts-wire' }), open);

  function add() {
    if (sim.clients.filter((c) => !c.listener).length >= MAX_CLIENTS) return;
    const client = sim.open();
    if (!client) return;
    render();
    windows.get(client.id)?.input.focus({ preventScroll: true });
  }

  function clientWindow(client: Client) {
    const wire = h('div', { class: 'ts-wire', 'aria-hidden': 'true' });
    const out = h('pre', { class: 'ts-out', tabindex: 0, 'aria-label': client.listener ? '' : t.output(client.number) });
    const input = h('input', { 'aria-label': t.message(client.number), autocomplete: 'off', spellcheck: 'false', autocapitalize: 'off', maxlength: 80, placeholder: '/ping' });
    const send = h('button', { type: 'submit' }, t.send);
    const chips = h('div', { class: 'ts-chips' }, COMMANDS.map((c) => h('button', { type: 'button', onclick: () => type(client.id, c) }, c)));
    const buffer = h('p', { class: 'ts-buffer' });
    const note = h('p', { class: 'ts-note' });
    const close = h('button', { type: 'button', class: 'ts-close', 'aria-label': t.close(client.number), onclick: () => { sim.remove(client.id); render(); open.focus(); } }, '×');
    const cells = Array.from({ length: SIZE * SIZE }, () => h('i'));
    const grid = h('div', { class: 'ts-grid', role: 'img' }, cells);
    const again = h('button', { type: 'button', class: 'ts-primary', hidden: true, onclick: reopen }, t.again);
    const element = client.listener
      ? h('div', { class: 'ts-col' }, wire, h('section', { class: 'ts-window ts-listener' },
          h('header', null, h('h2', null, 'client_listner.py')),
          grid,
          h('p', { class: 'ts-note' }, t.listener),
          note,
          again))
      : h('div', { class: 'ts-col' }, wire, h('section', { class: 'ts-window' },
          h('header', null, h('h2', null, t.client(client.number)), close),
          out,
          h('form', { onsubmit: (e: Event) => { e.preventDefault(); type(client.id, input.value); input.value = ''; } }, h('span', { 'aria-hidden': 'true' }, '>'), input, send),
          chips,
          buffer,
          note));
    return { element, wire, out, input, send, chips, buffer, note, cells, grid, again, seen: 0 };
  }

  function type(id: number, text: string) {
    const client = sim.client(id);
    if (!client || client.state !== 'ready') return;
    carry(sim.type(id, text));
    if (reducedMotion) poll();
    render();
  }

  function poll() {
    if (!listener.closed) carry(sim.type(listener.id, 'get_map_update'), reducedMotion);
  }

  /** The pygame window stays frozen once its connection is closed: it has to be run again. */
  function reopen() {
    if (!sim.running) return;
    sim.remove(listener.id);
    listener = sim.open(true)!;
    if (reducedMotion) poll();
    render();
  }

  /** Carries each message along the wire, then hands it to its receiver. */
  function carry(messages: Message[], quiet = false) {
    for (const message of messages) {
      const id = message.to === 'server' ? (message.from as number) : message.to;
      const view = windows.get(id);
      const poll = sim.client(id)?.listener ?? false;
      record(message, id, poll);
      const arrive = () => {
        const before = sim.client(id)?.state;
        carry(sim.arrive(message), quiet);
        const client = sim.client(id);
        if (!quiet && client && !client.listener && before === 'waiting' && client.state !== 'waiting') announce(`${t.client(client.number)} : ${client.lines.at(-1)?.text.slice(0, 120)}`);
        render();
      };
      if (!travel || quiet || !view) {
        arrive();
        continue;
      }
      const down = message.to !== 'server';
      const packet = h('span', { class: `ts-packet${down ? ' down' : ''}${poll ? ' poll' : ''}` }, message.data === null ? t.fin : `${bytes(message.data)} ${t.octets}`);
      view.wire.append(packet);
      const ends = down ? ['0%', '100%'] : ['100%', '0%'];
      packet.animate([{ top: ends[0], translate: '-50% 0' }, { top: ends[1], translate: '-50% -100%' }], { duration: travel, easing: 'linear', fill: 'forwards' }).onfinish = () => {
        packet.remove();
        arrive();
      };
    }
  }

  function record(message: Message, id: number, poll: boolean) {
    const length = message.data === null ? 0 : bytes(message.data);
    carried += length;
    const name = poll ? 'listner' : t.client(sim.client(id)?.number ?? 0);
    const li = h('li', { class: poll ? 'poll' : '' },
      h('span', null, message.to === 'server' ? `${name} → ${t.server}` : `${t.server} → ${name}`),
      h('b', null, message.data === null ? t.fin : `${length} ${t.octets}`),
      h('code', null, message.data === null ? t.finDetail : repr(message.data, 34)));
    li.hidden = poll && !showPolls;
    wireLog.prepend(li);
    // Polls are kept apart so that they never push the visitor's own messages out of the list.
    const same = wireLog.querySelectorAll(poll ? '.poll' : 'li:not(.poll)');
    if (same.length > 30) same[same.length - 1].remove();
  }

  /** The answer to /display is laid out in columns of 20 characters: kept as a table, so that it never wraps. */
  function outputLine(line: Line) {
    const words = line.text.trim().split(/\s+/);
    if (line.kind === 'in' && words.length === SIZE * SIZE && words.every((w) => w === 'Grass' || w === 'Void' || w === 'Ungenerated')) {
      return h('span', { class: 'ts-table' }, words.map((w) => h('span', null, w)));
    }
    return h('span', { class: line.kind }, `${line.text}\n`);
  }

  function scrollDown(box: HTMLElement) {
    box.scrollTop = box.scrollHeight;
  }

  function render() {
    state.textContent = sim.running ? t.listening : t.stopped;
    restart.hidden = sim.running;
    const printed = sim.console.slice(-60).join('\n');
    if (consoleBox.textContent !== printed) {
      consoleBox.textContent = printed;
      scrollDown(consoleBox);
    }
    total.textContent = t.total(carried);
    const others = sim.clients.filter((c) => !c.listener);
    open.disabled = !sim.running || others.length >= MAX_CLIENTS;

    for (const [id, view] of windows) if (!sim.client(id)) (view.element.remove(), windows.delete(id));
    const ordered = [...others, listener];
    for (const client of ordered) if (!windows.has(client.id)) windows.set(client.id, clientWindow(client));
    const wanted = [...others.map((c) => windows.get(c.id)!.element), ...(others.length < MAX_CLIENTS ? [slot] : []), windows.get(listener.id)!.element];
    if (others.length >= MAX_CLIENTS) slot.remove();
    wanted.forEach((element, i) => {
      if (row.children[i] !== element) row.insertBefore(element, row.children[i] ?? null);
    });
    row.dataset.count = String(wanted.length);

    for (const client of ordered) {
      const view = windows.get(client.id)!;
      if (client.listener) {
        // The window reads "row/column" the other way round in its loop: the first number of a key is the row.
        client.map.forEach((value, i) => view.cells[i].classList.toggle('grass', value === 'Grass'));
        view.grid.setAttribute('aria-label', t.grid(client.map.filter((v) => v === 'Grass').length, client.map.length));
        view.note.textContent = client.closed ? t.frozen : '';
        view.again.hidden = !client.closed || !sim.running;
        continue;
      }
      if (view.seen !== client.lines.length) {
        view.seen = client.lines.length;
        view.out.replaceChildren(...client.lines.slice(-30).map(outputLine));
        scrollDown(view.out);
      }
      const ready = client.state === 'ready';
      view.input.disabled = view.send.disabled = !ready;
      for (const chip of view.chips.children as HTMLCollectionOf<HTMLButtonElement>) chip.disabled = !ready;
      view.buffer.textContent = client.buffer ? `${t.buffer} ${bytes(client.buffer)} ${t.octets} ${repr(client.buffer, 22)}` : `${t.buffer} ${t.empty}`;
      view.buffer.classList.toggle('full', !!client.buffer);
      view.note.textContent =
        client.state === 'waiting' ? (client.sent.includes('/') ? t.waiting : t.silent)
        : client.state === 'left' ? t.left
        : client.state === 'crashed' ? t.crashed
        : client.state === 'cut' ? t.cut
        : client.note === 'stale' ? t.stale
        : '';
    }
  }

  // Start with two windows that have already talked to the server.
  for (const command of ['/ping', '/display']) {
    const client = sim.open()!;
    render();
    const first = sim.type(client.id, command);
    for (const message of first) (record(message, client.id, false), sim.arrive(message).forEach((m) => (record(m, client.id, false), sim.arrive(m))));
  }
  render();

  // client_listner.py asks for the map twice a second, client.py never does it by itself. With reduced motion
  // the request is only made after a command of the visitor.
  let since = 0;
  let filled = 0;
  loop(root, (seconds) => {
    since += seconds;
    filled += seconds;
    if (!reducedMotion && since >= POLL) {
      since = 0;
      poll();
    }
    if (filled >= FILL) {
      filled = 0;
      if (sim.filling) {
        sim.fillOne(chance.next);
        if (reducedMotion) poll();
        render();
      }
    }
  });
}
