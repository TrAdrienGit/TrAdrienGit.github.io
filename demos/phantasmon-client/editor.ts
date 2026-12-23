import { h } from '../_kit/dom';
import { card, typeChip } from './card';
import { abilities, ITEMS, moves, NATURES, species, STATS, TYPES, type Creature, type Type } from './data';
import { importWindow } from './import';
import { displayName, EV_MAX, EV_TOTAL_MAX, evTotal, hiddenPower, IV_MAX, legality, NICKNAME_MAX } from './rules';
import { exportTeam } from './showdown';
import { button, modal, say, type App, type Screen } from './ui';

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, Math.round(value) || min));

export function editorScreen(app: App): Screen {
  const { t, lang } = app;
  let original: Creature;
  let draft: Creature;
  let changed = false;

  const element = h('section', { class: 'window editor' });
  const preview = h('div', { class: 'cardbox' });
  const state = h('span', { class: 'count' });
  const status = h('p', { class: 'msg' }, t.editHint);
  const total = h('strong');
  const hidden = h('div');

  /** What would be saved: the backend receives clamped values, the EV total stays as typed. */
  function build(): Creature {
    const c = structuredClone(draft);
    c.nickname = c.nickname.trim();
    c.level = clamp(c.level, 1, 100);
    for (const stat of STATS) {
      c.ivs[stat] = clamp(c.ivs[stat], 0, IV_MAX);
      c.evs[stat] = clamp(c.evs[stat], 0, EV_MAX);
    }
    c.moves = c.moves.filter(Boolean);
    return c;
  }

  function edited() {
    changed = true;
    refresh();
    say(status, t.editHint);
  }

  function refresh() {
    preview.replaceChildren(card(build(), t, lang));
    state.textContent = changed ? t.dirty : t.clean;
    state.classList.toggle('warn', changed);
    const sum = evTotal(draft.evs);
    total.textContent = `${sum} / ${EV_TOTAL_MAX}`;
    total.className = sum > EV_TOTAL_MAX ? 'over' : '';
    hidden.replaceChildren(typeChip(hiddenPower(build().ivs), lang));
  }

  const labelled = (label: string, control: HTMLElement, cls = '') => h('label', { class: `field ${cls}` }, h('span', null, label), control);

  function select(options: [string, string, boolean?][], value: string, change: (value: string) => void) {
    const node = h('select', null, options.map(([v, text, disabled]) => h('option', { value: v, selected: v === value, disabled: !!disabled }, text)));
    node.addEventListener('change', () => { change(node.value); edited(); });
    return node;
  }

  function number(value: number, min: number, max: number, label: string, change: (value: number) => void) {
    const input = h('input', { type: 'number', min, max, value, 'aria-label': label, inputmode: 'numeric' });
    const update = () => {
      const n = input.value === '' ? NaN : Number(input.value);
      input.setAttribute('aria-invalid', String(!(n >= min && n <= max)));
      change(n);
      edited();
    };
    const nudge = (step: number) => {
      input.value = String(clamp((Number(input.value) || 0) + step, min, max));
      update();
    };
    input.addEventListener('input', update);
    input.addEventListener('keydown', (e) => {
      if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
      e.preventDefault();
      nudge((e.key === 'ArrowUp' ? 1 : -1) * (e.shiftKey ? 10 : 1));
    });
    input.addEventListener('wheel', (e) => {
      if (document.activeElement !== input) return;
      e.preventDefault();
      nudge((e.deltaY < 0 ? 1 : -1) * (e.shiftKey ? 10 : 1));
    }, { passive: false });
    return input;
  }

  function form() {
    const s = species.get(draft.species)!;
    const nickname = h('input', { value: draft.nickname, maxlength: NICKNAME_MAX, placeholder: s[lang], autocomplete: 'off' });
    nickname.addEventListener('input', () => { draft.nickname = nickname.value; edited(); });
    const toggle = (label: string, key: 'shiny' | 'preTera') => {
      const node = button(draft[key] ? t.yes : t.no, () => {
        draft[key] = !draft[key];
        node.setAttribute('aria-pressed', String(draft[key]));
        node.textContent = draft[key] ? t.yes : t.no;
        edited();
      }, { class: 'toggle' });
      node.setAttribute('aria-pressed', String(draft[key]));
      node.setAttribute('aria-label', label);
      return h('div', { class: 'field' }, h('span', null, label), node);
    };
    const gender = select((s.genderless ? [''] : ['', 'male', 'female']).map((g) => [g, s.genderless ? '-' : t.genders[g as Creature['gender']]]), draft.gender, (v) => (draft.gender = v as Creature['gender']));
    gender.disabled = !!s.genderless;

    const moveSelect = (index: number) => select(
      [['', t.none], ...s.moves.map((id): [string, string, boolean] => [id, moves.get(id)![lang], draft.moves.includes(id) && draft.moves[index] !== id])],
      draft.moves[index] ?? '',
      // No duplicates: a move already chosen is greyed in the other lists.
      (v) => { draft.moves[index] = v; queueMicrotask(() => rebuild(`m${index}`)); },
    );

    return h('form', { onsubmit: (e: Event) => { e.preventDefault(); save(); } },
      h('div', { class: 'fields' },
        labelled(t.nickname, nickname, 'wide'),
        labelled(t.gender, gender),
        labelled(t.levelField, number(draft.level, 1, 100, t.levelField, (v) => (draft.level = v))),
        toggle(t.shiny, 'shiny'),
        labelled(t.ability, select(s.abilities.map((id) => [id, abilities.get(id)![lang]]), draft.ability, (v) => (draft.ability = v))),
        labelled(t.item, select([['', t.none], ...ITEMS.map((i): [string, string] => [i.id, i[lang]])], draft.item, (v) => (draft.item = v))),
        labelled(t.nature, select(NATURES.map((n) => [n.id, n.up ? `${n[lang]} (+${t.stats[n.up]}, −${t.stats[n.down!]})` : n[lang]]), draft.nature, (v) => (draft.nature = v)), 'wide'),
        labelled(t.tera, select([['', t.teraNone], ...(Object.keys(TYPES) as Type[]).map((k): [string, string] => [k, TYPES[k][lang === 'fr' ? 1 : 0]])], draft.teraType, (v) => (draft.teraType = v as Type | ''))),
        toggle(t.preTera, 'preTera')),
      h('div', { class: 'numbers' },
        h('div', { class: 'spread' },
          h('span'), h('span', null, t.iv), h('span', null, t.ev),
          STATS.map((stat) => [
            h('span', { class: 'stat' }, t.stats[stat]),
            number(draft.ivs[stat], 0, IV_MAX, `IV ${t.stats[stat]}`, (v) => (draft.ivs[stat] = v)),
            number(draft.evs[stat], 0, EV_MAX, `EV ${t.stats[stat]}`, (v) => (draft.evs[stat] = v)),
          ]),
          h('span', { class: 'stat' }, t.totalEv), h('span'), total,
          h('span', { class: 'stat' }, t.hidden), h('span'), hidden),
        h('fieldset', null, h('legend', null, t.moves), [0, 1, 2, 3].map((i) => {
          const node = moveSelect(i);
          node.setAttribute('aria-label', `${t.moves} ${i + 1}`);
          node.dataset.key = `m${i}`;
          return node;
        }))),
      h('button', { type: 'submit', hidden: true }));
  }

  function rebuild(focus?: string) {
    const current = element.querySelector('form')!;
    current.replaceWith(form());
    if (focus) element.querySelector<HTMLElement>(`[data-key="${focus}"]`)?.focus();
  }

  function save() {
    const next = build();
    const data = { level: next.level, nature: next.nature, ability: next.ability, data: { evs: next.evs } };
    app.log(true, `PATCH /pokemon/${next.uuid}`, JSON.stringify(data));
    const refusal = legality(next);
    if (refusal) {
      app.log(false, '422', refusal.code);
      return say(status, t.refused(t.refusal[refusal.code](refusal.args ?? {})), 'bad');
    }
    app.log(false, '200', next.uuid);
    app.list = app.list.map((c) => (c.uuid === next.uuid ? { ...next, place: c.place } : c));
    changed = false;
    original = next;
    draft = structuredClone(next);
    rebuild();
    refresh();
    say(status, t.saved(displayName(next, lang)), 'good');
  }

  function leave() {
    app.go('pc');
  }

  function open() {
    draft = structuredClone(original);
    changed = false;
    element.replaceChildren(
      h('header', { class: 'bar' },
        h('h2', null, `${t.edit} · ${displayName(original, lang)}`),
        button(t.import, () => importWindow(app, ([first]) => {
          // Fills the form only, species unchanged; nothing is written until it is saved.
          const allowed = species.get(draft.species)!;
          const { species: _, ...rest } = first;
          draft = { ...draft, ...rest, gender: draft.gender, ability: allowed.abilities.includes(rest.ability) ? rest.ability : draft.ability, moves: rest.moves.filter((m) => allowed.moves.includes(m)) };
          rebuild();
          edited();
        }), { icon: 'import', class: 'tool' }),
        button(t.export, () => {
          const area = h('textarea', { rows: 12, readonly: true, 'aria-label': t.exportTitle });
          area.value = exportTeam([build()]);
          const dialog = modal(app, t.exportTitle, [area], [button(t.close, () => dialog.close(), { class: 'accent' })]);
        }, { icon: 'export', class: 'tool' }),
        state),
      h('div', { class: 'body' }, preview, h('form')),
      h('footer', { class: 'bar' }, status, button(t.cancel, () => { draft = structuredClone(original); changed = false; leave(); }), button(t.save, save, { class: 'accent' })));
    rebuild();
    refresh();
    say(status, t.editHint);
  }

  element.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { e.preventDefault(); leave(); }
  });

  return {
    element,
    show() {
      const found = app.list.find((c) => c.uuid === app.selected) ?? app.list[0];
      original = found;
      open();
    },
    hide() { changed = false; },
    dirty: () => changed,
  };
}
