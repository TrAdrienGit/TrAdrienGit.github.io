// Every picture of the invented team, drawn in SVG from the file path stored in the model.
import { s } from '../_kit/dom';
import { random } from '../_kit/random';
import { hash } from '../_kit/emblem';

const name = (path: string) => path.split('/').pop()!.replace(/\.\w+$/, '');

const svg = (box: string, ...children: Parameters<typeof s>[2][]) => s('svg', { viewBox: box, preserveAspectRatio: 'xMidYMid slice', 'aria-hidden': 'true', class: 'art' }, ...children);
const rect = (x: number, y: number, width: number, height: number, fill: string, rx = 0) => s('rect', { x, y, width, height, fill, rx });
const dot = (cx: number, cy: number, r: number, fill: string) => s('circle', { cx, cy, r, fill });
const path = (d: string, fill: string, extra: Record<string, unknown> = {}) => s('path', { d, fill, ...extra });
const line = (d: string, stroke: string, width = 2) => s('path', { d, fill: 'none', stroke, 'stroke-width': width, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' });

const CORAL = '#e4633f', PEACH = '#f3c9b5', CREAM = '#fbf1e6', INK = '#2a120a', TEAL = '#1f6f6a', MINT = '#a9d6c4', SUN = '#f2b53c', NIGHT = '#1c2448', BLUE = '#4a6fb5', LEAF = '#3f7d4a';

const PORTRAITS = {
  'maia-quillon': { ground: CORAL, skin: '#c98a66', hair: INK, coat: CREAM, accent: SUN },
  'teo-varangue': { ground: TEAL, skin: '#8d5a3c', hair: '#1b0f0a', coat: SUN, accent: MINT },
  'lior-besset': { ground: SUN, skin: '#f0c3a4', hair: '#a8432a', coat: NIGHT, accent: CREAM },
} as const;

function portrait(who: keyof typeof PORTRAITS) {
  const c = PORTRAITS[who];
  const back =
    who === 'maia-quillon' ? [dot(100, 104, 62, c.hair), dot(150, 58, 24, c.hair)]
    : who === 'lior-besset' ? [path('M42 110C36 40 90 28 120 40c44 6 56 52 44 120l-22 20H58z', c.hair)]
    : [];
  const front =
    who === 'maia-quillon' ? [path('M56 92c4-38 30-48 56-44 22 4 34 20 33 44-30 2-50-14-58-26-6 14-16 24-31 26z', c.hair), dot(147, 130, 5, c.accent)]
    : who === 'teo-varangue' ? [path('M55 96c-8-44 24-60 52-57 30 2 46 24 38 58-6-18-10-24-14-28-18 6-50 6-64-4-6 8-10 18-12 31z', c.hair), line('M72 108h22m12 0h22M94 108q6-6 12 0', INK, 3), dot(83, 108, 12, 'none')]
    : [path('M54 100c0-44 30-60 62-54 24 6 34 26 32 50-24-4-52-18-62-34-8 18-18 30-32 38z', c.hair)];
  return svg('0 0 200 240',
    rect(0, 0, 200, 240, c.ground),
    who === 'teo-varangue' ? [dot(38, 44, 70, c.accent), dot(38, 44, 40, c.ground)] : who === 'lior-besset' ? line('M-10 60q55-60 110 0t110 0M-10 84q55-60 110 0t110 0', c.accent, 7) : dot(30, 200, 74, c.accent),
    back,
    rect(86, 140, 28, 40, c.skin, 12),
    path('M20 240c4-50 40-70 66-72q14 14 28 0c26 2 62 22 66 72z', c.coat),
    path('M58 104c0-34 18-52 42-52s42 18 42 52-18 54-42 54-42-20-42-54z', c.skin),
    front,
    dot(83, 108, 3.6, INK), dot(117, 108, 3.6, INK),
    line('M100 112v14h-6M88 138q12 9 24 0', INK, 3),
    who === 'teo-varangue' ? [s('circle', { cx: 83, cy: 108, r: 12, fill: 'none', stroke: INK, 'stroke-width': 3 }), s('circle', { cx: 117, cy: 108, r: 12, fill: 'none', stroke: INK, 'stroke-width': 3 })] : [],
  );
}

const leaf = (x: number, y: number, angle: number, size: number, fill: string) =>
  path('M0 0C10-14 34-14 46 0C34 14 10 14 0 0Z', fill, { transform: `translate(${x} ${y}) rotate(${angle}) scale(${size})` });

/** One drawing per project; the variant (end of the file name) changes the framing. */
function scene(project: string, detail: boolean, moving: boolean) {
  const r = random(hash(project));
  const move = (kind: string, delay = 0) => (moving ? { class: `mv ${kind}`, style: `animation-delay:${delay}s` } : {});
  const g = (props: Record<string, unknown>, ...children: Parameters<typeof s>[2][]) => s('g', props, ...children);
  switch (project) {
    case 'herbier': return [
      rect(0, 0, 400, 220, MINT), dot(detail ? 90 : 320, 66, 52, CREAM),
      ...[60, 150, 250, 335].map((x, i) => {
        const h = 90 + (i % 2) * 45 + (detail ? 20 : 0);
        return g(move('grow', i * 0.3), line(`M${x} 220q${i % 2 ? 14 : -14}-${h / 2} 0-${h}`, TEAL, 3),
          [0, 1, 2].flatMap((k) => [leaf(x, 205 - k * h / 3.4, -150, 0.8 - k * 0.12, LEAF), leaf(x, 190 - k * h / 3.4, -30, 0.8 - k * 0.12, TEAL)]),
          [0, 72, 144, 216, 288].map((a) => leaf(x, 220 - h, a, 0.45, i % 2 ? SUN : CORAL)), dot(x, 220 - h, 6, INK));
      }),
    ];
    case 'maree': return [
      rect(0, 0, 400, 220, NIGHT), dot(detail ? 110 : 300, 58, 30, CREAM), dot(detail ? 122 : 312, 50, 26, NIGHT),
      ...[...Array(14)].map(() => dot(r.between(10, 390), r.between(8, 90), r.between(1, 2.2), CREAM)),
      ...[[118, BLUE], [142, TEAL], [168, MINT]].map(([y, fill], i) =>
        g(move('sway', i * -1.4), path(`M-80 ${y}q40-22 80 0t80 0t80 0t80 0t80 0t80 0t80 0V230H-80Z`, String(fill)))),
      path('M0 196q90-26 200-6t200-8v40H0z', PEACH),
      detail ? line('M250 204l6-22m-6 0h14M290 206l4-16', INK, 3) : [],
    ];
    case 'trame': return [
      rect(0, 0, 400, 220, PEACH),
      ...[...Array(10)].map((_, i) => rect(i * 40 + 6, 0, 28, 220, i % 3 ? TEAL : CORAL)),
      g(move('shuttle'), [...Array(6)].flatMap((_, row) => [...Array(12)].map((_, i) =>
        (i + row) % (detail ? 3 : 2) === 0 ? rect(i * 40 - 40, row * 38 + 8, 40, 24, row % 2 ? SUN : CREAM, 3) : null))),
    ];
    case 'cadran': return [
      rect(0, 0, 400, 220, TEAL), dot(detail ? 120 : 260, 130, 150, MINT), dot(detail ? 120 : 260, 130, 92, CREAM),
      ...[...Array(7)].map((_, i) => {
        const a = (i / 7) * Math.PI * 2, x = detail ? 120 : 260;
        return dot(x + Math.cos(a) * 68, 130 + Math.sin(a) * 68, i === 2 ? 13 : 7, i === 2 ? CORAL : INK);
      }),
      g({ ...move('spin'), style: `transform-origin:${detail ? 120 : 260}px 130px` }, line(`M${detail ? 120 : 260} 130v-52`, INK, 7)),
      dot(detail ? 120 : 260, 130, 9, SUN),
      rect(28, 36, 46, 10, CREAM, 3), rect(28, 58, 70, 10, SUN, 3), rect(28, 80, 36, 10, CORAL, 3),
    ];
    case 'bivouac': return [
      rect(0, 0, 400, 220, NIGHT),
      ...[...Array(26)].map((_, i) => g(move('twinkle', i % 5 * -0.5), dot(r.between(10, 390), r.between(8, 100), r.between(1, 2.4), CREAM))),
      dot(detail ? 330 : 80, 56, 24, SUN),
      path('M0 180L90 70l60 70 80-100 100 110 70-60v130H0z', BLUE),
      path('M0 190q120-44 220-14t180-8v52H0z', TEAL),
      g(detail ? { transform: 'translate(-70 -60) scale(1.3)' } : {}, path('M180 200l46-70 46 70z', CORAL), path('M226 130l16 70h-32z', INK), line('M172 204h112', CREAM, 3),
        dot(312, 190, 9, SUN), path('M304 192q8-30 16 0z', SUN, move('flame'))),
    ];
    default: return [
      rect(0, 0, 400, 220, SUN),
      ...[0, 1, 2, 3, 4].map((i) => line(`M0 ${76 + i * 18}H400`, INK, 2)),
      detail
        ? line('M110 180c-30-10-24-52 10-52 30 0 36 46 0 56-46 6-58-46-18-84 34-32 28-70 12-70s-24 28-12 76l24 96c6 26-28 30-32 12', INK, 7)
        : [[80, 148], [150, 121], [220, 139], [290, 103], [350, 130]].map(([x, y], i) =>
          g(move('bob', i * -0.35), s('ellipse', { cx: x, cy: y, rx: 14, ry: 10, fill: i % 2 ? CORAL : INK, transform: `rotate(-20 ${x} ${y})` }), line(`M${x + 12} ${y - 3}v-52`, INK, 3))),
    ];
  }
}

export function art(file: string): SVGSVGElement {
  const key = name(file);
  if (key in PORTRAITS) return portrait(key as keyof typeof PORTRAITS);
  const [project] = key.split('-');
  return svg('0 0 400 220', scene(project, key.includes('-') && !/\.(gif|mp4)$/.test(file), /\.(gif|mp4)$/.test(file)));
}
