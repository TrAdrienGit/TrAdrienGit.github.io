/** Draws one step of the generation, seen from above: a drawing board, north up. */
import { E, Kind, N, S, W, type Step, type Tile } from './generator';

export interface Ink {
  paper: string;
  ink: string;
  faint: string;
  red: string;
  kinds: Record<Kind, string>;
}

const SIDES = [N, E, S, W];

export function draw(ctx: CanvasRenderingContext2D, step: Step, width: number, height: number, w: number, h: number, ink: Ink, font: string) {
  ctx.clearRect(0, 0, w, h);
  const cell = Math.min((w - 12) / width, (h - 12) / height);
  const ox = (w - cell * width) / 2;
  const oy = (h - cell * height) / 2;
  const left = (i: number) => ox + i * cell;
  const top = (j: number) => oy + (height - 1 - j) * cell;

  // Construction lines of the board.
  ctx.strokeStyle = ink.faint;
  ctx.lineWidth = 0.5;
  ctx.beginPath();
  for (let i = 0; i <= width; i++) {
    ctx.moveTo(left(i), oy);
    ctx.lineTo(left(i), oy + height * cell);
  }
  for (let j = 0; j <= height; j++) {
    ctx.moveTo(ox, oy + j * cell);
    ctx.lineTo(ox + width * cell, oy + j * cell);
  }
  ctx.stroke();

  const tiles = step.tiles.filter((t): t is Tile => t !== null);
  const marking = step.method === 'CrawlerCheck' || tiles.some((t) => t.mark);
  const gap = Math.max(0.5, cell * 0.035);
  for (const t of tiles) {
    const x = left(t.i);
    const y = top(t.j);
    if (t.destroyed) {
      ctx.strokeStyle = ink.ink;
      ctx.globalAlpha = 0.4;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x + gap, y + cell - gap);
      ctx.lineTo(x + cell - gap, y + gap);
      ctx.stroke();
      ctx.globalAlpha = 1;
      continue;
    }
    ctx.fillStyle = ink.kinds[t.kind];
    ctx.fillRect(x + gap, y + gap, cell - gap * 2, cell - gap * 2);
    if (marking && step.built === 0) {
      // Reached by the check: a dot; not reached: a red cross.
      if (t.mark) {
        ctx.fillStyle = ink.ink;
        ctx.beginPath();
        ctx.arc(x + cell / 2, y + cell / 2, cell * 0.11, 0, Math.PI * 2);
        ctx.fill();
      } else if (step.note.type === 'unreachable' || step.note.type === 'loop') {
        ctx.strokeStyle = ink.red;
        ctx.lineWidth = Math.max(1.5, cell * 0.08);
        const r = cell * 0.2;
        ctx.beginPath();
        ctx.moveTo(x + cell / 2 - r, y + cell / 2 - r);
        ctx.lineTo(x + cell / 2 + r, y + cell / 2 + r);
        ctx.moveTo(x + cell / 2 + r, y + cell / 2 - r);
        ctx.lineTo(x + cell / 2 - r, y + cell / 2 + r);
        ctx.stroke();
      }
    }
  }

  // Which kind of room each block was given: E for the entrance, 1 to 4.
  ctx.fillStyle = ink.ink;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `700 ${Math.max(9, cell * 0.55)}px ${font}`;
  for (const t of tiles) {
    if (t.destroyed || t.kind === Kind.None || t.mark) continue;
    if (t.localI === 1 && t.localJ === 1) ctx.fillText(t.kind === Kind.Entrance ? 'E' : String(t.kind - 1), left(t.i) + cell / 2, top(t.j) + cell / 2);
  }

  const edge = (t: Tile, side: number): [number, number, number, number] => {
    const x = left(t.i);
    const y = top(t.j);
    return side === N ? [x, y, x + cell, y] : side === S ? [x, y + cell, x + cell, y + cell] : side === E ? [x + cell, y, x + cell, y + cell] : [x, y, x, y + cell];
  };
  const line = ([x1, y1, x2, y2]: [number, number, number, number]) => {
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  };
  ctx.lineCap = 'square';
  for (const t of tiles) {
    if (t.destroyed) continue;
    for (const side of SIDES) {
      // Flags noted on the tile are pencil strokes; placed walls are solid.
      const placedOuter = step.built >= 1 && t.wallOut[side];
      const placedInner = step.built >= 2 && t.wallIn[side];
      if (placedOuter || placedInner) {
        ctx.strokeStyle = ink.ink;
        ctx.lineWidth = Math.max(2, cell * (placedOuter ? 0.26 : 0.16));
        line(edge(t, side));
      } else if (step.built === 0 && (t.wallOut[side] || t.wallIn[side])) {
        ctx.strokeStyle = ink.ink;
        ctx.lineWidth = Math.max(1, cell * (t.wallOut[side] ? 0.13 : 0.08));
        line(edge(t, side));
      }
    }
  }

  // Doors: an opening with its leaf and swing.
  ctx.lineCap = 'butt';
  for (const t of tiles) {
    if (t.destroyed) continue;
    for (const side of [N, E]) if (t.door[side]) door(t, side, ink.ink);
    for (const side of [S, W]) {
      const [di, dj] = side === S ? [0, -1] : [-1, 0];
      if (t.door[side] && !tiles.some((o) => o.i === t.i + di && o.j === t.j + dj && o.door[(side + 2) % 4])) door(t, side, ink.ink);
    }
    if (t.entry) door(t, S, ink.red);
  }

  function door(t: Tile, side: number, colour: string) {
    const [x1, y1, x2, y2] = edge(t, side);
    const [dx, dy] = [(x2 - x1) / cell, (y2 - y1) / cell];
    const [ax, ay] = [x1 + dx * cell * 0.14, y1 + dy * cell * 0.14];
    const [bx, by] = [x1 + dx * cell * 0.86, y1 + dy * cell * 0.86];
    ctx.strokeStyle = ink.paper;
    ctx.lineWidth = Math.max(3, cell * 0.3);
    line([ax, ay, bx, by]);
    const length = cell * 0.72;
    const start = Math.atan2(by - ay, bx - ax);
    const turn = side === N || side === W ? -Math.PI / 2 : Math.PI / 2;
    ctx.strokeStyle = colour;
    ctx.lineWidth = Math.max(1.5, cell * 0.09);
    line([ax, ay, ax + Math.cos(start + turn) * length, ay + Math.sin(start + turn) * length]);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(ax, ay, length, start, start + turn, turn < 0);
    ctx.stroke();
  }

  const note = step.note;
  if (note.type === 'newDoor' || note.type === 'doubleDoor') {
    ctx.strokeStyle = ink.red;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(left(note.i) + cell / 2, top(note.j) + cell / 2, cell * 1.15, 0, Math.PI * 2);
    ctx.stroke();
  }
}
