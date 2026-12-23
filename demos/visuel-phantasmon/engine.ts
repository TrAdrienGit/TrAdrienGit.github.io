/** Port of renderer/src/engine.ts: draws the timeline at any time t, the same t always giving the same picture. */
import { background, canvas, sprite } from './art';
import { shotAt, type Element, type Scene, type Shot, type Timeline } from './scene';

type C = CanvasRenderingContext2D;
const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const EASE = {
  linear: (k: number) => k,
  inOutSine: (k: number) => -(Math.cos(Math.PI * k) - 1) / 2,
  outCubic: (k: number) => 1 - (1 - k) ** 3,
  inCubic: (k: number) => k * k * k,
};
const hash = (n: number) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};
const noise = (t: number) => {
  const i = Math.floor(t), f = t - i;
  return lerp(hash(i), hash(i + 1), f * f * (3 - 2 * f));
};
const rgba = (hex: string, a: number) => {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
};
const PARTICLES = {
  embers: { n: 70, color: '#ff8a30', vy: -0.07, vx: 0.015, size: 5, glow: 12, life: 9 },
  sparks: { n: 90, color: '#ffd27a', vy: -0.18, vx: 0.05, size: 3.5, glow: 8, life: 4 },
  dust: { n: 90, color: '#d8d0c0', vy: 0.005, vx: 0.006, size: 3, glow: 0, life: 14 },
  snow: { n: 160, color: '#ffffff', vy: 0.06, vx: 0.01, size: 4.5, glow: 2, life: 18 },
  wisps: { n: 26, color: '#9fd0ff', vy: -0.03, vx: 0.01, size: 8, glow: 30, life: 10 },
  shadow: { n: 40, color: '#a050ff', vy: -0.05, vx: 0.01, size: 8, glow: 26, life: 7 },
};

export function engine(target: HTMLCanvasElement) {
  const ctx = target.getContext('2d')!;
  let W = 0, H = 0;
  let [scratch, sc] = canvas(1, 1);
  let [copy, cc] = canvas(1, 1);
  const cache = new Map<string, HTMLCanvasElement[]>();
  const cached = (key: string, make: () => HTMLCanvasElement[]) => {
    let value = cache.get(key);
    if (!value) cache.set(key, (value = make()));
    return value;
  };
  const grain = Array.from({ length: 4 }, (_, k) => {
    const [c, x] = canvas(128, 128);
    const d = x.createImageData(128, 128);
    for (let i = 0; i < d.data.length; i += 4) {
      d.data[i] = d.data[i + 1] = d.data[i + 2] = 128 + (hash(i * 0.37 + k * 9.1) - 0.5) * 255;
      d.data[i + 3] = 255;
    }
    x.putImageData(d, 0, 0);
    return c;
  });
  const [fog, fx] = canvas(1024, 256);
  for (let i = 0; i < 90; i++) {
    const px = hash(i) * 1024, py = 110 + hash(i + 50) * 140, r = 40 + hash(i + 99) * 100;
    for (const ox of [-1024, 0, 1024]) {
      const g = fx.createRadialGradient(px + ox, py, 0, px + ox, py, r);
      g.addColorStop(0, 'rgba(255,255,255,0.10)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      fx.fillStyle = g;
      fx.fillRect(px + ox - r, py - r, r * 2, r * 2);
    }
  }

  /** The picture is drawn at half the size of the video, which is enough for the preview. */
  function resize(scene: Scene) {
    if (W === scene.width / 2 && H === scene.height / 2) return;
    W = target.width = scene.width / 2;
    H = target.height = scene.height / 2;
    [scratch, sc] = canvas(W, H);
    [copy, cc] = canvas(W, H);
  }

  function element(c: C, e: Element, cam: number[], local: number, t: number) {
    const img = cached(`${e.name}:${e.seed}`, () => [sprite(e.name, e.seed)])[0];
    const t0 = e.enter_at ?? 0;
    if (local < t0) return;
    const depth = e.depth ?? 0.8;
    const h = e.h * H, w = img.width * (h / img.height);
    const par = 0.45 + 1.1 * depth;
    const zoom = 1 + (cam[0] - 1) * (0.55 + 0.9 * depth);
    let cx = W / 2 + (e.x * W - W / 2) * zoom - cam[1] * W * par;
    let ay = H / 2 + (e.y * H - H / 2) * zoom - cam[2] * H * par;
    const k = (local - t0) / 1.2;
    const eased = EASE.outCubic(clamp(k));
    let alpha = eased, scale = 1;
    switch (e.enter ?? 'fade') {
      case 'left': cx -= (1 - eased) * W * 0.25; break;
      case 'right': cx += (1 - eased) * W * 0.25; break;
      case 'rise': ay += (1 - eased) * H * 0.15; break;
      case 'drop': ay -= (1 - eased) * H * 0.2; break;
      case 'pop': scale = 0.4 + 0.6 * EASE.outCubic(clamp(k * 1.1)) + Math.sin(Math.PI * clamp(k)) * 0.12; break;
      case 'none': alpha = k > 0 ? 1 : 0; break;
    }
    if (alpha <= 0.001) return;
    const seed = e.x * 10 + e.y * 3;
    if (e.float) ay += Math.sin(t * 1.1 + seed) * e.float * H;
    let rot = 0;
    if (e.sway) rot += Math.sin(t * 0.9 + seed) * e.sway;
    if (e.spin) rot += e.spin * (local - t0);
    if (e.pulse) scale *= 1 + Math.sin(t * 2.2 + seed) * e.pulse;
    const breathe = 1 + Math.sin(t * 1.6 + seed) * 0.006;
    const dw = w * zoom * scale, dh = h * zoom * scale * breathe;
    const [px, py] = e.pivot ?? [0.5, 0.5];
    const top = e.anchor === 'center' ? -dh / 2 : -dh;
    const beat = e.glow_pulse ? 1 + Math.sin(t * 3 + seed) * e.glow_pulse : 1;
    c.save();
    c.globalAlpha = clamp(alpha);
    if (e.glow) {
      c.shadowColor = e.glow;
      c.shadowBlur = ((e.glow_size ?? 40) * beat) / 2;
    }
    c.translate(cx - dw / 2 + px * dw, ay + top + py * dh);
    if (rot) c.rotate((rot * Math.PI) / 180);
    c.drawImage(img, -px * dw, -py * dh, dw, dh);
    if (e.glow && e.glow_pulse) {
      c.globalCompositeOperation = 'lighter';
      c.globalAlpha = clamp(alpha) * 0.25 * beat;
      c.drawImage(img, -px * dw, -py * dh, dw, dh);
    }
    c.restore();
  }

  function effects(c: C, shot: Shot, t: number) {
    for (const name of shot.fx ?? []) {
      c.save();
      if (name === 'fog') {
        c.globalCompositeOperation = 'screen';
        c.globalAlpha = 0.8;
        const scale = (H / 1024) * 2.2, width = 1024 * scale;
        const off = (t * 20) % width;
        for (let x = -off; x < W; x += width) c.drawImage(fog, x, H - 256 * scale, width, 256 * scale);
      } else if (name === 'rain') {
        c.strokeStyle = 'rgba(190,210,255,0.4)';
        c.lineWidth = 1.2;
        for (let i = 0; i < 200; i++) {
          const x = ((hash(i) * W * 1.3 + t * 150) % (W * 1.3)) - W * 0.15, y = ((hash(i + 7) + t * 2.2) % 1) * H * 1.1 - H * 0.05;
          c.beginPath();
          c.moveTo(x, y);
          c.lineTo(x - 5, y + 20);
          c.stroke();
        }
      } else {
        const p = PARTICLES[name];
        const color = shot.fx_color ?? p.color;
        c.globalCompositeOperation = 'lighter';
        for (let i = 0; i < p.n; i++) {
          const life = p.life * (0.6 + hash(i + 3) * 0.8);
          const age = ((t + hash(i + 11) * life) % life) / life;
          const y0 = p.vy < 0 ? 1.05 : hash(i + 31);
          const x = (hash(i + 21) + p.vx * age * life + Math.sin(t * (0.5 + hash(i) * 1.5) + i) * 0.02) * W;
          const y = (y0 + p.vy * age * life) * H;
          c.globalAlpha = Math.sin(Math.PI * age) * (0.5 + 0.5 * hash(i + 5));
          if (p.glow) {
            c.shadowColor = color;
            c.shadowBlur = p.glow / 2;
          }
          c.fillStyle = color;
          c.beginPath();
          c.arc(x, y, (p.size * (0.6 + hash(i + 8) * 0.9)) / 2, 0, Math.PI * 2);
          c.fill();
        }
      }
      c.restore();
    }
  }

  function bolt(c: C, x0: number, seedT: number, d: number, color: string) {
    const flick = d < 0 ? 0.5 : (Math.floor(d * 30) % 3 === 1 ? 0.35 : 1) * (1 - d / 0.45);
    if (flick <= 0) return;
    const seed = seedT * 13.7 + x0 * 71;
    const branch = (sx: number, sy: number, length: number, dir: number, width: number, k: number) => {
      let x = sx, y = sy;
      c.lineWidth = width;
      c.beginPath();
      c.moveTo(x, y);
      for (let i = 1; i <= 14; i++) {
        x += (hash(seed + k * 31 + i) - 0.5) * W * 0.09 + dir * W * 0.006;
        y += (length * H) / 14;
        c.lineTo(x, y);
        if (k < 3 && i > 3 && hash(seed + k * 7 + i * 3) > 0.84) {
          c.stroke();
          branch(x, y, length * 0.45, (hash(seed + i) - 0.5) * 6, width * 0.5, k + 1 + i);
          c.lineWidth = width;
          c.beginPath();
          c.moveTo(x, y);
        }
      }
      c.stroke();
    };
    c.save();
    c.globalCompositeOperation = 'lighter';
    c.globalAlpha = flick;
    c.strokeStyle = '#fff';
    c.shadowColor = color;
    c.shadowBlur = 20;
    branch(x0 * W, -10, 0.66, (hash(seed) - 0.5) * 2, 3, 0);
    c.restore();
  }

  function card(c: C, value: NonNullable<Shot['card']>, local: number, length: number) {
    const a = clamp(local / 1.2) * clamp((length - local) / 0.8);
    c.save();
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.globalAlpha = a;
    c.shadowColor = rgba(value.color, 0.8);
    c.shadowBlur = 15;
    c.fillStyle = value.color;
    c.font = `300 ${Math.round(H * 0.075)}px "Archivo Variable", sans-serif`;
    c.letterSpacing = `${((0.12 + 0.05 * clamp(local / length)) * H * 0.0225).toFixed(1)}px`;
    c.fillText(value.title, W / 2, H * (value.subtitle ? 0.45 : 0.5), W * 0.9);
    if (value.subtitle) {
      c.shadowBlur = 6;
      c.font = `italic 300 ${Math.round(H * 0.032)}px "Archivo Variable", sans-serif`;
      c.letterSpacing = '2px';
      c.globalAlpha = a * clamp((local - 0.6) / 1);
      c.fillText(value.subtitle, W / 2, H * 0.54, W * 0.9);
    }
    c.restore();
  }

  function drawShot(shot: Shot, start: number, end: number, t: number) {
    const c = sc;
    const local = t - start, length = Math.max(0.01, end - start);
    const { from, to, ease, shake } = shot.camera;
    const k = EASE[ease](clamp(local / length));
    const cam = from.map((v, i) => lerp(v, to[i], k));
    if (shake) {
      cam[1] += (noise(t * 7) - 0.5) * shake * 0.02;
      cam[2] += (noise(t * 7 + 40) - 0.5) * shake * 0.02;
    }
    c.save();
    c.fillStyle = '#000';
    c.fillRect(0, 0, W, H);
    if (shot.card && !shot.bg) effects(c, shot, t);
    if (shot.bg) {
      const { prompt, seed, parallax } = shot.bg;
      cached(`${prompt}:${seed}:${W}x${H}`, () => background(prompt, seed, W, H)).forEach((img, i) => {
        const depth = parallax ? i / 2 : 0.3;
        const zoom = 1 + (cam[0] - 1) * (0.55 + 0.9 * depth);
        const s = Math.max(W / img.width, H / img.height) * 1.08 * zoom;
        const par = 0.45 + 1.1 * depth;
        const w = img.width * s, h = img.height * s;
        c.drawImage(img, (W - w) / 2 - cam[1] * W * par, (H - h) / 2 - cam[2] * H * par, w, h);
      });
    }
    for (const e of shot.elements ?? []) element(c, e, cam, local, t);
    if (shot.bg) effects(c, shot, t);
    for (const l of shot.lights ?? []) {
      const f = l.flicker ? 0.7 + 0.3 * noise(t * 6 + l.x * 100) * (0.8 + 0.2 * noise(t * 17)) : 1;
      const r = l.r * W;
      const g = c.createRadialGradient(l.x * W, l.y * H, 0, l.x * W, l.y * H, r);
      g.addColorStop(0, rgba(l.color, l.strength * f));
      g.addColorStop(1, rgba(l.color, 0));
      c.save();
      c.globalCompositeOperation = 'lighter';
      c.fillStyle = g;
      c.fillRect(l.x * W - r, l.y * H - r, r * 2, r * 2);
      c.restore();
    }
    const grade = shot.grade;
    if (grade) {
      if (grade.saturate !== undefined || grade.brightness !== undefined) {
        cc.drawImage(scratch, 0, 0);
        c.filter = `brightness(${grade.brightness ?? 1}) saturate(${grade.saturate ?? 1})`;
        c.drawImage(copy, 0, 0);
        c.filter = 'none';
      }
      if (grade.amount) {
        c.save();
        c.globalCompositeOperation = 'soft-light';
        c.globalAlpha = grade.amount;
        c.fillStyle = grade.tint;
        c.fillRect(0, 0, W, H);
        c.restore();
      }
    }
    const v = c.createRadialGradient(W / 2, H / 2, H * 0.25, W / 2, H / 2, H * 0.7);
    v.addColorStop(0, 'rgba(0,0,0,0)');
    v.addColorStop(1, 'rgba(0,0,0,0.55)');
    c.fillStyle = v;
    c.fillRect(0, 0, W, H);
    for (const f of shot.flashes ?? []) {
      const d = local - f.t;
      if (f.bolt !== undefined && d >= -0.05 && d < 0.45) bolt(c, f.bolt, f.t, d, f.color);
      if (d >= 0 && d < 0.6) {
        c.fillStyle = rgba(f.color, (f.strength ?? 0.85) * (1 - d / 0.6));
        c.fillRect(0, 0, W, H);
      }
    }
    if (shot.card) card(c, shot.card, local, length);
    c.restore();
    ctx.drawImage(scratch, 0, 0);
  }

  function subtitles(tl: Timeline, t: number) {
    const sub = tl.subtitles.find((s) => t >= s.start && t < s.end);
    if (!sub) return;
    ctx.save();
    ctx.globalAlpha = clamp((t - sub.start) / 0.25) * clamp((sub.end - t) / 0.25);
    ctx.textAlign = 'center';
    const size = Math.round(H * 0.03);
    ctx.font = `560 ${size}px "Archivo Variable", sans-serif`;
    const lines: string[] = [];
    let current = '';
    for (const word of sub.text.split(' ')) {
      const test = current ? `${current} ${word}` : word;
      if (ctx.measureText(test).width > W * 0.78 && current) {
        lines.push(current);
        current = word;
      } else current = test;
    }
    lines.push(current);
    const y0 = H * 0.88 - (lines.length - 1) * size * 1.25;
    const band = ctx.createLinearGradient(0, y0 - size * 2, 0, H);
    band.addColorStop(0, 'rgba(0,0,0,0)');
    band.addColorStop(0.45, 'rgba(0,0,0,0.55)');
    band.addColorStop(1, 'rgba(0,0,0,0.65)');
    ctx.fillStyle = band;
    ctx.fillRect(0, y0 - size * 2, W, H);
    ctx.shadowColor = 'rgba(0,0,0,0.95)';
    ctx.shadowBlur = 4;
    ctx.fillStyle = '#f4ecd8';
    lines.forEach((text, i) => ctx.fillText(text, W / 2, y0 + i * size * 1.25));
    ctx.restore();
  }

  return {
    render(scene: Scene, tl: Timeline, t: number) {
      resize(scene);
      ctx.fillStyle = '#000';
      ctx.fillRect(0, 0, W, H);
      const i = shotAt(tl, t);
      const { shot, start, end } = tl.shots[i];
      const { type, dur } = shot.transition;
      const p = dur > 0 && type !== 'cut' ? clamp((t - start) / dur) : 1;
      if (type === 'fade' && p < 1 && i > 0) {
        const before = tl.shots[i - 1];
        drawShot(before.shot, before.start, before.end, t);
        ctx.globalAlpha = EASE.inOutSine(p);
        drawShot(shot, start, end, t);
        ctx.globalAlpha = 1;
      } else {
        drawShot(shot, start, end, t);
        if ((type === 'black' || type === 'flash') && p < 1) {
          // The first image of the clip is left visible enough to be read.
          const a = type === 'flash' ? 1 - p : (1 - EASE.inOutSine(p)) * (i ? 1 : 0.6);
          ctx.fillStyle = type === 'flash' ? `rgba(255,255,255,${a})` : `rgba(0,0,0,${a})`;
          ctx.fillRect(0, 0, W, H);
        }
      }
      const next = tl.shots[i + 1];
      if (next?.shot.transition.type === 'black') {
        const fade = next.shot.transition.dur * 0.6;
        const k = clamp((t - (end - fade)) / fade);
        if (k > 0) {
          ctx.fillStyle = `rgba(0,0,0,${EASE.inOutSine(k)})`;
          ctx.fillRect(0, 0, W, H);
        }
      }
      ctx.save();
      ctx.globalCompositeOperation = 'overlay';
      ctx.globalAlpha = 0.07;
      ctx.fillStyle = ctx.createPattern(grain[Math.floor(t * scene.fps) % grain.length], 'repeat')!;
      ctx.fillRect(0, 0, W, H);
      ctx.restore();
      subtitles(tl, t);
    },
  };
}
