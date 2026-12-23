/** Screens of the three room mechanisms. Each one updates itself in place so the keyboard focus stays put. */
import { announce, h, s } from '../_kit/dom';
import { glyph, mark } from './icons';
import { answer, connect, powered, secretCode, tiles, wiring, E, N, S, W, type Answer } from './puzzles';
import type { Text } from './text';

export interface Room {
  element: HTMLElement;
  /** Shown to the game master only. */
  solution(): string;
}

export function room(index: number, seed: number, t: Text, solved: () => void): Room {
  return [wireRoom, tileRoom, codeRoom][index](seed, t, solved);
}

function wireRoom(seed: number, t: Text, solved: () => void): Room {
  const panel = wiring(seed);
  let from: number | null = null;
  const lines = s('svg', { class: 'wires', viewBox: '0 0 100 100', preserveAspectRatio: 'none', 'aria-hidden': 'true' });
  const status = h('p', { class: 'note' });
  const inputs = panel.links.map((_, i) =>
    h('button', { type: 'button', class: 'plug', 'aria-label': t.terminal(i + 1), 'aria-pressed': 'false', onclick: () => pick(i) }, String(i + 1)));
  const outputs = panel.right.map((color, i) =>
    h('button', { type: 'button', class: `plug ${color}`, 'aria-label': t.socket(i + 1, t.colors[color as 'red']), onclick: () => plug(i) }, mark(color)));

  function pick(i: number) {
    if (panel.solved) return;
    from = from === i ? null : i;
    draw();
  }

  function plug(to: number) {
    if (panel.solved) return;
    const left = from ?? panel.links.indexOf(-1);
    if (left < 0) return;
    const result = connect(panel, left, to);
    from = null;
    draw();
    if (result === 'short') {
      status.textContent = `${t.short} ${t.shorts(panel.wrong)}`;
      board.classList.remove('shorted');
      void board.offsetWidth;
      board.classList.add('shorted');
    } else status.textContent = t.wired(left + 1, to + 1);
    announce(status.textContent ?? '');
    if (result === 'solved') solved();
  }

  function draw() {
    const count = panel.links.length;
    const y = (i: number) => ((i + 0.5) / count) * 100;
    lines.replaceChildren(...panel.links.flatMap((to, i) =>
      to < 0 ? [] : [s('path', { d: `M0 ${y(i)}C50 ${y(i)} 50 ${y(to)} 100 ${y(to)}`, class: panel.right[to], 'vector-effect': 'non-scaling-stroke' })]));
    inputs.forEach((button, i) => button.setAttribute('aria-pressed', String(from === i)));
  }

  const board = h('div', { class: 'board' },
    h('div', { class: 'column', role: 'group', 'aria-label': t.inputs }, inputs), lines,
    h('div', { class: 'column', role: 'group', 'aria-label': t.outputs }, outputs));
  const poster = h('figure', { class: 'poster' },
    h('figcaption', null, t.scheme),
    h('ol', null, panel.scheme.map((color, i) => h('li', null, h('b', null, `${i + 1}`), mark(color), t.colors[color as 'red']))));
  return {
    element: h('div', { class: 'wiring' }, h('p', { class: 'help' }, t.wireHelp), h('div', { class: 'bench' }, board, poster), status),
    solution: () => panel.scheme.map((c, i) => `${i + 1} ${t.colors[c as 'red'].toLowerCase()}`).join(', '),
  };
}

const SIDES: [number, string][] = [[N, 'V0'], [E, 'H64'], [S, 'V64'], [W, 'H0']];

function tileRoom(seed: number, t: Text, solved: () => void): Room {
  const puzzle = tiles(seed);
  const spins = puzzle.tiles.map((tile) => tile.turns);
  let done = false;
  const status = h('p', { class: 'note' });
  const pipes = puzzle.tiles.map((tile) =>
    s('g', { class: 'pipe' }, SIDES.filter(([side]) => tile.mask & side).map(([, to]) => s('path', { d: `M32 32${to}` })), tile.mask ? s('circle', { cx: 32, cy: 32, r: 7 }) : null));
  const cells = puzzle.tiles.map((tile, i) =>
    h('button', { type: 'button', class: `tile${tile.fixed ? ' fixed' : ''}`, disabled: tile.fixed, onclick: () => turn(i) },
      s('svg', { viewBox: '0 0 64 64', 'aria-hidden': 'true' }, pipes[i], tile.fixed ? [s('circle', { cx: 9, cy: 9, r: 3.5, class: 'rivet' }), s('circle', { cx: 55, cy: 55, r: 3.5, class: 'rivet' })] : null)));
  const source = h('span', { class: 'end source' }, t.source);
  const lamp = h('span', { class: 'end lamp' }, t.lamp);
  source.style.gridRow = String(puzzle.source + 1);
  lamp.style.gridRow = String(puzzle.sink + 1);

  function turn(i: number) {
    if (done) return;
    puzzle.tiles[i].turns++;
    spins[i]++;
    draw();
  }

  function draw() {
    const live = powered(puzzle);
    puzzle.tiles.forEach((tile, i) => {
      pipes[i].style.transform = `rotate(${spins[i] * 90}deg)`;
      cells[i].classList.toggle('live', live.cells.has(i));
      cells[i].setAttribute('aria-label', t.tile(Math.floor(i / puzzle.size) + 1, (i % puzzle.size) + 1, live.cells.has(i), tile.fixed));
    });
    lamp.classList.toggle('lit', live.lamp);
    if (live.lamp && !done) {
      done = true;
      status.textContent = t.lampOn;
      announce(t.lampOn);
      solved();
    }
  }
  draw();

  return {
    element: h('div', { class: 'tiles' }, h('p', { class: 'help' }, t.tileHelp),
      h('div', { class: 'circuit' }, source, cells.map((cell, i) => {
        cell.style.gridArea = `${Math.floor(i / puzzle.size) + 1} / ${(i % puzzle.size) + 2}`;
        return cell;
      }), lamp), status),
    solution: () => puzzle.path.map((c) => `${Math.floor(c / puzzle.size) + 1}-${(c % puzzle.size) + 1}`).join(' › '),
  };
}

function codeRoom(seed: number, t: Text, solved: () => void): Room {
  const secret = secretCode(seed);
  const history: Answer[] = [];
  let entry: number[] = [];
  let done = false;
  const slots = secret.map(() => h('span', { class: 'slot' }));
  const keys = t.symbols.map((name, i) => h('button', { type: 'button', class: 'key', 'aria-label': name, onclick: () => type(i) }, glyph(i)));
  const erase = h('button', { type: 'button', class: 'ghost-button', onclick: () => { entry.pop(); draw(); } }, t.erase);
  const send = h('button', { type: 'button', class: 'main-button', onclick: submit }, t.send);
  const log = h('ol', { class: 'log' });
  const status = h('p', { class: 'note' });

  function type(token: number) {
    if (done || entry.length >= secret.length || entry.includes(token)) return;
    entry.push(token);
    draw();
    announce(t.symbols[token]);
  }

  function submit() {
    if (done || entry.length < secret.length) return;
    const result = answer(secret, entry);
    history.unshift(result);
    entry = [];
    status.textContent = t.answer(result.exact, result.misplaced);
    announce(status.textContent);
    log.prepend(h('li', { 'aria-label': `${result.entry.map((i) => t.symbols[i]).join(', ')}: ${status.textContent}` },
      result.entry.map((i) => glyph(i)),
      h('span', { class: 'pins' },
        Array.from({ length: result.exact }, () => h('i', { class: 'exact' })),
        Array.from({ length: result.misplaced }, () => h('i', { class: 'misplaced' })),
      ),
      h('em', null, status.textContent)));
    done = result.exact === secret.length;
    draw();
    if (done) solved();
  }

  function draw() {
    slots.forEach((slot, i) => slot.replaceChildren(...(i < entry.length ? [glyph(entry[i])] : done ? [glyph(secret[i])] : [])));
    keys.forEach((key, i) => (key.disabled = done || entry.includes(i)));
    send.disabled = done || entry.length < secret.length;
    erase.disabled = done || !entry.length;
  }
  draw();

  return {
    element: h('div', { class: 'code' }, h('p', { class: 'help' }, t.codeHelp),
      h('div', { class: 'terminal' },
        h('div', { class: 'entry' }, h('div', { class: 'slots' }, slots), h('div', { class: 'keys' }, keys), h('div', { class: 'row' }, erase, send)),
        h('div', { class: 'history' }, h('p', { class: 'legend' }, h('span', null, h('i', { class: 'exact' }), t.exact), h('span', null, h('i', { class: 'misplaced' }), t.misplaced)), log, h('p', { class: 'none' }, t.noTry))),
      status),
    solution: () => secret.map((i) => t.symbols[i]).join(', '),
  };
}
