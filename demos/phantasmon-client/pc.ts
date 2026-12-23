import { h } from '../_kit/dom';
import { card } from './card';
import { creatureArt } from './creatures';
import { BOX_COLUMNS, BOX_SIZE, BOXES, items, TEAM_BOXES, TEAM_SIZE, type Creature, type Place } from './data';
import { importWindow } from './import';
import { at, displayName, freeBoxSlot, freeTeamSlot, matches, move, samePlace, swapRow } from './rules';
import { exportTeam, type Draft } from './showdown';
import { OWN_NAME } from './text';
import { button, confirmBox, modal, say, type App, type Screen } from './ui';

type Drag = { uuid: string; x: number; y: number; on: boolean; touch: boolean; source: HTMLElement; ghost?: HTMLElement; timer?: number; over?: HTMLElement; turn?: number };

export function pcScreen(app: App): Screen {
  const { t, lang } = app;
  const teamBoxes = new Set(TEAM_BOXES);
  let search = '';
  /** Creature picked up with the keyboard. */
  let held: string | null = null;
  let cursor: Place = { team: 1 };
  let drag: Drag | null = null;
  let swallowClick = false;

  const name = (c: Creature) => displayName(c, lang);
  const placeName = (p: Place) => ('team' in p ? t.teamSlot(p.team) : t.boxSlot(p.box + 1, p.slot + 1));
  const selected = () => app.list.find((c) => c.uuid === app.selected);
  const placeOf = (index: number): Place => (index < TEAM_SIZE ? { team: index + 1 } : { box: app.box, slot: index - TEAM_SIZE });
  const indexOf = (p: Place) => ('team' in p ? p.team - 1 : TEAM_SIZE + p.slot);

  // Slots are created once and refilled: a drag survives a change of box.
  const slots = Array.from({ length: TEAM_SIZE + BOX_SIZE }, (_, index) => {
    const slot = h('button', { type: 'button', class: 'slot', 'data-index': index });
    slot.addEventListener('click', () => click(index));
    slot.addEventListener('dblclick', () => quick(index));
    slot.addEventListener('keydown', (e) => key(e, index));
    slot.addEventListener('focus', () => { cursor = placeOf(index); roving(); if (held) aim(); });
    slot.addEventListener('pointerdown', (e) => press(e, index, slot));
    slot.addEventListener('touchmove', (e) => { if (drag?.on) e.preventDefault(); }, { passive: false });
    slot.addEventListener('contextmenu', (e) => e.preventDefault());
    return slot;
  });

  const card$ = h('div', { class: 'cardbox', tabindex: 0, role: 'group', 'aria-label': t.sheet });
  const count = h('span', { class: 'count' });
  const searchField = h('input', { type: 'search', placeholder: t.search, 'aria-label': t.searchLabel, autocomplete: 'off' });
  searchField.addEventListener('input', () => { search = searchField.value.trim(); render(); report(); });
  const title = h('h3', { class: 'boxname' });
  const kind = button(' ', () => {
    if (teamBoxes.has(app.box)) teamBoxes.delete(app.box);
    else teamBoxes.add(app.box);
    render();
    say(status, teamBoxes.has(app.box) ? t.teamHint : t.idle);
  }, { class: 'kind' });
  const previous = button('', () => turn(-1), { icon: 'left', name: t.previous, class: 'arrow prev' });
  const next = button('', () => turn(1), { icon: 'right', name: t.next, class: 'arrow next' });
  const grid = h('div', { class: 'grid', role: 'group' }, slots.slice(TEAM_SIZE));
  const status = h('p', { class: 'msg' }, t.idle);
  const rowButton = button(t.useRow, () => { const c = selected(); if (c && 'box' in c.place) takeRow(Math.floor(c.place.slot / TEAM_SIZE)); });
  const editButton = button(t.edit, () => app.go('editor'), { class: 'accent' });
  const deleteButton = button(t.delete, remove, { class: 'danger' });

  const element = h('section', { class: 'window pc' },
    h('header', { class: 'bar' },
      h('h2', null, `PC · ${OWN_NAME}`),
      button(t.import, () => importWindow(app, create), { icon: 'import', class: 'tool' }),
      button(t.export, showExport, { icon: 'export', class: 'tool' }),
      h('div', { class: 'search' }, searchField, button('', () => { searchField.value = search = ''; render(); report(); searchField.focus(); }, { icon: 'close', name: t.clear })),
      count),
    h('div', { class: 'body' },
      h('section', { class: 'team' }, h('h3', null, t.team), h('div', null, slots.slice(0, TEAM_SIZE))),
      card$,
      h('section', { class: 'storage' }, h('div', { class: 'boxbar' }, previous, title, kind, next), grid)),
    h('footer', { class: 'bar' }, status, rowButton, editButton, deleteButton));

  element.addEventListener('wheel', (e) => {
    if (!grid.contains(e.target as Node)) return;
    e.preventDefault();
    turn(Math.sign(e.deltaY));
  }, { passive: false });

  function render() {
    const current = selected();
    slots.forEach((slot, index) => {
      const place = placeOf(index);
      const c = at(app.list, place);
      const dim = c && search && !matches(c, search);
      slot.className = ['slot', !c && 'vacant', c && c.uuid === app.selected && 'selected', dim && 'dim', c && c.uuid === held && 'held'].filter(Boolean).join(' ');
      const signature = c ? `${c.uuid} ${c.species} ${c.level} ${c.shiny} ${c.item} ${c.nickname}` : '';
      if (slot.dataset.signature !== signature) {
        slot.dataset.signature = signature;
        slot.dataset.uuid = c?.uuid ?? '';
        slot.replaceChildren(...(c ? [
          h('span', { class: 'lv' }, t.lv(c.level)),
          ' ',
          h('span', { class: 'model' }, creatureArt(c.species, c.shiny)),
          h('span', { class: 'nm' }, name(c)),
          h('span', { class: c.item ? 'has-item' : '', title: items.get(c.item)?.[lang] }),
        ] : []));
      }
      slot.setAttribute('aria-label', c ? `${placeName(place)} : ${t.lv(c.level)} ${name(c)}${c.shiny ? `, ${t.shiny}` : ''}` : `${placeName(place)} : ${t.empty}`);
      slot.setAttribute('aria-pressed', String(!!c && c.uuid === app.selected));
    });
    roving();
    const isTeamBox = teamBoxes.has(app.box);
    grid.classList.toggle('teams', isTeamBox);
    grid.setAttribute('aria-label', t.box(app.box + 1));
    title.textContent = t.box(app.box + 1);
    kind.textContent = isTeamBox ? t.teamBox : t.loose;
    kind.setAttribute('aria-pressed', String(isTeamBox));
    count.textContent = t.count(app.list.filter((c) => 'box' in c.place).length);
    card$.replaceChildren(card(current, t, lang));
    editButton.disabled = deleteButton.disabled = !current;
    rowButton.hidden = !(isTeamBox && current && 'box' in current.place && current.place.box === app.box);
  }

  function roving() {
    const index = indexOf(cursor);
    slots.forEach((slot, i) => (slot.tabIndex = i === index ? 0 : -1));
  }

  function report() {
    if (!search) return say(status, t.idle);
    const found = app.list.filter((c) => matches(c, search));
    const boxes = [...new Set(found.flatMap((c) => ('box' in c.place ? [c.place.box + 1] : [])))].sort((a, b) => a - b);
    say(status, found.length ? t.found(found.length, boxes.length ? t.inBoxes(boxes.join(', ')) : '') : t.foundNone);
  }

  function turn(step: number) {
    app.box = (app.box + step + BOXES) % BOXES;
    if ('box' in cursor) cursor = { box: app.box, slot: cursor.slot };
    render();
    if (held) aim();
  }

  function positions() {
    return new Map(slots.flatMap((slot) => (slot.dataset.uuid ? [[slot.dataset.uuid, slot.getBoundingClientRect()] as const] : [])));
  }

  /** Shows where each creature came from. */
  function slide(before: Map<string, DOMRect>) {
    if (app.still) return;
    for (const slot of slots) {
      const from = before.get(slot.dataset.uuid ?? '');
      if (!from) continue;
      const to = slot.getBoundingClientRect();
      const [dx, dy] = [from.left - to.left, from.top - to.top];
      if (dx || dy) slot.querySelector('.model')!.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }], { duration: 380, easing: 'cubic-bezier(.2,.8,.2,1)' });
    }
  }

  function send(uuid: string, to: Place) {
    app.log(true, `PATCH /pokemon/${uuid}`, JSON.stringify('team' in to ? { team_slot: to.team } : { box_id: to.box, box_slot: to.slot }));
  }

  function place(uuid: string, to: Place) {
    const moving = app.list.find((c) => c.uuid === uuid)!;
    if (samePlace(moving.place, to)) return render();
    const occupant = at(app.list, to);
    const before = positions();
    send(uuid, to);
    app.list = move(app.list, uuid, to);
    app.selected = uuid;
    app.log(false, '200', occupant ? 'swap' : 'move');
    render();
    slide(before);
    say(status, occupant ? t.swappedWith(name(moving), name(occupant)) : t.moved(name(moving), placeName(to)), 'good');
  }

  function takeRow(row: number) {
    const before = positions();
    const result = swapRow(app.list, app.box, row);
    result.moves.forEach((m) => send(m.uuid, m.to));
    app.list = result.list;
    app.log(false, '200', `${result.moves.length} × move`);
    app.selected = at(app.list, { team: 1 })?.uuid ?? app.selected;
    render();
    slide(before);
    say(status, t.swapped(row + 1), 'good');
  }

  function quick(index: number) {
    const from = placeOf(index);
    const c = at(app.list, from);
    if ('box' in from && teamBoxes.has(from.box)) return takeRow(Math.floor(from.slot / BOX_COLUMNS));
    if (!c) return;
    const to = 'team' in from ? freeBoxSlot(app.list, app.box) : freeTeamSlot(app.list);
    if (!to) return say(status, 'team' in from ? t.pcFull : t.teamFull, 'bad');
    if ('box' in to) app.box = to.box;
    place(c.uuid, to);
  }

  function click(index: number) {
    if (swallowClick) return void (swallowClick = false);
    cursor = placeOf(index);
    if (held) return drop(cursor);
    const c = at(app.list, cursor);
    if (c) app.selected = c.uuid;
    render();
  }

  function aim() {
    slots.forEach((slot, i) => slot.classList.toggle('target', i === indexOf(cursor)));
  }

  function drop(to: Place | null) {
    const uuid = held!;
    held = null;
    slots.forEach((slot) => slot.classList.remove('target'));
    if (to) place(uuid, to);
    else {
      render();
      say(status, t.put);
    }
  }

  function key(e: KeyboardEvent, index: number) {
    const from = placeOf(index);
    if (e.key === ' ') {
      e.preventDefault();
      if (e.repeat) return;
      if (held) return drop(from);
      const c = at(app.list, from);
      if (!c) return;
      held = app.selected = c.uuid;
      cursor = from;
      render();
      aim();
      return say(status, t.holding(name(c)));
    }
    if (e.key === 'Escape' && held) { e.preventDefault(); return drop(null); }
    if (e.key === 'PageUp' || e.key === 'PageDown') { e.preventDefault(); return turn(e.key === 'PageUp' ? -1 : 1); }
    const step = ({ ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] } as Record<string, [number, number]>)[e.key];
    if (!step) return;
    e.preventDefault();
    // The team is a rail on wide screens and a row on narrow ones.
    const teamColumns = getComputedStyle(slots[0].parentElement!).gridTemplateColumns.split(' ').length;
    const inTeam = index < TEAM_SIZE;
    const columns = inTeam ? teamColumns : BOX_COLUMNS;
    const size = inTeam ? TEAM_SIZE : BOX_SIZE;
    const i = inTeam ? index : index - TEAM_SIZE;
    const [dx, dy] = step;
    let target = i + dx + dy * columns;
    const offSide = dx && Math.floor(i / columns) !== Math.floor(target / columns);
    if (teamColumns < TEAM_SIZE && offSide) target = inTeam ? (dx > 0 ? TEAM_SIZE + Math.floor(i / columns) * BOX_COLUMNS : -1) : dx < 0 ? -TEAM_SIZE + 1 : -1;
    else if (teamColumns === TEAM_SIZE && inTeam && dy > 0) target = TEAM_SIZE + i;
    else if (teamColumns === TEAM_SIZE && !inTeam && target < 0) target = -TEAM_SIZE + (i % TEAM_SIZE);
    else if (offSide || target < 0 || target >= size) return;
    const next = (inTeam ? 0 : TEAM_SIZE) + target;
    slots[next]?.focus();
  }

  function press(e: PointerEvent, index: number, source: HTMLElement) {
    const c = at(app.list, placeOf(index));
    swallowClick = false;
    if (!c || e.button !== 0 || held) return;
    drag = { uuid: c.uuid, x: e.clientX, y: e.clientY, on: false, touch: e.pointerType !== 'mouse', source };
    // A finger has to rest first, so that swiping still scrolls the page.
    if (drag.touch) drag.timer = window.setTimeout(() => lift(e.clientX, e.clientY), 230);
    window.addEventListener('pointermove', moveDrag);
    window.addEventListener('pointerup', release);
    window.addEventListener('pointercancel', abort);
  }

  function lift(x: number, y: number) {
    if (!drag) return;
    const c = app.list.find((e) => e.uuid === drag!.uuid)!;
    drag.on = true;
    drag.ghost = h('div', { class: 'ghost', 'aria-hidden': 'true' }, creatureArt(c.species, c.shiny));
    element.append(drag.ghost);
    app.selected = c.uuid;
    render();
    drag.source.classList.add('held');
    follow(x, y);
  }

  function follow(x: number, y: number) {
    if (!drag?.ghost) return;
    drag.ghost.style.transform = `translate(${x}px, ${y}px)`;
    const hit = document.elementFromPoint(x, y)?.closest<HTMLElement>('.slot, .arrow') ?? undefined;
    if (hit === drag.over) return;
    drag.over?.classList.remove('target');
    window.clearInterval(drag.turn);
    drag.over = hit && element.contains(hit) ? hit : undefined;
    drag.over?.classList.add('target');
    if (drag.over?.classList.contains('arrow')) {
      const step = drag.over.classList.contains('prev') ? -1 : 1;
      drag.turn = window.setInterval(() => turn(step), 650);
    }
  }

  function moveDrag(e: PointerEvent) {
    if (!drag) return;
    const far = Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 7;
    if (!drag.on && far) {
      if (drag.touch) return abort();
      lift(e.clientX, e.clientY);
    }
    follow(e.clientX, e.clientY);
  }

  function end() {
    window.removeEventListener('pointermove', moveDrag);
    window.removeEventListener('pointerup', release);
    window.removeEventListener('pointercancel', abort);
    const done = drag;
    drag = null;
    if (!done) return null;
    window.clearTimeout(done.timer);
    window.clearInterval(done.turn);
    done.over?.classList.remove('target');
    done.ghost?.remove();
    return done;
  }

  function release() {
    const done = end();
    if (!done?.on) return;
    swallowClick = true;
    window.setTimeout(() => (swallowClick = false));
    const hit = done.over?.dataset.index;
    if (hit === undefined) return render();
    place(done.uuid, placeOf(Number(hit)));
  }

  function abort() {
    if (end()?.on) render();
  }

  function remove() {
    const c = selected();
    if (!c) return;
    confirmBox(app, t.deleteTitle(name(c)), t.deleteText, t.delete, t.cancel, () => {
      app.log(true, `DELETE /pokemon/${c.uuid}`);
      app.list = app.list.filter((e) => e.uuid !== c.uuid);
      app.selected = null;
      app.log(false, '204');
      render();
      say(status, t.deleted(name(c)));
    });
  }

  /** Imported creatures take the first free slots, from the box on screen. */
  function create(drafts: Draft[]) {
    let made = 0;
    let first: Creature | undefined;
    for (const draft of drafts) {
      const slot = freeBoxSlot(app.list, app.box);
      if (!slot) break;
      const c: Creature = { ...draft, uuid: `n${app.list.length}-${made++}`, place: slot };
      first ??= c;
      app.list = [...app.list, c];
      app.log(true, 'POST /pokemon', JSON.stringify({ species: c.species, level: c.level }));
      app.log(false, '201', c.uuid);
    }
    if (!first) return say(status, t.pcFull, 'bad');
    app.selected = first.uuid;
    if ('box' in first.place) app.box = first.place.box;
    render();
    if (!app.still) for (const slot of slots) if (slot.dataset.uuid?.startsWith('n')) slot.animate([{ transform: 'scale(.6)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 320 });
    say(status, t.imported(made), 'good');
  }

  function showExport() {
    const team = app.list.filter((c) => 'team' in c.place).sort((a, b) => ('team' in a.place && 'team' in b.place ? a.place.team - b.place.team : 0));
    const area = h('textarea', { rows: 14, readonly: true, 'aria-label': t.exportTitle });
    area.value = exportTeam(team);
    const note = h('p', { 'aria-live': 'polite' }, t.exportText);
    const dialog = modal(app, t.exportTitle, [note, area], [
      button(t.close, () => dialog.close()),
      button(t.copy, () => {
        area.select();
        navigator.clipboard?.writeText(area.value).then(() => (note.textContent = t.copied), () => (note.textContent = t.copyFailed));
      }, { class: 'accent' }),
    ]);
  }

  return {
    element,
    show() {
      const c = selected();
      if (c) cursor = 'box' in c.place && c.place.box !== app.box ? cursor : c.place;
      render();
    },
    hide() {
      held = null;
      end();
      slots.forEach((slot) => slot.classList.remove('target'));
    },
  };
}
