/** Starts the demo in place on a large screen. On a phone the link opens it full screen. */
const frame = document.querySelector<HTMLElement>('.frame')!;
const root = document.documentElement;

frame.querySelector('a')!.addEventListener('click', (event) => {
  if (event.ctrlKey || event.metaKey || event.shiftKey || !matchMedia('(min-width: 60rem)').matches) return;
  event.preventDefault();
  const iframe = document.createElement('iframe');
  // Demos have no access to the site: no storage, no parent page.
  iframe.setAttribute('sandbox', frame.dataset.sandbox!);
  iframe.title = frame.dataset.title!;
  iframe.allow = 'fullscreen';
  iframe.src = `${frame.dataset.src}?theme=${root.dataset.theme}`;
  frame.replaceChildren(iframe);
  iframe.addEventListener('load', () => iframe.focus());
  new MutationObserver(() => iframe.contentWindow?.postMessage({ theme: root.dataset.theme }, '*')).observe(root, { attributeFilter: ['data-theme'] });
});

export {};
