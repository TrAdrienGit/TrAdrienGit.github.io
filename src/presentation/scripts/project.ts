/** Starts the demo in place on a large screen. On a phone the link opens it full screen. */
const frame = document.querySelector<HTMLElement>('.frame')!;
const start = frame.querySelector<HTMLAnchorElement>('.start')!;
const status = frame.querySelector<HTMLElement>('.wait')!;
const root = document.documentElement;
const PATIENCE = 15_000;

let iframe: HTMLIFrameElement | null = null;
let timer = 0;

/** The picture stays in front until the demo is ready, so that nobody ever looks at a blank frame. */
function launch(): void {
  iframe?.remove();
  iframe = document.createElement('iframe');
  // Demos have no access to the site: no storage, no parent page.
  iframe.setAttribute('sandbox', frame.dataset.sandbox!);
  iframe.title = frame.dataset.title!;
  iframe.allow = 'fullscreen';
  iframe.src = `${frame.dataset.src}?theme=${root.dataset.theme}`;
  // An application kept as it was built does not say when it is ready.
  if ('original' in frame.dataset) iframe.addEventListener('load', ready, { once: true });
  start.hidden = true;
  frame.dataset.state = 'loading';
  status.textContent = status.dataset.loading!;
  frame.append(iframe);
  // The whole frame on screen, under the menu.
  frame.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
  clearTimeout(timer);
  timer = window.setTimeout(failed, PATIENCE);
}

function ready(): void {
  clearTimeout(timer);
  frame.dataset.state = 'running';
  status.textContent = '';
  iframe!.focus({ preventScroll: true });
}

function failed(): void {
  if (frame.dataset.state === 'running') return;
  clearTimeout(timer);
  frame.dataset.state = 'failed';
  const retry = document.createElement('button');
  retry.type = 'button';
  retry.textContent = frame.dataset.retry!;
  retry.addEventListener('click', launch);
  status.replaceChildren(status.dataset.failed!, retry);
}

start.addEventListener('click', (event) => {
  if (event.ctrlKey || event.metaKey || event.shiftKey || !matchMedia('(min-width: 60rem)').matches) return;
  event.preventDefault();
  launch();
});
window.addEventListener('message', (event) => {
  if (!iframe || event.source !== iframe.contentWindow) return;
  const state = (event.data as { demo?: unknown } | null)?.demo;
  if (state === 'ready') ready();
  else if (state === 'failed') failed();
});
new MutationObserver(() => iframe?.contentWindow?.postMessage({ theme: root.dataset.theme }, '*')).observe(root, { attributeFilter: ['data-theme'] });

export {};
