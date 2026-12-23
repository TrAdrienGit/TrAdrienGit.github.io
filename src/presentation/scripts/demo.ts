import type { DemoModule } from '@demos/_kit/types';

const demos = import.meta.glob<DemoModule>(['/demos/*/main.ts', '!/demos/_kit/**']);
// As text, and not as an import of each demo: the build would merge every demo's rules into one sheet loaded by all of them.
const styles = import.meta.glob<string>('/demos/*/style.css', { query: '?inline', import: 'default' });
const root = document.documentElement;
const app = document.querySelector<HTMLElement>('#app')!;
const listeners = new Set<(theme: 'light' | 'dark') => void>();
const isTheme = (value: unknown): value is 'light' | 'dark' => value === 'light' || value === 'dark';

const asked = new URLSearchParams(location.search).get('theme');
if (isTheme(asked)) root.dataset.theme = asked;

window.addEventListener('message', (event) => {
  const theme = event.source === window.parent && (event.data as { theme?: unknown } | null)?.theme;
  if (!isTheme(theme)) return;
  root.dataset.theme = theme;
  for (const listener of listeners) listener(theme);
});

/** Tells the page of the project what to show around the frame. */
const tell = (demo: 'ready' | 'failed') => window.parent !== window && window.parent.postMessage({ demo }, '*');
window.addEventListener('error', () => 'ready' in app.dataset || tell('failed'));
window.addEventListener('unhandledrejection', () => 'ready' in app.dataset || tell('failed'));

const folder = `/demos/${app.dataset.slug}`;
const [css, { default: mount }] = await Promise.all([styles[`${folder}/style.css`](), demos[`${folder}/main.ts`]()]);
const sheet = document.createElement('style');
sheet.textContent = css;
document.head.append(sheet);
await mount({
  root: app,
  lang: app.dataset.lang === 'en' ? 'en' : 'fr',
  theme: root.dataset.theme === 'dark' ? 'dark' : 'light',
  onTheme: (listener) => void listeners.add(listener),
  reducedMotion: matchMedia('(prefers-reduced-motion: reduce)').matches,
});
app.dataset.ready = '';
tell('ready');
