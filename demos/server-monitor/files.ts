// File browser tab: list, types and treemap, as in WinDirStat.
import { h, s } from '../_kit/dom';
import { disk, extension, extensions, find, join, type Node } from './fs';
import { squarify } from './rules';
import type { Text } from './text';

/** Number of types with their own colour; the others share the last one. */
const COLOURS = 6;

export function files(t: Text, locale: string, still: boolean) {
  const tree = disk(11, Date.now());
  const number = (v: number, digits = 0) => v.toLocaleString(locale, { maximumFractionDigits: digits });
  const human = (bytes: number) => {
    const units = locale.startsWith('fr') ? ['o', 'Kio', 'Mio', 'Gio', 'Tio'] : ['B', 'KiB', 'MiB', 'GiB', 'TiB'];
    let i = 0;
    while (bytes >= 1024 && i < 4) {
      bytes /= 1024;
      i++;
    }
    return `${number(bytes, bytes < 10 && i ? 1 : 0)}\u00a0${units[i]}`;
  };
  let path = '/';
  let selected = '';
  let hovered = '';
  let rank = new Map<string, number>();
  let timer = 0;

  const input = h('input', { value: path, spellcheck: 'false', autocomplete: 'off', 'aria-label': t.path });
  const up = h('button', { type: 'button', 'aria-label': t.parent, title: t.parent, onclick: () => open(path.replace(/\/[^/]+$/, '') || '/') },
    s('svg', { viewBox: '0 0 20 20', 'aria-hidden': 'true' }, s('path', { d: 'M10 16V5M5 9.5 10 4.5 15 9.5' })));
  const status = h('p', { class: 'note', role: 'status' });
  const scan = h('button', { type: 'button', onclick: analyse }, t.scan);
  const form = h('form', { class: 'toolbar', onsubmit: (e: Event) => { e.preventDefault(); open(input.value.trim() || '/'); } }, up, input, h('button', { type: 'submit' }, t.open), scan, status);
  const list = h('table', { class: 'fs' });
  const types = h('ul', { class: 'types', 'aria-label': t.ext });
  const map = s('svg', { class: 'treemap', role: 'img', 'aria-label': t.treemap });
  const info = h('p', { class: 'info' }, t.hover);
  const element = h('div', { class: 'files' }, form, h('div', { class: 'split' }, h('div', { class: 'panel listing' }, list), h('div', { class: 'panel' }, types)), h('div', { class: 'panel mapbox' }, map, info));

  const colour = (name: string) => Math.min(COLOURS, rank.get(extension(name)) ?? COLOURS);

  function open(next: string) {
    const node = find(tree, next);
    if (!node?.children) {
      status.textContent = t.missing;
      return;
    }
    path = `/${next.split('/').filter(Boolean).join('/')}`;
    input.value = path;
    selected = '';
    status.textContent = t.scanned(number(tree.files));
    draw(node);
  }

  function draw(node: Node) {
    const exts = extensions(node);
    rank = new Map(exts.map((e, i) => [e.ext, i]));
    list.replaceChildren(
      h('thead', null, h('tr', null, h('th', null, t.name), h('th', { class: 'wide' }, t.share), h('th', { class: 'num' }, t.size), h('th', { class: 'num wide' }, t.files), h('th', { class: 'num wide' }, t.modified))),
      h('tbody', null, node.children!.map((c) => {
        const share = (c.size / (node.size || 1)) * 100;
        const full = join(path, c.name);
        const label = [h('i', { class: c.children ? 'sw dir' : `sw c${colour(c.name)}`, 'aria-hidden': 'true' }), c.name + (c.children ? '/' : '')];
        return h('tr', { class: full === selected ? 'sel' : undefined },
          h('td', null, h('button', { type: 'button', onclick: () => (c.children ? open(full) : select(full)) }, label)),
          h('td', { class: 'wide' }, h('span', { class: 'share' }, h('span', { style: `width:${share}%` })), h('small', null, `${number(share, 1)}\u00a0%`)),
          h('td', { class: 'num' }, human(c.size)),
          h('td', { class: 'num wide' }, number(c.files)),
          h('td', { class: 'num wide' }, new Date(c.modified).toLocaleDateString(locale)),
        );
      })),
    );
    types.replaceChildren(...exts.slice(0, 9).map((e) =>
      h('li', null, h('button', { type: 'button', 'aria-pressed': String(hovered === e.ext), onclick: () => { hovered = hovered === e.ext ? '' : e.ext; draw(node); } },
        h('i', { class: `sw c${Math.min(COLOURS, rank.get(e.ext)!)}`, 'aria-hidden': 'true' }), h('span', null, e.ext ? `.${e.ext}` : t.noext), h('span', null, human(e.size))))));
    paint(node);
  }

  function paint(node: Node) {
    const width = map.clientWidth;
    const height = map.clientHeight;
    if (!width) return;
    map.setAttribute('viewBox', `0 0 ${width} ${height}`);
    const rects: SVGElement[] = [];
    const walk = (folder: Node, at: string, x: number, y: number, w: number, hgt: number) => {
      for (const [child, rx, ry, rw, rh] of squarify(folder.children!, (c) => c.size, x, y, w, hgt)) {
        const full = join(at, child.name);
        if (child.children) {
          if (rw >= 2 && rh >= 2) walk(child, full, rx, ry, rw, rh);
          continue;
        }
        const dim = hovered && extension(child.name) !== hovered;
        const rect = s('rect', { x: rx, y: ry, width: rw, height: rh, class: `c${colour(child.name)}${dim ? ' dim' : ''}${full === selected ? ' sel' : ''}` });
        rect.addEventListener('pointerenter', () => (info.textContent = `${full}, ${human(child.size)}`));
        rect.addEventListener('click', () => select(full));
        rect.addEventListener('dblclick', () => open(at));
        rects.push(rect);
        if (rw > 96 && rh > 34) rects.push(s('text', { x: rx + 6, y: ry + 16, class: dim ? 'dim' : '' }, child.name.length * 7 > rw - 8 ? `.${extension(child.name)}` : child.name));
      }
    };
    walk(node, path, 0, 0, width, height);
    map.replaceChildren(...rects);
  }

  function select(full: string) {
    selected = selected === full ? '' : full;
    const node = find(tree, path)!;
    const file = find(tree, full);
    if (file) info.textContent = `${full}, ${human(file.size)}`;
    draw(node);
  }

  function analyse() {
    clearInterval(timer);
    const end = () => {
      clearInterval(timer);
      scan.disabled = false;
      open(path);
    };
    if (still) return end();
    scan.disabled = true;
    let step = 0;
    timer = window.setInterval(() => {
      step++;
      status.textContent = t.scanning(number(Math.round((tree.files * step) / 12)));
      if (step === 12) end();
    }, 120);
  }

  new ResizeObserver(() => paint(find(tree, path)!)).observe(map);
  open('/');
  return element;
}
