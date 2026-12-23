/** Procedural stand-ins for the pictures the real chain generates: three depth layers and cut-out elements. */
import { random } from '../_kit/random';

type C = CanvasRenderingContext2D;

export function canvas(w: number, h: number): [HTMLCanvasElement, C] {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  return [c, c.getContext('2d')!];
}

const vertical = (x: C, y0: number, y1: number, colors: string[]) => {
  const g = x.createLinearGradient(0, y0, 0, y1);
  colors.forEach((color, i) => g.addColorStop(i / (colors.length - 1), color));
  return g;
};

function ridge(x: C, W: number, H: number, base: number, amplitude: number, color: string, seed: number, sharp = false) {
  const r = random(seed);
  const steps = sharp ? 9 : 5;
  x.fillStyle = color;
  x.beginPath();
  x.moveTo(0, H);
  let y = base + (r.next() - 0.5) * amplitude;
  x.lineTo(0, y * H);
  for (let i = 1; i <= steps; i++) {
    const next = base + (r.next() - 0.5) * amplitude;
    if (sharp) x.lineTo((i / steps) * W, next * H);
    else x.bezierCurveTo(((i - 0.6) / steps) * W, y * H, ((i - 0.4) / steps) * W, next * H, (i / steps) * W, next * H);
    y = next;
  }
  x.lineTo(W, H);
  x.fill();
}

function stars(x: C, W: number, H: number, seed: number, count: number) {
  const r = random(seed);
  x.fillStyle = '#eef2ff';
  for (let i = 0; i < count; i++) {
    x.globalAlpha = r.between(0.2, 0.9);
    x.fillRect(r.next() * W, r.next() * H * 0.55, r.between(1, 2.4), r.between(1, 2.4));
  }
  x.globalAlpha = 1;
}

function clouds(x: C, W: number, H: number, seed: number, color: string) {
  const r = random(seed);
  for (let i = 0; i < 26; i++) {
    const px = r.next() * W, py = r.between(0.02, 0.5) * H, rx = r.between(0.18, 0.5) * W;
    x.save();
    x.translate(px, py);
    x.scale(1, 0.28);
    const g = x.createRadialGradient(0, 0, 0, 0, 0, rx);
    g.addColorStop(0, color);
    g.addColorStop(1, 'transparent');
    x.fillStyle = g;
    x.fillRect(-rx, -rx, rx * 2, rx * 2);
    x.restore();
  }
}

/** Far, middle and near layer of a background, chosen from the words of its prompt. */
export function background(prompt: string, seed: number, W: number, H: number): HTMLCanvasElement[] {
  const layers = [0, 1, 2].map(() => canvas(W, H));
  const [far, mid, near] = layers.map((l) => l[1]);
  const r = random(seed * 977 + 5);
  if (prompt.includes('rooftops')) {
    const deep = prompt.includes('deep blue');
    far.fillStyle = vertical(far, 0, H, deep ? ['#070b2a', '#152a5c', '#3b5a94'] : ['#141038', '#5a2f5e', '#e08a58']);
    far.fillRect(0, 0, W, H);
    stars(far, W, H, seed, deep ? 160 : 60);
    const roofs = (x: C, base: number, color: string, lit: number, offset: number) => {
      const rr = random(seed + offset);
      for (let px = -20; px < W; ) {
        const w = rr.between(0.1, 0.2) * W, top = (base + rr.between(-0.05, 0.05)) * H;
        x.fillStyle = color;
        x.fillRect(px, top, w + 1, H - top);
        x.beginPath();
        x.moveTo(px - 8, top);
        x.lineTo(px + w / 2, top - rr.between(0.02, 0.06) * H);
        x.lineTo(px + w + 8, top);
        x.fill();
        x.fillStyle = '#ffbe66';
        for (let wy = top + 14; wy < Math.min(H, top + H * 0.18); wy += 24)
          for (let wx = px + 10; wx < px + w - 12; wx += 22) if (rr.next() < lit) x.fillRect(wx, wy, 7, 11);
        px += w;
      }
    };
    roofs(mid, deep ? 0.82 : 0.68, deep ? '#18264c' : '#35213f', 0.22, 2);
    roofs(near, deep ? 0.92 : 0.83, deep ? '#0a1026' : '#160e22', 0.12, 3);
  } else if (prompt.includes('dunes')) {
    const night = prompt.includes('night dunes');
    far.fillStyle = vertical(far, 0, H * 0.72, night ? ['#03040f', '#111a3c', '#2c3d6e'] : ['#2b1140', '#b23a48', '#ffc46b']);
    far.fillRect(0, 0, W, H);
    if (night) stars(far, W, H, seed, 230);
    else {
      far.fillStyle = '#ffe9b0';
      far.beginPath();
      far.arc(W * r.between(0.35, 0.65), H * 0.6, W * 0.2, 0, Math.PI * 2);
      far.fill();
    }
    ridge(far, W, H, 0.66, 0.07, night ? '#232f58' : '#a8433c', seed + 1);
    ridge(mid, W, H, 0.76, 0.1, night ? '#141d3c' : '#6e2736', seed + 2);
    ridge(near, W, H, 0.9, 0.1, night ? '#070b1a' : '#2c0f22', seed + 3);
  } else {
    const rough = prompt.includes('black waves');
    far.fillStyle = vertical(far, 0, H, rough ? ['#05040f', '#1c1a3a', '#2e3352'] : ['#060a1f', '#17345e', '#4a7a94']);
    far.fillRect(0, 0, W, H);
    if (!rough) stars(far, W, H, seed, 130);
    clouds(far, W, H, seed + 4, rough ? '#4a466e88' : '#5a7aa055');
    far.fillStyle = vertical(far, H * 0.66, H, rough ? ['#1d2440', '#05060e'] : ['#2b5570', '#07121f']);
    far.fillRect(0, H * 0.66, W, H * 0.34);
    far.strokeStyle = '#a8c8e055';
    for (let i = 0; i < 150; i++) {
      const y = H * 0.665 + r.next() ** 2 * H * 0.33, x = r.next() * W, len = 8 + (y / H - 0.66) * 160;
      far.beginPath();
      far.moveTo(x, y);
      far.lineTo(x + len, y);
      far.stroke();
    }
    if (rough) {
      for (let i = 0; i < 3; i++) ridge(mid, W, H, 0.74 + i * 0.05, 0.07, ['#141a33', '#0e1328', '#090d1d'][i], seed + i);
      ridge(near, W, H, 0.9, 0.12, '#03040b', seed + 9, true);
    } else {
      mid.fillStyle = '#0c1a2c';
      mid.beginPath();
      mid.moveTo(W, H);
      mid.lineTo(W, H * 0.74);
      mid.lineTo(W * 0.78, H * 0.755);
      mid.lineTo(W * 0.6, H * 0.765);
      mid.lineTo(W * 0.48, H * 0.83);
      mid.lineTo(W * 0.56, H);
      mid.fill();
      ridge(near, W, H, 0.91, 0.1, '#03070f', seed + 9, true);
    }
  }
  return layers.map((l) => l[0]);
}

/** A cut-out element: a transparent picture with the subject only. */
export function sprite(name: string, seed: number): HTMLCanvasElement {
  const r = random(seed * 131 + 7);
  const size: Record<string, [number, number]> = { phare: [240, 640], barque: [320, 300], lanterne: [220, 320], astre: [320, 320], anneau: [320, 320], arche: [420, 500] };
  const [w, h] = size[name] ?? [300, 300];
  const [c, x] = canvas(w, h);
  const poly = (color: string | CanvasGradient, points: number[]) => {
    x.fillStyle = color;
    x.beginPath();
    for (let i = 0; i < points.length; i += 2) x.lineTo(points[i], points[i + 1]);
    x.fill();
  };
  if (name === 'phare') {
    poly('#0a1220', [20, 640, 60, 590, 180, 585, 225, 640]);
    poly('#e8e2d4', [72, 600, 92, 170, 148, 170, 168, 600]);
    poly('#a9b0bd', [128, 170, 148, 170, 168, 600, 138, 600]);
    for (const y of [260, 420]) poly('#b8432f', [88, y, 152, y, 155, y + 62, 85, y + 62]);
    poly('#141c2c', [70, 170, 170, 170, 170, 152, 70, 152]);
    poly('#ffe2a0', [88, 152, 152, 152, 152, 92, 88, 92]);
    x.fillStyle = '#141c2c';
    for (const px of [88, 118, 148]) x.fillRect(px - 2, 92, 5, 60);
    poly('#141c2c', [76, 92, 164, 92, 120, 40]);
    x.fillRect(117, 16, 6, 30);
  } else if (name === 'barque') {
    poly('#05080f', [20, 232, 300, 222, 252, 282, 66, 284]);
    x.fillStyle = '#05080f';
    x.fillRect(156, 16, 6, 214);
    poly('#d8d2c2', [168, 26, 270, 206, 168, 206]);
    poly('#8b93a8', [150, 52, 62, 208, 150, 208]);
  } else if (name === 'lanterne') {
    const red = seed === 9;
    const g = x.createRadialGradient(110, 190, 10, 110, 160, 130);
    g.addColorStop(0, '#fff2c0');
    g.addColorStop(0.55, red ? '#f0603c' : '#ffa644');
    g.addColorStop(1, red ? '#8a1f2a' : '#b9501e');
    x.fillStyle = g;
    x.beginPath();
    x.moveTo(60, 50);
    x.bezierCurveTo(0, 90, 10, 220, 66, 262);
    x.lineTo(154, 262);
    x.bezierCurveTo(210, 220, 220, 90, 160, 50);
    x.fill();
    x.strokeStyle = '#5a1a1a66';
    x.lineWidth = 3;
    for (const dx of [-52, -20, 20, 52]) {
      x.beginPath();
      x.moveTo(110 + dx * 0.6, 50);
      x.bezierCurveTo(110 + dx * 1.8, 100, 110 + dx * 1.8, 220, 110 + dx * 0.6, 262);
      x.stroke();
    }
    x.fillStyle = '#2a1410';
    x.fillRect(56, 38, 108, 14);
    x.fillRect(62, 260, 96, 12);
    x.fillRect(107, 272, 5, 44);
  } else if (name === 'astre') {
    x.fillStyle = '#eef0f8';
    x.beginPath();
    x.arc(160, 160, 150, 0, Math.PI * 2);
    x.fill();
    x.fillStyle = '#c4cbe066';
    for (let i = 0; i < 14; i++) {
      x.beginPath();
      x.arc(r.between(70, 250), r.between(70, 250), r.between(6, 32), 0, Math.PI * 2);
      x.fill();
    }
  } else if (name === 'anneau') {
    x.strokeStyle = '#ffd880';
    x.lineWidth = 9;
    x.beginPath();
    x.arc(160, 160, 140, 0, Math.PI * 2);
    x.stroke();
    x.lineWidth = 3;
    x.beginPath();
    x.arc(160, 160, 112, 0.3, Math.PI * 1.7);
    x.stroke();
    poly('#fff1c4', [160, 2, 176, 22, 160, 42, 144, 22]);
  } else {
    x.fillStyle = '#1c0a18';
    x.beginPath();
    x.moveTo(30, 500);
    x.lineTo(44, 200);
    x.bezierCurveTo(50, 40, 130, 10, 210, 10);
    x.bezierCurveTo(290, 10, 370, 40, 376, 200);
    x.lineTo(390, 500);
    x.lineTo(300, 500);
    x.lineTo(296, 220);
    x.bezierCurveTo(292, 120, 250, 100, 210, 100);
    x.bezierCurveTo(170, 100, 128, 120, 124, 220);
    x.lineTo(120, 500);
    x.fill();
    x.strokeStyle = '#ffb47055';
    x.lineWidth = 4;
    for (let i = 0; i < 9; i++) {
      const y = 220 + i * 31;
      x.beginPath();
      x.moveTo(36, y);
      x.lineTo(r.between(80, 118), y + r.between(-4, 4));
      x.moveTo(302, y + 14);
      x.lineTo(r.between(340, 382), y + 14);
      x.stroke();
    }
  }
  return c;
}
