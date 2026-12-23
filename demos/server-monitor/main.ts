import './style.css';
import type { DemoContext } from '../_kit/types';
import { announce, h, s } from '../_kit/dom';
import { loop } from '../_kit/time';
import { request, ROUTE } from './api';
import { chart } from './chart';
import { files } from './files';
import { alerts, stats, tempLevel, unitState, unitSummary, usageLevel, type Alert, type Level } from './rules';
import { CORES, machine, RAM_TOTAL, VRAM_TOTAL, WINDOW, type LogKind, type StackId } from './sim';
import { TEXT } from './text';

type Tab = 'tasks' | 'services' | 'files';
type SortKey = 'pid' | 'name' | 'cpu' | 'rss';
const METRICS = ['cpu', 'ram', 'vram', 'temp'] as const;
const LOGS: LogKind[] = ['kernel', 'system', 'mce', 'oom', 'throttling', 'boots'];
const PERIODS = [6, 24, 168, 720] as const;

/** Text of an element, written only when it changes. */
const set = (el: Element, text: string) => {
  if (el.textContent !== text) el.textContent = text;
};

export default function mount({ root, lang, reducedMotion }: DemoContext) {
  const t = TEXT[lang];
  const locale = lang === 'fr' ? 'fr-FR' : 'en-GB';
  const number = (v: number, digits = 0) => v.toLocaleString(locale, { minimumFractionDigits: digits, maximumFractionDigits: digits });
  const percent = (v: number) => `${number(v)}${lang === 'fr' ? '\u00a0' : ''}%`;
  const degrees = (v: number) => `${number(v)}\u00a0°C`;
  const clock = (ms: number) => new Date(ms).toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' });

  const server = machine(7, Date.now() - WINDOW * 1000);
  let tab: Tab = 'tasks';
  let hours: number = 24;
  let sort: SortKey = 'cpu';
  /** Control waiting for a second click before it acts. */
  let armed = '';
  let disarm = 0;
  let asked: 'reboot' | 'poweroff' | null = null;
  let spoken = '';

  function call(url: string) {
    const reply = request(server, 'POST', url);
    set(sent, `POST ${url} → ${reply.status}`);
    set(guard, t.guard);
    render();
  }

  /** Runs `action` at once, or after a second click when `ask` is set. */
  function act(key: string, ask: boolean, action: () => void) {
    clearTimeout(disarm);
    if (ask && armed !== key) {
      armed = key;
      disarm = window.setTimeout(() => {
        armed = '';
        render();
      }, 4000);
      return render();
    }
    armed = '';
    action();
  }

  // Header
  const uptime = h('p', { class: 'uptime' });
  const nav = h('nav', { 'aria-label': t.sections }, (['tasks', 'services', 'files'] as const).map((id) => h('button', { type: 'button', 'data-tab': id, onclick: () => show(id) }, t.tabs[id])));
  const header = h('header', { class: 'head' }, h('h2', null, t.host), nav, uptime);

  // Alert strip
  const count = h('strong');
  const alertList = h('ul');
  const strip = h('section', { class: 'alerts' }, count, alertList);
  let alertKey = '';

  // Live measures
  const live = METRICS.map((metric) => {
    const value = h('strong', { class: 'value' });
    const level = h('span', { class: 'level' });
    const meta = h('p', { class: 'note' });
    const plot = chart({ label: `${t[metric]}, ${t.minute}`, format: metric === 'temp' ? degrees : percent, when: (i, n) => t.ago(n - 1 - i), height: 104 });
    const element = h('section', { class: 'panel measure' }, h('h3', null, t[metric]), h('p', { class: 'now' }, value, level), meta, plot.element);
    return { metric, value, level, meta, plot, element };
  });

  // Stacks: the services that the original turns on and off.
  const stackRows = server.stacks.map((stack) => {
    const state = h('span', { class: 'state' });
    const note = h('p', { class: 'note' });
    const bar = h('span', { class: 'meter', hidden: true }, h('span'));
    const button = h('button', {
      type: 'button',
      onclick: () => {
        const off = stack.state === 'inactive';
        act(stack.id, !off && stack.permanent, () => call(`api/${ROUTE[stack.id]}/${off ? 'start' : 'stop'}`));
      },
    });
    const element = h('li', null, h('div', null, h('strong', null, t.stack[stack.id]), state), button, note, bar);
    return { stack, state, note, bar, button, element };
  });
  const stacks = h('section', { class: 'panel stacks' }, h('h3', null, t.stacks), h('p', { class: 'note' }, t.stacksHint), h('ul', null, stackRows.map((r) => r.element)));

  // History
  const periods = h('div', { class: 'switch', role: 'group', 'aria-label': t.period },
    PERIODS.map((p) => h('button', { type: 'button', 'data-hours': p, onclick: () => { hours = p; history(); } }, t.periods[p])));
  let past = server.pastReadings(hours);
  const whenPast = (i: number) =>
    i === 0 ? t.back(t.periods[hours as 24]) : i === past.length - 1 ? t.ago(0) : new Date(past[i].at).toLocaleString(locale, { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
  const tempSum = h('p', { class: 'note' });
  const tempChart = chart({ label: t.tempHistory, format: degrees, when: whenPast, height: 150 });
  const batSum = h('p', { class: 'note' });
  const batChart = chart({ label: t.battery, format: percent, when: whenPast, height: 96 });
  const past_ = h('section', { class: 'panel past' },
    h('div', { class: 'title' }, h('h3', null, t.history), periods),
    h('h4', null, t.tempHistory), h('div', { class: 'legend' }, h('span', { class: 'main' }, t.avg), h('span', { class: 'second' }, t.max), tempSum), tempChart.element,
    h('h4', null, t.battery), batSum, batChart.element);

  function history() {
    past = server.pastReadings(hours);
    const avg = past.map((p) => p.avg);
    const max = past.map((p) => p.max);
    tempChart.show([{ name: t.max, tone: 'second', values: max }, { name: t.avg, tone: 'main', values: avg }], { min: 30, max: Math.max(80, Math.ceil(stats(max).max / 10) * 10) });
    const battery = past.map((p) => p.battery);
    batChart.show([{ name: t.battery, tone: 'main', values: battery }]);
    set(tempSum, t.summaryTemp(degrees(stats(avg).average), degrees(stats(max).max)));
    set(batSum, t.summaryBattery(percent(stats(battery).average), percent(stats(battery).min)));
    for (const b of periods.children as HTMLCollectionOf<HTMLElement>) b.setAttribute('aria-pressed', String(Number(b.dataset.hours) === hours));
  }

  // Disks, wake-up and power
  const disks = server.disks().map((d) => {
    const share = (d.used / d.total) * 100;
    return h('li', null, h('p', null, h('strong', null, d.mount), h('small', null, `${d.device}, ${d.fstype}`)),
      h('span', { class: `meter ${usageLevel(share)}` }, h('span', { style: `width:${share}%` })),
      h('small', null, `${number(d.used)} / ${number(d.total)}\u00a0${t.gb}, ${percent(share)}, ${t.free(`${number(d.total - d.used)}\u00a0${t.gb}`)}`));
  });
  const autowake = h('p', { class: 'note' });
  const typed = h('input', { autocomplete: 'off', spellcheck: 'false' });
  const typeNote = h('label', null);
  const refused = h('p', { class: 'note bad', role: 'alert' });
  const confirmForm = h('form', {
    class: 'confirm', hidden: true,
    onsubmit: (e: Event) => {
      e.preventDefault();
      if (!asked) return;
      if (typed.value.trim().toUpperCase() !== t.word[asked]) return set(refused, t.refused);
      const action = asked;
      ask(null);
      call(`api/power/${action}?confirm=${action}`);
    },
  }, typeNote, typed, h('button', { type: 'submit', class: 'danger' }, t.validate), h('button', { type: 'button', onclick: () => ask(null) }, t.cancel), refused);
  typed.id = 'sm-word';
  typeNote.setAttribute('for', 'sm-word');
  const powerButtons = h('div', { class: 'buttons' }, h('button', { type: 'button', onclick: () => ask('reboot') }, t.reboot), h('button', { type: 'button', class: 'danger', onclick: () => ask('poweroff') }, t.shutdown));
  const side = h('section', { class: 'panel side' }, h('h3', null, t.disks), h('ul', { class: 'disks' }, disks), h('h3', null, t.autowake), autowake, h('h3', null, t.power), powerButtons, confirmForm);

  function ask(action: typeof asked) {
    asked = action;
    confirmForm.hidden = !action;
    typed.value = '';
    set(refused, '');
    if (action) {
      set(typeNote, t.type(t.word[action]));
      typed.focus();
    }
  }

  // Processes, journals, sensors
  const procBody = h('tbody');
  const sortable = (key: SortKey, label: string, cls?: string) => h('th', { class: cls, 'data-key': key }, h('button', { type: 'button', onclick: () => { sort = key; render(); } }, label));
  const procHead = h('tr', null, sortable('pid', t.pid, 'num wide'), sortable('name', t.name), h('th', { class: 'wide' }, t.user), sortable('cpu', t.cpuCol, 'num'), sortable('rss', t.rss, 'num'), h('th', { class: 'wide' }, t.cmd));
  const processes = h('section', { class: 'panel procs' }, h('h3', null, t.processes), h('table', null, h('thead', null, procHead), procBody));

  const logs = LOGS.map((kind) => {
    const tally = h('span');
    const lines = h('pre', { tabindex: 0 });
    return { kind, tally, lines, element: h('details', null, h('summary', null, h('span', null, t.logs[kind]), tally), lines) };
  });
  const temps = h('tbody');
  const journals = h('section', { class: 'panel journals' }, h('h3', null, t.journals), logs.map((l) => l.element), h('p', { class: 'note' }, t.smart),
    h('h3', null, t.temps), h('table', null, temps));

  const tasksView = h('div', { class: 'tasks' }, h('div', { class: 'live' }, live.map((l) => l.element)), h('div', { class: 'middle' }, stacks, past_, side), h('div', { class: 'bottom' }, processes, journals));

  // Services tab
  const summaryUp = h('span');
  const summaryDown = h('span', { class: 'bad' });
  const unitRows = server.units.map((unit) => {
    const state = h('span', { class: 'state' });
    const since = h('td', { class: 'wide' });
    const memory = h('td', { class: 'num wide' });
    const button = h('button', {
      type: 'button',
      onclick: () => {
        const up = unit.active === 'active';
        act(unit.unit, up, () => call(`api/services/${up ? 'restart' : 'start'}?unit=${unit.unit}`));
      },
    });
    const can = !unit.protected && !unit.timer;
    const element = h('tr', null,
      h('td', null, h('strong', null, unit.unit.replace(/\.(service|timer)$/, '')), h('small', null, t.unit[unit.unit])),
      h('td', null, state), since, memory,
      h('td', { class: 'act' }, can ? button : h('small', null, unit.protected ? t.protected : '')));
    return { unit, state, since, memory, button, element };
  });
  const groups = (['Carnet', 'data', 'net'] as const).map((group) =>
    h('section', { class: 'panel' }, h('h3', null, t.group[group]), h('table', { class: 'units' },
      h('thead', null, h('tr', null, h('th', null, t.service), h('th', null, t.status), h('th', { class: 'wide' }, t.since), h('th', { class: 'num wide' }, t.memory), h('th'))),
      h('tbody', null, unitRows.filter((r) => r.unit.group === group).map((r) => r.element)))));
  const servicesView = h('div', { class: 'services', hidden: true }, h('p', { class: 'summary' }, summaryUp, summaryDown), groups, h('p', { class: 'note' }, t.whitelist));

  const filesView = files(t, locale, reducedMotion);
  filesView.hidden = true;

  const sent = h('code', null, 'GET api/stats → 200');
  const guard = h('span');
  const footer = h('footer', { class: 'requests' }, h('span', null, t.requests), sent, guard);

  root.append(h('div', { class: 'sm' }, header, strip, tasksView, servicesView, filesView, footer));

  function show(next: Tab) {
    tab = next;
    tasksView.hidden = tab !== 'tasks';
    servicesView.hidden = tab !== 'services';
    filesView.hidden = tab !== 'files';
    render();
  }

  const stackName = (id: string) => (id in t.stack ? t.stack[id as StackId] : id.replace(/\.(service|timer)$/, ''));

  function alertText(a: Alert) {
    if (a.kind === 'service') {
      const unit = server.units.find((u) => u.unit === a.id);
      return unit?.active === 'failed' ? t.failed(stackName(a.id)) : t.offline(stackName(a.id));
    }
    const value = a.kind === 'temp' ? degrees(a.value) : percent(a.value);
    return `${t.high[a.kind]}${a.kind === 'disk' ? ` ${a.id}` : ''}\u00a0: ${value}`;
  }

  function fix(id: string) {
    if (server.units.some((u) => u.unit === id)) return call(`api/services/start?unit=${id}`);
    call(`api/${ROUTE[id as StackId]}/start`);
  }

  function renderAlerts() {
    const s = server.latest();
    const list = server.power === 'on'
      ? alerts({
          cpu: s.cpu, ram: s.ram, vram: s.vram, temp: s.temp, units: server.units,
          disks: server.disks().map((d) => ({ mount: d.mount, percent: (d.used / d.total) * 100 })),
          services: server.stacks.filter((x) => x.permanent),
        })
      : [];
    const down = server.power !== 'on';
    const level: Level = down ? 'bad' : (list[0]?.level ?? 'ok');
    strip.dataset.level = level;
    set(count, server.power === 'off' ? t.off : down ? t.rebooting : list.length ? t.count(list.length) : t.fine);
    const key = `${server.power}|${list.map((a) => a.id + a.level).join()}`;
    if (key !== alertKey) {
      alertKey = key;
      alertList.replaceChildren(...list.map((a) =>
        h('li', { class: a.level, 'data-id': a.id }, icon(a.level), h('span'), a.kind === 'service' && h('button', { type: 'button', onclick: () => fix(a.id) }, t.start))));
      if (server.power === 'off') alertList.append(h('li', null, h('button', { type: 'button', onclick: () => { server.wake(); render(); } }, t.wake)));
    }
    list.forEach((a, i) => set(alertList.children[i].querySelector('span')!, alertText(a)));
    // Only services and power are read out: measures move every second.
    const news = down ? count.textContent! : list.filter((a) => a.kind === 'service').map(alertText).join(', ') || t.fine;
    if (spoken && news !== spoken) announce(news);
    spoken = news;
  }

  function render() {
    const on = server.power === 'on';
    const s = server.latest();
    const up = server.uptime;
    set(uptime, on ? `${t.uptime(Math.floor(up / 86400), Math.floor((up % 86400) / 3600))}, ${t.load} ${number((s.cpu / 100) * CORES, 2)}` : server.power === 'off' ? t.off : t.rebooting);
    for (const b of nav.children as HTMLCollectionOf<HTMLElement>) b.setAttribute('aria-pressed', String(b.dataset.tab === tab));
    renderAlerts();

    for (const l of live) {
      const value = s[l.metric];
      const level = l.metric === 'temp' ? tempLevel(value) : usageLevel(value);
      set(l.value, !on ? '–' : l.metric === 'temp' ? degrees(value) : percent(value));
      l.element.dataset.level = level;
      set(l.level, level === 'ok' ? '' : t.levels[level]);
      set(l.meta, !on ? t.off : l.metric === 'cpu' ? `${t.cores(CORES)}, ${number(1.4 + s.cpu * 0.027, 1)} GHz`
        : l.metric === 'ram' ? `${number((value / 100) * RAM_TOTAL, 1)} / ${RAM_TOTAL}\u00a0${t.gb}, ${t.swap}`
        : l.metric === 'vram' ? `${number((value / 100) * VRAM_TOTAL, 1)} / ${VRAM_TOTAL}\u00a0${t.gb}, ${number(value * 1.6 + 14)} W`
        : `${t.max} ${degrees(stats(server.history.map((x) => x.temp)).max)}, ${t.minute}`);
      if (tab === 'tasks') l.plot.show([{ name: t[l.metric], tone: 'main', values: server.history.map((x) => x[l.metric]) }],
        l.metric === 'temp' ? { min: 20, max: 100, thresholds: [75, 90] } : { thresholds: [75, 90] });
    }

    for (const r of stackRows) {
      const { id, permanent } = r.stack;
      const state = on ? r.stack.state : 'inactive';
      set(r.state, permanent || state !== 'inactive' ? t.state[state] : t.off_);
      r.state.dataset.level = state === 'active' ? 'ok' : state === 'inactive' ? (permanent ? 'bad' : '') : 'warn';
      set(r.button, armed === id ? t.confirm : state === 'inactive' || state === 'deactivating' ? t.start : t.stop);
      r.button.setAttribute('aria-label', `${r.button.textContent} : ${t.stack[id]}`);
      r.button.disabled = !on || state === 'deactivating' || state === 'activating';
      const transcribing = id === 'transcribe' && state === 'active';
      const { progress, pending, done } = server.transcription;
      set(r.note, transcribing ? t.queue(Math.round(progress * 100), pending, done) : id === 'transcribe' && state === 'inactive' ? t.idle : id === 'images' && state === 'active' ? t.freed : '');
      r.note.hidden = !r.note.textContent;
      r.bar.hidden = !transcribing;
      (r.bar.firstChild as HTMLElement).style.width = `${progress * 100}%`;
    }

    const alarm = Date.now() + 20 * 60_000 - (server.now % 300) * 1000;
    set(autowake, server.power === 'off' ? t.disarmed : t.armed(clock(alarm)));
    for (const b of powerButtons.querySelectorAll('button')) b.disabled = !on;

    const list = server.processes().sort((a, b) => (sort === 'name' ? a.name.localeCompare(b.name) : sort === 'pid' ? a.pid - b.pid : b[sort] - a[sort]));
    for (const th of procHead.children as HTMLCollectionOf<HTMLElement>) {
      if (th.dataset.key) th.setAttribute('aria-sort', th.dataset.key === sort ? (sort === 'pid' || sort === 'name' ? 'ascending' : 'descending') : 'none');
    }
    procBody.replaceChildren(...list.map((p) =>
      h('tr', null, h('td', { class: 'num wide' }, p.pid), h('td', null, p.name), h('td', { class: 'wide' }, p.user), h('td', { class: 'num' }, number(p.cpu, 1)), h('td', { class: 'num' }, `${number(p.rss)}\u00a0${t.mb}`), h('td', { class: 'cmd wide' }, p.cmd))));

    for (const l of logs) {
      const entries = server.journal[l.kind];
      set(l.tally, entries.length ? t.lines(entries.length) : t.none);
      l.element.dataset.filled = String(entries.length > 0 && l.kind !== 'boots');
      set(l.lines, entries.join('\n') || t.none);
    }
    temps.replaceChildren(...server.temps().map((x) => {
      const level = on ? tempLevel(x.c, x.high) : 'ok';
      return h('tr', null, h('td', null, x.label), h('td', null, x.chip), h('td', { class: `num ${level}` }, degrees(x.c), level !== 'ok' && ` ${t.levels[level]}`));
    }));

    const summary = unitSummary(server.units);
    set(summaryUp, t.up(on ? summary.up : 0));
    set(summaryDown, summary.down ? t.down(summary.down) : '');
    for (const r of unitRows) {
      const { state, level } = unitState(r.unit);
      set(r.state, on ? t.unitState[state] : t.unitState.stopped);
      r.state.dataset.level = on ? level : 'warn';
      set(r.since, on && r.unit.active === 'active' ? new Date(Date.now() - (server.now - r.unit.since) * 1000).toLocaleString(locale, { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '–');
      set(r.memory, on && r.unit.active === 'active' && r.unit.memory ? `${number(r.unit.memory)}\u00a0${t.mb}` : '–');
      set(r.button, armed === r.unit.unit ? t.confirm : r.unit.active === 'active' ? t.restart : t.start);
      r.button.setAttribute('aria-label', `${r.button.textContent} : ${r.unit.unit}`);
      r.button.disabled = !on || r.unit.active === 'activating';
    }
  }

  /** Shape and colour, so that a state never rests on colour alone. */
  function icon(level: Level) {
    return s('svg', { viewBox: '0 0 16 16', class: 'icon', 'aria-hidden': 'true' },
      s('path', { d: level === 'bad' ? 'M5 1.5h6L14.500 5v6L11 14.500H5L1.500 11V5zM8 4.5v4.500M8 11v.5' : level === 'warn' ? 'M8 2 15 14H1zM8 6.500v3.500M8 12v.2' : 'M3 8.500 6.500 12 13 4' }));
  }

  render();
  history();
  let last = performance.now();
  let ticks = 0;
  loop(root, (_, now) => {
    if (now - last < 1000) return;
    last = now - last > 2000 ? now : last + 1000;
    server.tick();
    render();
    // The original refreshes its history once a minute.
    if (++ticks % 60 === 0) history();
  });
}
