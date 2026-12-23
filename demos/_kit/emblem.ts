import { s } from './dom';
import { random } from './random';

/** Two-colour pairs that stay distinct from each other at small sizes. */
const PAIRS = [
  ['#1d3b5c', '#ff9466'], ['#5a1f3d', '#ffc2a1'], ['#0f4c4a', '#9be3c3'], ['#6b2fb3', '#f3d34a'], ['#8a2b1d', '#f7dfb2'],
  ['#2b2f77', '#8fd3ff'], ['#33461c', '#d9e86b'], ['#7a1f4d', '#ff9ecb'], ['#1f1f2b', '#e8573f'], ['#8a5a12', '#fff0c2'],
  ['#0d3f7a', '#ffdf6b'], ['#3d3a36', '#c9f0e4'],
] as const;

export function hash(text: string): number {
  let value = 2166136261;
  for (let i = 0; i < text.length; i++) value = Math.imul(value ^ text.charCodeAt(i), 16777619);
  return value >>> 0;
}

/**
 * Invented crest made from a name: a mirrored mask on a flat ground. It stands for a creature, a character or a team
 * where the real project shows an artwork that belongs to someone else.
 */
export function emblem(name: string, options: { round?: boolean; pair?: number } = {}): SVGSVGElement {
  const r = random(hash(name));
  const [ground, ink] = PAIRS[options.pair ?? r.int(0, PAIRS.length - 1)];
  const half: [number, number][] = [[0, -r.between(12, 24)]];
  const corners = r.int(4, 6);
  for (let i = 1; i <= corners; i++) {
    const angle = -Math.PI / 2 + (i / (corners + 1)) * Math.PI;
    const reach = i % 2 === r.int(0, 1) ? r.between(20, 27) : r.between(11, 19);
    half.push([Math.cos(angle) * reach, Math.sin(angle) * reach]);
  }
  half.push([0, r.between(14, 25)]);
  const outline = [...half, ...half.slice(1, -1).reverse().map(([x, y]): [number, number] => [-x, y])];
  const path = (points: [number, number][]) => `M${points.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L')}Z`;

  const [ex, ey, tilt] = [r.between(5, 8.5), r.between(-5, 3), r.between(-3.5, 3.5)];
  const eye = (side: 1 | -1) => path([[side * (ex - 3), ey - tilt * 0.4], [side * (ex + 4), ey - 2.6 - tilt], [side * (ex + 3), ey + 1.8 - tilt * 0.6]]);
  const mark = r.int(0, 2);
  return s('svg', { viewBox: '-32 -32 64 64', class: 'emblem', 'aria-hidden': 'true' },
    options.round ? s('circle', { r: 32, fill: ground }) : s('rect', { x: -32, y: -32, width: 64, height: 64, fill: ground }),
    s('path', { d: path(outline), fill: ink }),
    s('path', { d: eye(1) + eye(-1), fill: ground }),
    mark === 0 && s('path', { d: `M0 ${ey + 7}l4 6-4 3-4-3z`, fill: ground }),
    mark === 1 && s('path', { d: `M0 -32l5 ${r.between(14, 20).toFixed(1)}h-10z`, fill: ground }),
    mark === 2 && s('path', { d: `M-5 ${ey + 9}h10l-2 3h-6z`, fill: ground }),
  );
}
