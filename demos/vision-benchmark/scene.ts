// Draws one reference image as SVG.
import { s } from '../_kit/dom';
import { HEIGHT, SHELVES, WIDTH, type Product, type Scene } from './data';

/** Front colour and mark colour of the invented packagings. */
const LOOKS = [
  ['#b8432f', '#ffe9c9'], ['#1f5f8b', '#ffd166'], ['#2f7d4f', '#f4f1de'], ['#e2a12b', '#4a2410'],
  ['#6d4c7d', '#f6d5e5'], ['#e8e2d6', '#9b3d2c'], ['#263238', '#8fd0c4'], ['#d46a8c', '#fff4f0'],
] as const;

function product({ x, y, w, h, shape, style }: Product) {
  const [front, mark] = LOOKS[style];
  const cx = x + w / 2;
  const emblem = style % 3 === 0
    ? s('circle', { cx, cy: y + h * 0.56, r: Math.min(w, h) * 0.2, fill: mark })
    : style % 3 === 1
      ? s('path', { d: `M${cx} ${y + h * 0.4}l${w * 0.24} ${h * 0.17}-${w * 0.24} ${h * 0.17}-${w * 0.24}-${h * 0.17}z`, fill: mark })
      : s('rect', { x: x + 3, y: y + h * 0.46, width: w - 6, height: h * 0.18, fill: mark });
  const line = s('rect', { x: x + w * 0.22, y: y + h * 0.78, width: w * 0.56, height: 3, fill: mark, opacity: 0.75 });
  if (shape === 'carton') return s('g', null, s('rect', { x, y, width: w, height: h, rx: 2, fill: front }), s('rect', { x, y, width: w, height: h * 0.14, fill: '#000', opacity: 0.18 }), emblem, line);
  if (shape === 'can') return s('g', null, s('rect', { x, y: y + 2, width: w, height: h - 2, rx: 5, fill: front }), s('rect', { x: x + 2, y, width: w - 4, height: 6, rx: 3, fill: '#b9bec3' }), s('rect', { x: x + 2, y: y + h - 4, width: w - 4, height: 4, rx: 2, fill: '#b9bec3' }), emblem, line);
  if (shape === 'bottle')
    return s('g', null,
      s('rect', { x: cx - w * 0.17, y, width: w * 0.34, height: h * 0.1, rx: 1.5, fill: mark }),
      s('path', { d: `M${cx - w * 0.17} ${y + h * 0.1}h${w * 0.34}v${h * 0.09}q${w * 0.33} ${h * 0.07} ${w * 0.33} ${h * 0.18}V${y + h}H${x}V${y + h * 0.37}q0-${h * 0.11} ${w * 0.33}-${h * 0.18}z`, fill: front }),
      emblem, line);
  return s('g', null,
    s('path', { d: `M${x + 4} ${y}H${x + w - 4}L${x + w - 2} ${y + 9}Q${x + w + 1} ${y + h * 0.6} ${x + w - 1} ${y + h}H${x + 1}Q${x - 1} ${y + h * 0.6} ${x + 2} ${y + 9}Z`, fill: front }),
    s('rect', { x: x + 4, y: y + 4, width: w - 8, height: 2, fill: mark, opacity: 0.6 }),
    emblem, line);
}

export function drawScene(scene: Scene): SVGGElement {
  const g = s('g', { 'aria-hidden': 'true' }, s('rect', { width: WIDTH, height: HEIGHT, fill: '#cfc8bd' }));
  for (let x = 40; x < WIDTH; x += 80) g.append(s('rect', { x, width: 3, height: HEIGHT, fill: '#bdb5a8' }));
  for (const floor of SHELVES) g.append(s('rect', { y: floor - 112, width: WIDTH, height: 10, fill: '#000', opacity: 0.12 }));
  for (const p of scene.products) g.append(product(p));
  for (const floor of SHELVES) g.append(s('rect', { y: floor, width: WIDTH, height: 20, fill: '#6f6a62' }), s('rect', { y: floor, width: WIDTH, height: 2, fill: '#e9e4da' }));
  for (const l of scene.labels) {
    g.append(
      s('rect', { x: l.x, y: l.y, width: l.w, height: l.h, rx: 1, fill: '#fffdf4' }),
      s('rect', { x: l.x + 3, y: l.y + 3, width: 12, height: 2, fill: '#555' }),
      s('rect', { x: l.x + 3, y: l.y + 8, width: 9, height: 4, fill: '#222' }),
      s('text', { x: l.x + l.w - 2.5, y: l.y + 11.5, 'text-anchor': 'end', 'font-size': 9.5, 'font-weight': 800, fill: '#1d1d1d' }, l.price),
    );
  }
  for (const f of scene.flags) {
    g.append(
      s('path', { d: `M${f.x} ${f.y}h${f.w}v${f.h}l-${f.w / 2}-6-${f.w / 2} 6z`, fill: '#ffd21f' }),
      s('rect', { x: f.x + 5, y: f.y + f.h * 0.3, width: f.w - 10, height: 4, fill: '#b3261e' }),
    );
  }
  if (scene.condition === 'dim') g.append(s('rect', { width: WIDTH, height: HEIGHT, fill: '#0b0f1c', opacity: 0.52 }));
  if (scene.condition === 'glare') {
    const x = 120 + ((scene.id * 97) % 340);
    g.append(s('path', { d: `M${x} 0h90L${x - 30} ${HEIGHT}h-90z`, fill: '#fff', opacity: 0.34 }), s('path', { d: `M${x + 115} 0h26L${x - 5} ${HEIGHT}h-26z`, fill: '#fff', opacity: 0.22 }));
  }
  return g;
}
