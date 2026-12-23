import './style.css';
import type { DemoContext } from '../_kit/types';
import { h } from '../_kit/dom';
import { storage } from './data';
import { editorScreen } from './editor';
import { tradeScreen } from './exchange';
import { pcScreen } from './pc';
import { TEXT } from './text';
import { confirmBox, type App, type Screen } from './ui';

export default function mount({ root, lang, reducedMotion }: DemoContext) {
  const t = TEXT[lang];
  const list = storage();
  const stage = h('div', { class: 'stage' });
  const traffic = h('ol', { class: 'traffic', 'aria-label': t.server });
  const names = { pc: t.pc, editor: t.editor, trade: t.trade } as const;
  let current: keyof typeof names | null = null;

  const tabs = Object.entries(names).map(([id, label]) => h('button', { type: 'button', 'data-screen': id, onclick: () => app.go(id as keyof typeof names) }, label));
  const container = h('div', { class: 'ph' },
    h('nav', { 'aria-label': t.screens }, tabs),
    stage,
    h('div', { class: 'server' }, h('strong', null, t.server), traffic));
  root.append(container);

  const app: App = {
    lang, t, still: reducedMotion, root: container, list,
    selected: list.find((c) => 'team' in c.place)!.uuid,
    box: 0,
    log(sent, name, detail = '') {
      traffic.prepend(h('li', { class: sent ? 'sent' : 'received' }, h('span', { 'aria-hidden': 'true' }, sent ? '↑' : '↓'), h('b', null, name), h('code', null, detail)));
      while (traffic.children.length > 4) traffic.lastChild!.remove();
    },
    go(screen) {
      if (screen === current) return;
      const change = () => {
        if (current) screens[current].hide();
        current = screen;
        stage.replaceChildren(screens[screen].element);
        screens[screen].show();
        for (const tab of tabs) tab.setAttribute('aria-current', String(tab.dataset.screen === screen));
        if (!app.still) screens[screen].element.animate([{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: 220 });
      };
      if (current && screens[current].dirty?.()) confirmBox(app, t.leaveTitle, t.leaveText, t.leave, t.stay, change);
      else change();
    },
  };
  const screens: Record<keyof typeof names, Screen> = { pc: pcScreen(app), editor: editorScreen(app), trade: tradeScreen(app) };

  app.log(false, 'GET /players/…/pokemon', '200');
  app.go('pc');
}
