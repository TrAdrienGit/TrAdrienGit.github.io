/** The invented game, drawn at 1920 × 1080 so that the program's zones fall on its interface. */
import { s } from '../_kit/dom';
import { UNITS, type Stage } from './data';

const text = (x: number, y: number, size: number, value: string, extra: Record<string, unknown> = {}) =>
  s('text', { x, y, 'font-size': size, fill: '#eef4f0', 'font-weight': 700, ...extra }, value);
const rect = (x: number, y: number, width: number, height: number, fill: string, extra: Record<string, unknown> = {}) =>
  s('rect', { x, y, width, height, fill, ...extra });
const hex = (cx: number, cy: number, r: number, extra: Record<string, unknown>) =>
  s('polygon', { points: [0, 1, 2, 3, 4, 5].map((i) => `${cx + r * Math.sin((i * Math.PI) / 3)},${cy - r * 0.78 * Math.cos((i * Math.PI) / 3)}`).join(' '), ...extra });

/** A piece: a faceted token in the colour of its unit, with its initial. */
function piece(x: number, y: number, unit: number, size: number) {
  const { name, hue, cost } = UNITS[unit];
  return s('g', null,
    s('ellipse', { cx: x, cy: y + size * 0.62, rx: size * 0.75, ry: size * 0.24, fill: '#0008' }),
    s('polygon', { points: `${x},${y - size} ${x + size * 0.72},${y - size * 0.3} ${x + size * 0.5},${y + size * 0.6} ${x - size * 0.5},${y + size * 0.6} ${x - size * 0.72},${y - size * 0.3}`, fill: `hsl(${hue} 55% 46%)` }),
    s('polygon', { points: `${x},${y - size} ${x + size * 0.72},${y - size * 0.3} ${x},${y - size * 0.05} ${x - size * 0.72},${y - size * 0.3}`, fill: `hsl(${hue} 70% 68%)` }),
    text(x, y + size * 0.4, size * 0.6, name[0], { 'text-anchor': 'middle' }),
    rect(x - size * 0.6, y - size * 1.4, size * 1.2, 9, '#061014'),
    rect(x - size * 0.6 + 2, y - size * 1.4 + 2, size * 1.2 - 4, 5, cost > 3 ? '#e8b64a' : '#4fd08a'),
  );
}

export function board(stage: Stage, onBuy: (slot: number) => void, bought: ReadonlySet<number>, words: { buy: (name: string, cost: number) => string; refresh: string; buyXp: string; level: string; sold: string }, onSide: (action: 'xp' | 'refresh') => void) {
  const cells = [];
  for (let row = 0; row < 4; row++)
    for (let col = 0; col < 7; col++) cells.push(hex(590 + col * 124 + (row % 2) * 62, 370 + row * 100, 68, { fill: row < 2 ? '#1d4a55' : '#24606a', stroke: '#6fb4ae', 'stroke-width': 2, opacity: 0.85 }));
  const at = (col: number, row: number) => [590 + col * 124 + (row % 2) * 62, 370 + row * 100 + 0] as const;

  /** A part of the game that answers to clicks: the drawing, covered by a named button of the same size. */
  const clickable = (label: string, box: [number, number, number, number], action: () => void, ...content: SVGElement[]) => {
    const g = rect(...box, 'transparent', { class: 'shop-card', rx: 6, role: 'button', tabindex: 0, 'aria-label': label });
    g.addEventListener('click', action);
    g.addEventListener('keydown', (event) => {
      const { key } = event as KeyboardEvent;
      if (key === 'Enter' || key === ' ') { event.preventDefault(); action(); }
    });
    return s('g', null, s('g', { 'aria-hidden': 'true' }, ...content), g);
  };

  const shop = stage.shop.map((unit, slot) => {
    const x = [480, 683, 884, 1086, 1287][slot] - 6;
    const u = UNITS[unit];
    if (bought.has(slot)) return s('g', null, rect(x, 932, 190, 144, '#0b1c24', { rx: 6 }), text(x + 95, 1010, 24, words.sold, { 'text-anchor': 'middle', fill: '#86a7ab' }));
    return clickable(words.buy(u.name, u.cost), [x, 932, 190, 144], () => onBuy(slot),
      rect(x, 932, 190, 144, `hsl(${u.hue} 40% 24%)`, { rx: 6 }),
      s('polygon', { points: `${x},${932} ${x + 190},${932} ${x + 190},${980} ${x},${1030}`, fill: `hsl(${u.hue} 55% 38%)` }),
      piece(x + 132, 986, unit, 36),
      text(x + 12, 962, 21, u.traits[0]), text(x + 12, 990, 21, u.traits[1]),
      rect(x, 1038, 190, 38, '#07151c'),
      text(x + 10, 1063, 23, u.name), text(x + 172, 1063, 23, String(u.cost), { 'text-anchor': 'end', fill: '#f2cf6b' }),
    );
  });

  return s('g', null,
    rect(0, 0, 1920, 1080, '#0f3340'),
    s('polygon', { points: '420,150 1500,150 1700,860 220,860', fill: '#17444f' }),
    s('polygon', { points: '470,190 1450,190 1620,820 300,820', fill: '#10333e' }),
    ...[[250, 210], [1670, 210], [160, 790], [1760, 790]].map(([x, y]) => s('g', null,
      s('polygon', { points: `${x},${y - 130} ${x + 42},${y} ${x},${y + 30} ${x - 42},${y}`, fill: '#2b7480' }),
      s('polygon', { points: `${x},${y - 130} ${x + 42},${y} ${x},${y - 10}`, fill: '#56b4b0' }))),
    cells,
    stage.board.map(([unit, col, row]) => piece(...at(col, row), unit, 50)),
    rect(360, 770, 1200, 78, '#0c2832', { rx: 10 }),
    stage.bench.map((unit, i) => piece(430 + i * 128, 808, unit, 38)),

    rect(800, 8, 320, 54, '#07151c', { rx: 8 }),
    text(960, 45, 30, stage.round, { 'text-anchor': 'middle' }),
    stage.traits.map(([name, count, goal], i) => {
      const y = [289, 340, 390, 440, 491, 541, 591, 642, 692][i];
      return s('g', null,
        rect(24, y - 6, 196, 42, '#07151ccc', { rx: 4 }),
        text(63, y + 24, 24, String(count), { 'text-anchor': 'middle', fill: '#f2cf6b' }),
        text(84, y + 13, 18, name), text(84, y + 31, 15, goal, { fill: '#9fc2c4', 'font-weight': 500 }));
    }),
    ['Nacre', 'Galet', 'Vous', 'Ambre', 'Silex'].map((name, i) => s('g', null,
      rect(1690, 270 + i * 74, 200, 56, name === 'Vous' ? '#1f5965' : '#07151ccc', { rx: 6 }),
      text(1708, 306 + i * 74, 24, name), text(1872, 306 + i * 74, 24, String([92, 84, 71, 66, 40][i]), { 'text-anchor': 'end' }))),

    rect(259, 870, 1233, 210, '#06131a'),
    text(272, 902, 26, `${words.level} ${stage.level}`),
    text(420, 901, 19, stage.xp, { 'text-anchor': 'middle', fill: '#9fc2c4' }),
    rect(831, 878, 93, 34, '#12323d', { rx: 6 }),
    s('circle', { cx: 852, cy: 895, r: 10, fill: '#f2cf6b' }),
    text(890, 904, 27, String(stage.gold), { 'text-anchor': 'middle' }),
    clickable(words.buyXp, [268, 932, 200, 68], () => onSide('xp'), rect(268, 932, 200, 68, '#153f4c', { rx: 6 }), text(286, 975, 25, words.buyXp)),
    clickable(words.refresh, [268, 1008, 200, 68], () => onSide('refresh'), rect(268, 1008, 200, 68, '#4a3a16', { rx: 6 }), text(286, 1051, 25, words.refresh)),
    shop,
  );
}
