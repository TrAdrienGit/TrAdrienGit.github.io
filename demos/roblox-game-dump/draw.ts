/** Canvas drawing: a chunk as a small shaded tile of the map, and one chunk as a stack of blocks. */
import { CHUNK, TEXT_ID } from './world';

/** neige, forest, plain, lac, desert, basalt, montagne. */
export const COLOURS: [number, number, number][] = [
  [233, 240, 244], [45, 110, 62], [150, 195, 80], [58, 126, 200], [230, 198, 112], [86, 80, 96], [160, 134, 116],
];
const BLANK: [number, number, number] = [196, 170, 164];

export const css = (c: [number, number, number], k = 1) => `rgb(${c.map((v) => Math.min(255, Math.round(v * k))).join(',')})`;

/** ids: biome per column; 0 means blank while spreading (`spreading`), snow otherwise. */
export function tile(ids: ArrayLike<number>, tops: Uint8Array, spreading: boolean): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = CHUNK;
  const context = canvas.getContext('2d')!;
  const image = context.createImageData(CHUNK, CHUNK);
  for (let i = 0; i < CHUNK; i++)
    for (let j = 0; j < CHUNK; j++) {
      const raw = ids[i * CHUNK + j];
      const id = raw >= TEXT_ID ? raw - TEXT_ID : raw;
      const colour = spreading && raw === 0 ? BLANK : COLOURS[id];
      // Light from the north-west, plus a little brighter with height.
      const h = tops[i * CHUNK + j];
      const slope = h - tops[Math.max(0, i - 1) * CHUNK + Math.max(0, j - 1)];
      const k = spreading ? 1 : 0.88 + Math.min(h, 24) * 0.008 + Math.max(-3, Math.min(3, slope)) * 0.07;
      const o = (j * CHUNK + i) * 4;
      for (let c = 0; c < 3; c++) image.data[o + c] = colour[c] * k;
      image.data[o + 3] = 255;
    }
  context.putImageData(image, 0, 0);
  return canvas;
}

/** The columns of one chunk, back to front. X goes down-right, Z down-left. */
export function blocks(context: CanvasRenderingContext2D, w: number, h: number, ids: ArrayLike<number>, tops: Uint8Array, mark: [number, number], spreading: boolean) {
  context.clearRect(0, 0, w, h);
  const highest = Math.max(...tops) + 1;
  const half = Math.min(w / (CHUNK * 2 + 1), (h - 6) / (CHUNK + highest + 1));
  const top = (h - half * (CHUNK + highest)) / 2 + half * highest;
  const x = (i: number, j: number) => w / 2 + (i - j) * half;
  const y = (i: number, j: number, level: number) => top + (i + j) * half * 0.5 - level * half;
  const face = (points: [number, number][], colour: string) => {
    context.fillStyle = colour;
    context.beginPath();
    points.forEach(([px, py], k) => (k ? context.lineTo(px, py) : context.moveTo(px, py)));
    context.closePath();
    context.fill();
  };
  context.lineWidth = 0.6;
  for (let i = 0; i < CHUNK; i++)
    for (let j = 0; j < CHUNK; j++) {
      const raw = ids[i * CHUNK + j];
      const colour = spreading && raw === 0 ? BLANK : COLOURS[raw >= TEXT_ID ? raw - TEXT_ID : raw];
      const level = tops[i * CHUNK + j] + 1;
      const marked = i === mark[0] && j === mark[1];
      const T: [number, number][] = [[x(i, j), y(i, j, level)], [x(i + 1, j), y(i + 1, j, level)], [x(i + 1, j + 1), y(i + 1, j + 1, level)], [x(i, j + 1), y(i, j + 1, level)]];
      face([T[3], T[2], [x(i + 1, j + 1), y(i + 1, j + 1, 0)], [x(i, j + 1), y(i, j + 1, 0)]], css(colour, 0.66));
      face([T[2], T[1], [x(i + 1, j), y(i + 1, j, 0)], [x(i + 1, j + 1), y(i + 1, j + 1, 0)]], css(colour, 0.5));
      face(T, marked ? '#ff2d1f' : css(colour));
      // One line between two cubes of the stack.
      context.strokeStyle = 'rgba(0,0,0,.22)';
      context.beginPath();
      for (let k = 0; k <= level; k++) {
        context.moveTo(x(i, j + 1), y(i, j + 1, k));
        context.lineTo(x(i + 1, j + 1), y(i + 1, j + 1, k));
        context.lineTo(x(i + 1, j), y(i + 1, j, k));
      }
      context.stroke();
    }
}
