/** Colour marks and code glyphs: a colour is never the only signal. */
import { s } from '../_kit/dom';
import type { Color } from './rules';

/** Red triangle, green disc, blue square: the symbols the mod draws beside each colour. */
export function mark(color: Color | string): SVGSVGElement {
  const shape =
    color === 'red' ? s('path', { d: 'M8 1.5 15 14H1z' })
    : color === 'green' ? s('circle', { cx: 8, cy: 8, r: 6.6 })
    : s('rect', { x: 2, y: 2, width: 12, height: 12 });
  return s('svg', { viewBox: '0 0 16 16', class: `mark ${color}`, 'aria-hidden': 'true' }, shape);
}

/** Eye, key, wave, bolt, arch. */
const GLYPHS = [
  'M3 16q13-14 26 0q-13 14-26 0zM16 12a4 4 0 1 0 .1 0',
  'M11 6a5 5 0 1 0 .1 0M14 14l13 13M22 22l4-4M26 26l3-3',
  'M3 12q4-6 8 0t8 0t10-1M3 22q4-6 8 0t8 0t10-1',
  'M18 3 7 18h8l-2 11 12-16h-8z',
  'M6 28V15a10 10 0 0 1 20 0v13M12 28V16a4 4 0 0 1 8 0v12',
];
export const glyph = (index: number) => s('svg', { viewBox: '0 0 32 32', class: 'glyph', 'aria-hidden': 'true' }, s('path', { d: GLYPHS[index] }));
