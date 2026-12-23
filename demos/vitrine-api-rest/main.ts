import './style.css';
import type { DemoContext } from '../_kit/types';
import { announce, h, s } from '../_kit/dom';
import { BLOCK_TYPES, COLLECTION, handle, ROUTES, SCHEMAS, STATUS, takesBody, takesId, type Body, type Change, type Doc, type Kind, type Request, type Response, type Route } from './api';
import { code } from './code';
import { ids, preset, PRESETS, seed, type Preset } from './data';
import { TEXT } from './text';

const UNKNOWN = '99';
const icon = (d: string) => s('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true', class: 'ico' }, s('path', { d }));
const ICONS = { send: 'M4 12h15M13 6l6 6-6 6', close: 'M6 6l12 12M18 6L6 18', plus: 'M12 5v14M5 12h14', reset: 'M4 12a8 8 0 108-8 8 8 0 00-6 3M6 3v4h4' };

export default function mount({ root, lang, reducedMotion }: DemoContext) {
  const t = TEXT[lang];
  let db = seed(lang);
  let newId = ids(99);
  let ticks = 0;
  let route: Route = ROUTES[0];
  const chosen: Record<Kind, string> = { member: '1', project: 'p1' };
  let example: Preset = 'full';
  let body: Body | undefined;
  let response: Response;
  let sent: Request;
  /** The last write, shown in the database until the next request. */
  let change: (Change & { removed?: Doc }) | null = null;

  const rail = h('nav', { class: 'va-rail', 'aria-label': t.routes });
  const picker = h('select', { class: 'va-picker', 'aria-label': t.routes, onchange: () => select(ROUTES.find((r) => r.id === picker.value)!) });
  const request = h('section', { class: 'va-request', 'aria-label': t.request });
  const answer = h('section', { class: 'va-answer', 'aria-label': t.response });
  const base = h('section', { class: 'va-base', 'aria-label': t.base, tabindex: 0 });
  const middle = h('div', { class: 'va-middle', tabindex: 0, 'aria-label': `${t.request}, ${t.response}` }, request, answer);
  root.append(h('div', { class: 'va' }, picker, rail, middle, base));

  const groups: [string, Route[]][] = [
    [t.members, ROUTES.filter((r) => r.kind === 'member')],
    [t.projects, ROUTES.filter((r) => r.kind === 'project')],
    [t.diagnostic, ROUTES.filter((r) => !r.kind)],
  ];
  rail.append(...groups.map(([title, list]) => h('div', null, h('h2', null, title), h('ul', null, list.map((r) =>
    h('li', null, h('button', { type: 'button', 'data-route': r.id, onclick: () => select(r) }, method(r), h('code', null, r.path))))))));
  picker.append(...groups.map(([title, list]) => h('optgroup', { label: title }, list.map((r) => h('option', { value: r.id }, `${r.method} ${r.path}`)))));

  function method(r: Route) {
    return h('b', { class: `va-method ${r.method.toLowerCase()}` }, r.method);
  }

  function select(next: Route) {
    route = next;
    if (takesBody(route)) usePreset(PRESETS[route.action as 'create' | 'update'][route.kind!][0]);
    // A read changes nothing: it is sent straight away.
    drawRequest();
    if (route.method === 'GET') send(false);
    else drawChoice();
  }

  function usePreset(name: Preset) {
    example = name;
    body = preset(lang, route.action as 'create' | 'update', route.kind!, name);
  }

  function drawChoice() {
    for (const button of rail.querySelectorAll('button')) button.setAttribute('aria-current', String(button.dataset.route === route.id));
    picker.value = route.id;
  }

  function drawRequest() {
    const [start] = route.path.split(':id');
    let target: HTMLSelectElement | null = null;
    if (takesId(route)) {
      const kind = route.kind!;
      const known = db[kind].map((d) => d.id);
      if (chosen[kind] !== UNKNOWN && !known.includes(chosen[kind])) chosen[kind] = known[0] ?? UNKNOWN;
      target = h('select', { 'aria-label': t.id, onchange: () => { chosen[kind] = target!.value; if (route.method === 'GET') send(false); } },
        [...known, UNKNOWN].map((id) => h('option', { value: id, selected: id === chosen[kind] }, id === UNKNOWN ? `${id} (${t.unknown})` : id)));
    }
    request.replaceChildren(
      h('form', { class: 'va-url', onsubmit: (e: Event) => { e.preventDefault(); send(true); } },
        method(route), h('code', null, h('span', { class: 'host' }, 'localhost:3000'), start), target,
        h('button', { type: 'submit', class: 'va-send' }, h('span', null, t.send), icon(ICONS.send))),
      h('p', { class: 'va-code' }, h('span', null, t.code), h('code', null, code(route))),
      ...(takesBody(route) ? [editor()] : []),
    );
  }

  /** The body, field by field. Every input writes straight into the object that will be sent. */
  function editor() {
    const action = route.action as 'create' | 'update';
    const kind = route.kind!;
    const schema = SCHEMAS[kind];
    const redraw = (focus: string) => {
      drawRequest();
      request.querySelector<HTMLElement>(focus)?.focus();
    };
    const presets = h('div', { class: 'va-presets', role: 'group', 'aria-label': t.examples },
      PRESETS[action][kind].map((p) => h('button', { type: 'button', 'data-preset': p, 'aria-pressed': String(p === example), onclick: () => { usePreset(p); redraw(`[data-preset="${p}"]`); } }, t.preset[p])));
    if (!body) return h('div', { class: 'va-body' }, presets, h('p', { class: 'va-nobody' }, t.noBody));
    const data = body;
    const preview = h('pre', { tabindex: 0, 'aria-label': t.body }, JSON.stringify(data, null, 2));
    const refresh = () => { preview.textContent = JSON.stringify(data, null, 2); };
    const input = (label: string, value: string, write: (v: string) => void) =>
      h('input', { value, 'aria-label': label, spellcheck: 'false', autocomplete: 'off', oninput: (e: Event) => { write((e.target as HTMLInputElement).value); refresh(); } });
    const row = (name: string, control: Node, hint?: string) => h('div', { class: 'va-field' },
      h('label', null, h('input', { type: 'checkbox', checked: true, 'aria-label': t.sent(name), onchange: () => { delete data[name]; redraw('.va-add'); } }), h('code', null, name)),
      h('div', null, control, hint ? h('small', null, hint) : null));

    const fields = Object.keys(data).map((name) => {
      const value = data[name];
      if (name === 'blocks') {
        const blocks = value as Body[];
        return row(name, h('ol', { class: 'va-blocks' }, blocks.map((block, i) => {
          const type = h('select', { 'aria-label': t.blockType(i + 1), onchange: () => { block.type = type.value; refresh(); } },
            [...BLOCK_TYPES, 'audio'].map((v) => h('option', { value: v, selected: v === block.type }, v)));
          return h('li', null, type, input(t.blockContent(i + 1), String(block.content ?? ''), (v) => { block.content = v; }),
            h('button', { type: 'button', 'aria-label': t.removeBlock(i + 1), onclick: () => { blocks.splice(i, 1); redraw('.va-addblock'); } }, icon(ICONS.close)));
        }), h('li', null, h('button', { type: 'button', class: 'va-addblock', onclick: () => { blocks.push({ type: 'text', content: '' }); redraw('.va-blocks li:nth-last-child(2) select'); } }, icon(ICONS.plus), t.addBlock))));
      }
      if (name === 'contact') {
        const contact = value as Record<string, string>;
        return row(name, h('div', { class: 'va-sub' }, Object.keys(schema.contact.of!).filter((k) => k === 'mail' || k in contact).map((k) =>
          h('div', null, h('code', null, k), input(`contact.${k}`, contact[k] ?? '', (v) => { contact[k] = v; })))));
      }
      if (Array.isArray(value)) return row(name, input(name, value.join(', '), (v) => { data[name] = v ? v.split(',').map((x) => x.trim()) : []; }), t.list);
      return row(name, input(name, String(value), (v) => { data[name] = v; }));
    });

    const absent = Object.keys(schema).filter((k) => !(k in data) && k !== 'supplementary_link' && !(action === 'update' && k === 'id'));
    const add = h('select', {
      class: 'va-add', 'aria-label': t.add, onchange: () => {
        const name = add.value;
        const field = schema[name];
        data[name] = field.type === 'object' ? { mail: '' } : field.type ? [] : '';
        redraw(`[aria-label="${name === 'contact' ? 'contact.mail' : name === 'blocks' ? t.blockType(1) : name}"], .va-addblock`);
      },
    }, h('option', { value: '' }, `+ ${t.add}`), absent.map((k) => h('option', { value: k }, k)));

    return h('div', { class: 'va-body' }, presets, fields, absent.length ? add : null, h('details', null, h('summary', null, t.body), preview));
  }

  function send(byUser: boolean) {
    const id = takesId(route) ? chosen[route.kind!] : '';
    sent = { route, id, body: body && takesBody(route) ? structuredClone(body) : undefined };
    const before = route.action === 'remove' ? db[route.kind!].find((d) => d.id === id) : undefined;
    const at = new Date(Date.UTC(2026, 5, 18, 14, 0, ++ticks * 7)).toISOString();
    response = handle(db, sent, at, newId);
    change = response.change ? { ...response.change, removed: before } : null;
    drawChoice();
    // The identifier list and the reset values follow the database.
    if (change) drawRequest();
    drawAnswer();
    drawBase();
    if (byUser) {
      announce(t.answered(response.status));
      if (route.method !== 'GET') request.querySelector<HTMLElement>('.va-send')?.focus({ preventScroll: true });
      // A long body pushes the answer below the fold: bring it into view.
      answer.scrollIntoView({ block: 'nearest', behavior: reducedMotion ? 'auto' : 'smooth' });
    }
  }

  function note() {
    if (response.cause) return t.notes[response.cause];
    if (!change) return null;
    if (change.type === 'update') return t.notes.partial;
    if (change.kind === 'project') return change.type === 'insert' ? t.notes.unlinked : t.notes.dangling;
    const count = change.type === 'delete' ? db.project.filter((p) => p.ownerId === change!.removed!.id).length : 0;
    return count ? t.notes.orphans(count) : null;
  }

  /** The body as indented JSON, keys and values told apart, changed fields marked. */
  function json(value: unknown) {
    const marked = change?.type === 'update' ? [...change.fields, 'updatedAt'] : [];
    return JSON.stringify(value, null, 2).split('\n').map((text) => {
      const found = /^(\s*)("(?:[^"\\]|\\.)*"): (.*)$/.exec(text);
      if (!found) return h('span', null, text);
      const [, indent, key, rest] = found;
      return h('span', { class: indent.length === 2 && marked.includes(JSON.parse(key) as string) ? 'hit' : '' }, indent, h('i', null, key), `: ${rest}`);
    });
  }

  function drawAnswer() {
    const text = note();
    answer.replaceChildren(...[
      h('header', null,
        h('h2', { class: response.status < 300 ? 'ok' : 'ko' }, h('strong', null, String(response.status)), ` ${STATUS[response.status]}`),
        h('code', null, `${sent.route.method} ${sent.route.path.replace(':id', sent.id)}`),
        change ? h('button', { type: 'button', class: 'va-see', onclick: () => base.querySelector('.fresh, .gone')?.scrollIntoView({ block: 'nearest', behavior: reducedMotion ? 'auto' : 'smooth' }) }, t.see) : null),
      text ? h('p', { class: 'va-note' }, text) : null,
      h('pre', { tabindex: 0, 'aria-label': t.json }, json(response.body)),
    ].filter((n) => n !== null));
  }

  function card(kind: Kind, doc: Doc, state: 'gone' | 'fresh' | '') {
    const label = kind === 'member' ? `${String(doc.firstName)} ${String(doc.lastName)}` : String(doc.title);
    let links: Node;
    if (kind === 'member') {
      const owned = doc.projects as string[];
      links = h('p', null, `${t.has} : `, owned.length ? owned.map((id, i) => {
        const there = db.project.some((p) => p.id === id);
        return [i ? ', ' : '', h('span', { class: there ? '' : 'broken' }, there ? id : `${id} (${t.gone})`)];
      }) : t.none);
    } else {
      const owner = db.member.find((m) => m.id === doc.ownerId);
      links = h('p', null, `${t.owner} : `, h('span', { class: owner ? '' : 'broken' }, owner ? `${String(owner.firstName)} (${owner.id})` : `${String(doc.ownerId)}, ${t.orphan}`));
    }
    const mine = change && change._id === doc._id ? change : null;
    const detail = mine?.type === 'update' && h('dl', null, mine.fields.length
      ? mine.fields.map((f) => [h('dt', null, f), h('dd', null, typeof doc[f] === 'string' ? (doc[f] as string) || '""' : JSON.stringify(doc[f]))])
      : h('dd', null, t.nothing));
    const content = [
      h('code', { class: 'key' }, doc.id),
      h('strong', null, label),
      mine ? h('em', null, mine.type === 'insert' ? t.inserted : mine.type === 'update' ? t.updated : t.deleted) : null,
    ];
    return h('li', { class: state },
      state === 'gone' ? h('div', { class: 'head' }, content) : h('button', {
        type: 'button', class: 'head', title: t.open(label),
        onclick: () => { chosen[kind] = doc.id; select(ROUTES.find((r) => r.id === `${kind}-get`)!); middle.scrollTo({ top: 0 }); if (root.clientWidth < 900) request.scrollIntoView({ block: 'start' }); },
      }, content),
      links, detail);
  }

  function drawBase() {
    base.replaceChildren(
      h('header', null, h('h2', null, t.base), h('button', { type: 'button', onclick: reset }, icon(ICONS.reset), t.reset)),
      ...(['member', 'project'] as Kind[]).map((kind) => {
        const gone = change?.type === 'delete' && change.kind === kind ? change.removed : null;
        const rows = db[kind].map((d) => card(kind, d, change?._id === d._id ? 'fresh' : ''));
        if (gone) rows.push(card(kind, gone, 'gone'));
        return h('div', null,
          h('h3', null, h('code', null, COLLECTION[kind]), h('span', null, t.documents(db[kind].length))),
          rows.length ? h('ul', null, rows) : h('p', { class: 'va-empty' }, t.empty));
      }),
    );
    const moved = base.querySelector<HTMLElement>('.fresh, .gone');
    if (moved && root.clientWidth >= 900) base.scrollTo({ top: moved.offsetTop - base.clientHeight / 2, behavior: reducedMotion ? 'auto' : 'smooth' });
  }

  function reset() {
    db = seed(lang);
    newId = ids(99);
    ticks = 0;
    select(ROUTES[0]);
    announce(t.resetDone);
    base.querySelector<HTMLElement>('button')?.focus();
  }

  select(ROUTES[0]);
}
