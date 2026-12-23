import { mountCloth } from './cloth/hero';

const stage = document.querySelector<HTMLElement>('.stage')!;
const canvas = stage.querySelector('canvas')!;
if (document.createElement('canvas').getContext('webgl2')) {
  stage.dataset.webgl = '';
  mountCloth(stage, canvas, stage.dataset.name!).catch((error) => {
    // The flat fallback says the same thing: the page stays usable.
    delete stage.dataset.webgl;
    console.error(error);
  });
}

// Picture of a project that follows the pointer over its name.
const peek = document.querySelector<HTMLImageElement>('.peek');
if (peek && matchMedia('(hover: hover) and (min-width: 60rem)').matches) {
  const place = (event: PointerEvent) => {
    const [w, h] = [peek.offsetWidth, peek.offsetHeight];
    const x = Math.min(event.clientX + 28, innerWidth - w - 16);
    const y = event.clientY + h + 40 > innerHeight ? event.clientY - h - 28 : event.clientY + 28;
    peek.style.translate = `${x}px ${Math.max(y, 8)}px`;
  };
  for (const link of document.querySelectorAll<HTMLAnchorElement>('a[data-cover]')) {
    link.addEventListener('pointerenter', (event) => {
      peek.src = link.dataset.cover!;
      peek.hidden = false;
      place(event);
    });
    link.addEventListener('pointermove', place);
    link.addEventListener('pointerleave', () => (peek.hidden = true));
  }
}
