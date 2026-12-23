import { Cloth, type Vec3 } from '@/bll/cloth/engine';
import { pacer } from '@/bll/cloth/pace';
import { ClothRenderer, type Camera, type Look } from './renderer';

const DYE: Vec3 = [0.06, 0.17, 0.84];
const LOOKS: Record<'light' | 'dark', Look> = {
  light: { light: [-0.42, 0.6, 1.05], key: 1.02, ambient: 0.34, shadow: 0.26, pool: 0 },
  dark: { light: [-0.95, 0.5, 0.62], key: 1.12, ambient: 0.09, shadow: 0.5, pool: 0.15 },
};
const VISIBLE = 10;
const STEP = 1 / 60;

interface Layout {
  width: number;
  height: number;
  top: number;
  pins: number;
  lines: string[];
}

/** Wide screens get a banner, narrow ones a tall drape. */
function layoutFor(aspect: number, name: string): Layout {
  const span = VISIBLE * aspect;
  const lines = name.toUpperCase().split(' ');
  if (aspect > 1.15) {
    const width = Math.min(span * 0.9, 19);
    return { width, height: Math.min(width * 0.44, 7.6), top: 4.35, pins: 5, lines };
  }
  return { width: span * 0.86, height: Math.min(span * 1.25, 7.7), top: 4.45, pins: 3, lines };
}

/** The name, each line stretched to the same width: the width axis of the typeface does the work. */
function drawPrint(layout: Layout): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = 2048;
  canvas.height = Math.round((2048 * layout.height) / layout.width);
  const c = canvas.getContext('2d')!;
  const width = canvas.width * 0.84;
  const wide = layout.width > layout.height;
  const line = wide ? canvas.height * 0.36 : Math.min(canvas.height * 0.27, width * 0.4);
  const gap = line * 0.16;
  const total = line * layout.lines.length + gap * (layout.lines.length - 1);
  let y = (canvas.height - total) / 2 + canvas.height * 0.015;
  c.fillStyle = '#fff';
  c.textBaseline = 'alphabetic';
  for (const text of layout.lines) {
    // Cap height of Archivo is 0.686 em.
    const size = line / 0.686;
    const stretches = ['ultra-expanded', 'expanded', 'semi-expanded', 'normal', 'semi-condensed', 'condensed', 'extra-condensed'];
    let measured = 0;
    for (const stretch of stretches) {
      c.font = `850 ${size}px "Archivo Variable"`;
      c.fontStretch = stretch as CanvasFontStretch;
      measured = c.measureText(text).width;
      if (measured <= width * 1.04) break;
    }
    c.save();
    c.translate((canvas.width - width) / 2, y + line);
    c.scale(width / measured, 1);
    c.fillText(text, 0, 0);
    c.restore();
    y += line + gap;
  }
  return canvas;
}

function build(layout: Layout): { cloth: Cloth; pins: Float32Array } {
  const { width, height, top, pins } = layout;
  const columns = Math.round(Math.min(92, Math.max(44, width * 5)));
  const rows = Math.round(Math.min(60, Math.max(34, (columns * height) / width)));
  const cloth = new Cloth({
    columns,
    rows,
    width: width * 1.045,
    height,
    gravity: [0, -11, 0],
    damping: 0.9,
    compliance: { stretch: 1e-7, shear: 4e-6, bend: 5e-5 },
    place: (u, v) => [
      (u - 0.5) * width,
      top - v * height,
      Math.sin(u * Math.PI * 2 * (pins - 1)) * 0.12 + Math.sin(u * 23 + v * 5) * 0.03,
    ],
  });
  const held: number[] = [];
  for (let k = 0; k < pins; k++) {
    const x = Math.round((k * (columns - 1)) / (pins - 1));
    for (const o of k === 0 ? [0, 1] : k === pins - 1 ? [-1, 0] : [0, 1]) cloth.pin(cloth.index(x + o, 0));
    const at = cloth.index(x, 0) * 3;
    held.push(...cloth.positions.subarray(at, at + 3));
  }
  cloth.wind = { direction: [0.25, 0.05, 1], strength: 9, frequency: 0.16 };
  return { cloth, pins: new Float32Array(held) };
}

export async function mountCloth(stage: HTMLElement, canvas: HTMLCanvasElement, name: string): Promise<void> {
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: true, premultipliedAlpha: true });
  if (!gl) return;
  await document.fonts.load('850 100px "Archivo Variable"', name);
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const theme = () => (document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light');

  let layout: Layout;
  let cloth: Cloth;
  let renderer: ClothRenderer;
  let camera: Camera;
  let frame = 0;
  let last = 0;
  let debt = 0;
  let visible = true;
  let dirty = true;
  let depth = 0;
  let gust = 0;
  let still = 0;
  const afford = pacer(6);

  const resize = () => {
    const box = stage.getBoundingClientRect();
    if (!box.width || !box.height) return;
    const scale = Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.round(box.width * scale);
    canvas.height = Math.round(box.height * scale);
    const aspect = box.width / box.height;
    camera = { eye: [0, 0, 26], visible: VISIBLE, aspect };
    const next = layoutFor(aspect, name);
    if (layout && Math.abs(next.width / layout.width - 1) < 0.04 && next.pins === layout.pins) {
      dirty = true;
      return;
    }
    layout = next;
    const made = build(layout);
    cloth = made.cloth;
    for (let i = 0; i < 150; i++) cloth.step(STEP);
    // The context is shared: a new renderer only allocates new buffers.
    renderer = new ClothRenderer(gl, cloth, drawPrint(layout), DYE, made.pins);
    dirty = true;
  };

  /** Ray from the eye through a point of the screen. */
  const ray = (event: PointerEvent): Vec3 => {
    const box = canvas.getBoundingClientRect();
    const x = ((event.clientX - box.left) / box.width - 0.5) * VISIBLE * camera.aspect;
    const y = (0.5 - (event.clientY - box.top) / box.height) * VISIBLE;
    const size = Math.hypot(x, y, camera.eye[2]);
    return [x / size, y / size, -camera.eye[2] / size];
  };
  const along = (direction: Vec3, z: number): Vec3 => {
    const t = (z - camera.eye[2]) / direction[2];
    return [camera.eye[0] + direction[0] * t, camera.eye[1] + direction[1] * t, z];
  };

  canvas.addEventListener('pointerdown', (event) => {
    if (event.button) return;
    const point = cloth.pick(camera.eye, ray(event), 0.5);
    if (point < 0) return;
    canvas.setPointerCapture(event.pointerId);
    canvas.dataset.state = 'grabbing';
    stage.dataset.touched = '';
    cloth.grabAt(point, layout.width > layout.height ? 1.1 : 0.8);
    depth = cloth.positions[point * 3 + 2];
    still = 0;
    wake();
  });
  canvas.addEventListener('pointermove', (event) => {
    const direction = ray(event);
    if (cloth.isGrabbed) {
      // Pulled towards the visitor, so that folds form around the hand.
      depth = Math.min(depth + 0.08, 1.5);
      cloth.moveGrab(along(direction, depth));
      still = 0;
    } else {
      const over = cloth.pick(camera.eye, direction, 0.4) >= 0;
      canvas.dataset.state = over ? 'over' : '';
      if (over && event.pointerType === 'mouse') gust = Math.min(gust + Math.abs(event.movementX) * 0.12, 16);
    }
    wake();
  });
  const release = () => {
    cloth.release();
    canvas.dataset.state = '';
    still = 0;
  };
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointercancel', release);

  const draw = (now: number) => {
    frame = 0;
    const elapsed = Math.min((now - last) / 1000, 0.1);
    last = now;
    // Without animations, the cloth only moves while it is held and just after.
    const moving = !calm.matches || cloth.isGrabbed || still < 1.6;
    if (moving) {
      debt += elapsed;
      still += elapsed;
      gust *= Math.exp(-elapsed * 1.6);
      cloth.wind.strength = calm.matches ? 0 : 9 + gust;
      for (let n = 0; debt >= STEP && n < 3; n++, debt -= STEP) {
        const start = performance.now();
        cloth.step(STEP);
        cloth.substeps = afford(performance.now() - start);
      }
      if (debt > STEP * 3) debt = 0;
    }
    renderer.draw(camera, LOOKS[theme()]);
    if (dirty) {
      dirty = false;
      stage.dataset.ready = '';
    }
    if (visible && moving) wake();
  };
  function wake() {
    if (!frame && visible) frame = requestAnimationFrame(draw);
  }

  resize();
  if (!camera!) return;
  new ResizeObserver(() => {
    resize();
    wake();
  }).observe(stage);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting && !document.hidden;
    last = performance.now();
    wake();
  }).observe(stage);
  document.addEventListener('visibilitychange', () => {
    visible = !document.hidden;
    last = performance.now();
    wake();
  });
  new MutationObserver(wake).observe(document.documentElement, { attributeFilter: ['data-theme'] });
  if (calm.matches) still = 9;
  last = performance.now();
  wake();
}
