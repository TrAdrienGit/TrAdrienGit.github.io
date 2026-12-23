// Invented reference images: store shelves with products, empty slots and price labels, and where each of them is.
import { random } from '../_kit/random';

export const WIDTH = 640;
export const HEIGHT = 420;
export const SHELVES = [128, 262, 396] as const;

export const CLASSES = ['product', 'gap', 'label'] as const;
export type Cls = (typeof CLASSES)[number];
export type Condition = 'normal' | 'dim' | 'glare' | 'dense';
export type Shape = 'carton' | 'can' | 'bottle' | 'pouch';

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}
export interface Product extends Box {
  shape: Shape;
  style: number;
  hidden: boolean;
}
export interface Truth {
  cls: Cls;
  box: Box;
  /** Partly covered by a promotion flag: harder to find. */
  hidden: boolean;
}
export interface Label extends Box {
  price: string;
}
export interface Scene {
  id: number;
  condition: Condition;
  products: Product[];
  labels: Label[];
  flags: Box[];
  truths: Truth[];
}

const CONDITIONS: Condition[] = ['normal', 'normal', 'dim', 'normal', 'glare', 'dense'];
const SHAPES: Shape[] = ['carton', 'can', 'bottle', 'pouch'];
export const STYLES = 8;

const SIZE: Record<Shape, { w: [number, number]; h: [number, number] }> = {
  carton: { w: [46, 66], h: [74, 100] },
  can: { w: [34, 44], h: [46, 64] },
  bottle: { w: [28, 36], h: [86, 104] },
  pouch: { w: [50, 64], h: [62, 84] },
};

export function scene(id: number): Scene {
  const r = random(977 + id * 131);
  const condition = CONDITIONS[(id - 1) % CONDITIONS.length];
  const products: Product[] = [];
  const labels: Label[] = [];
  const flags: Box[] = [];
  const truths: Truth[] = [];
  const emptyShelf = r.int(0, 2);
  const secondEmpty = r.next() < 0.5 ? r.int(0, 2) : -1;
  const scale = condition === 'dense' ? 0.84 : 1;

  SHELVES.forEach((floor, shelf) => {
    let x = 16;
    let group = 0;
    // Position of the empty slot on this shelf, as a group number.
    const gapAt = shelf === emptyShelf || shelf === secondEmpty ? r.int(1, 3) : -1;
    while (x < WIDTH - 60) {
      const shape = r.pick(SHAPES);
      const style = r.int(0, STYLES - 1);
      const w = Math.round(r.between(...SIZE[shape].w) * scale);
      const h = Math.round(r.between(...SIZE[shape].h));
      const facings = r.int(1, shape === 'can' || shape === 'bottle' ? 3 : 2);
      const start = x;
      if (group === gapAt) {
        const width = Math.min(Math.round(r.between(58, 84)), WIDTH - 16 - x);
        truths.push({ cls: 'gap', box: { x: x + 2, y: floor - 86, w: width - 4, h: 86 }, hidden: false });
        x += width;
      } else {
        for (let i = 0; i < facings && x + w <= WIDTH - 16; i++) {
          const product: Product = { x, y: floor - h, w, h, shape, style, hidden: false };
          products.push(product);
          x += w + (condition === 'dense' ? 1 : 4);
        }
      }
      if (x === start) break;
      if (x - start >= 40) {
        const label = { x: Math.round((start + x) / 2) - 18, y: floor + 3, w: 36, h: 15, price: `${r.int(0, 6)},${r.int(0, 9)}9` };
        labels.push(label);
        truths.push({ cls: 'label', box: { x: label.x, y: label.y, w: label.w, h: label.h }, hidden: false });
      }
      group++;
      x += condition === 'dense' ? 4 : 10;
    }
  });

  // Promotion flags hang from the shelf above and cover the top of one or two products.
  const covered = r.int(0, 2);
  for (let i = 0; i < covered; i++) {
    const target = r.pick(products);
    if (target.hidden) continue;
    target.hidden = true;
    flags.push({ x: target.x - 3, y: target.y - 6, w: Math.max(30, target.w * 0.8), h: target.h * 0.36 });
  }
  for (const p of products) truths.push({ cls: 'product', box: { x: p.x, y: p.y, w: p.w, h: p.h }, hidden: p.hidden });
  return { id, condition, products, labels, flags, truths };
}

export const scenes = (count = 24): Scene[] => Array.from({ length: count }, (_, i) => scene(i + 1));
