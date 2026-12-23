import { announce, h, s } from '../_kit/dom';
import type { Creature, Lang } from './data';
import type { Text } from './text';

/** What every screen shares. The creatures only change through `store`, as if the backend answered. */
export type App = {
  lang: Lang;
  t: Text;
  still: boolean;
  root: HTMLElement;
  list: Creature[];
  selected: string | null;
  box: number;
  log(sent: boolean, name: string, detail?: string): void;
  go(screen: 'pc' | 'editor' | 'trade'): void;
};

export type Screen = { element: HTMLElement; show(): void; hide(): void; dirty?(): boolean };

const ICONS = {
  left: 'M15 5l-7 7 7 7',
  right: 'M9 5l7 7-7 7',
  close: 'M6 6l12 12M18 6L6 18',
  import: 'M12 4v11m-5-5l5 5 5-5M5 20h14',
  export: 'M12 15V4m-5 5l5-5 5 5M5 20h14',
  swap: 'M4 8h15m-4-4l4 4-4 4M20 16H5m4-4l-4 4 4 4',
  check: 'M4 13l5 5L20 7',
  star: 'M12 3l2.6 5.8 6.2.6-4.7 4.2 1.4 6.2L12 16.6 6.500 19.800l1.400-6.200L3.200 9.400l6.200-.600z',
} as const;

export const icon = (name: keyof typeof ICONS) => s('svg', { viewBox: '0 0 24 24', class: 'icon', 'aria-hidden': 'true' }, s('path', { d: ICONS[name] }));

export function button(label: string, onclick: () => void, options: { class?: string; icon?: keyof typeof ICONS; name?: string } = {}) {
  return h('button', { type: 'button', class: options.class, onclick, 'aria-label': options.name, title: options.name }, options.icon && icon(options.icon), label && h('span', null, label));
}

/** Modal window of the mod; Escape closes it, and it removes itself. */
export function modal(app: App, title: string, body: (Node | string | false)[], actions: HTMLElement[]) {
  const dialog = h('dialog', { 'aria-label': title }, h('h2', null, title), body, h('div', { class: 'actions' }, actions));
  const opener = document.activeElement as HTMLElement | null;
  dialog.addEventListener('close', () => {
    dialog.remove();
    if (opener?.isConnected) opener.focus();
  });
  app.root.append(dialog);
  dialog.showModal();
  return dialog;
}

export function confirmBox(app: App, title: string, text: string, yes: string, no: string, then: () => void) {
  const dialog = modal(app, title, [h('p', null, text)], [
    button(no, () => dialog.close()),
    button(yes, () => { dialog.close(); then(); }, { class: 'danger' }),
  ]);
}

/** Status line: shown in the footer and read out. */
export function say(line: HTMLElement, message: string, tone: '' | 'bad' | 'good' = '') {
  line.textContent = message;
  line.className = `msg ${tone}`;
  announce(message);
}
