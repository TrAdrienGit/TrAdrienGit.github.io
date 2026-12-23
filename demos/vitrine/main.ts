import './style.css';
import type { DemoContext } from '../_kit/types';
import { announce, h, s } from '../_kit/dom';
import { loop } from '../_kit/time';
import { art } from './art';
import { data } from './data';
import type { Link, Member, Project, ProjectBlock } from './models';
import { emailOk, history, jsonLines, memberPath, parse, projectPath, toc, view, within, type Route, type View } from './site';
import { TEXT } from './text';

/** Seconds of the invented videos. */
const DURATION = 12;

const icon = (d: string) => s('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true', class: 'ico' }, s('path', { d }));
const ICONS = {
  menu: 'M4 7h16M4 12h16M4 17h16', back: 'M11 6l-6 6 6 6M5 12h15', close: 'M6 6l12 12M18 6L6 18',
  model: 'M9 4c-3 0-1 7-5 8 4 1 2 8 5 8M15 4c3 0 1 7 5 8-4 1-2 8-5 8', play: 'M8 5l11 7-11 7z', pause: 'M8 5v14M16 5v14',
  phone: 'M5 4h4l2 5-3 2c1 3 2 4 5 5l2-3 5 2v4c-9 2-17-6-15-15z', mail: 'M3 6h18v12H3zM3 7l9 7 9-7',
  code: 'M8 7l-5 5 5 5M16 7l5 5-5 5', link: 'M10 14l4-4M9 9H7a4 4 0 000 8h3M15 15h2a4 4 0 000-8h-3', pin: 'M12 21c-9-10-6-17 0-17s9 7 0 17zM12 8v4',
};

export default function mount({ root, lang, reducedMotion }: DemoContext) {
  const t = TEXT[lang];
  const db = data(lang);
  const nav = history('/');
  let open = false;
  let video: ReturnType<typeof loop> | null = null;
  let toastTimer = 0;

  const address = h('input', { name: 'path', 'aria-label': t.address, spellcheck: 'false', autocomplete: 'off' });
  const back = h('button', { type: 'button', class: 'vt-icon', 'aria-label': t.back, onclick: () => { if (nav.back()) show(-1); } }, icon(ICONS.back));
  const menuButton = h('button', { type: 'button', class: 'vt-icon', 'aria-label': t.menu, 'aria-expanded': 'false', onclick: () => menu(!!menuList.hidden) }, icon(ICONS.menu));
  const menuList = h('nav', { class: 'vt-menu', hidden: true, 'aria-label': t.menu },
    h('ul', null,
      h('li', null, h('button', { type: 'button', onclick: () => go('/') }, t.home)),
      h('li', null, h('button', { type: 'button', onclick: () => go('/contact') }, t.contact))),
    h('p', null, t.login));
  const modelButton = h('button', { type: 'button', class: 'vt-model-toggle', 'aria-expanded': 'false', onclick: () => drawer(!open) }, icon(ICONS.model), h('span', null, t.model));
  const page = h('div', { class: 'vt-page', tabindex: 0, 'aria-label': t.page });
  const panel = h('aside', { class: 'vt-model', hidden: true, 'aria-label': t.model });
  const toast = h('p', { class: 'vt-toast', role: 'status' });

  const shell = h('div', { class: 'vt' },
    h('header', { class: 'vt-bar' }, menuButton, back,
      h('form', { class: 'vt-address', onsubmit: (e: Event) => { e.preventDefault(); go(address.value); } }, address),
      modelButton, menuList),
    h('div', { class: 'vt-body' }, page, panel),
    toast);
  root.append(shell);

  shell.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    if (!menuList.hidden) { menu(false); menuButton.focus(); }
    else if (open) { drawer(false); modelButton.focus(); }
  });
  shell.addEventListener('pointerdown', (e) => { if (!menuList.hidden && !menuList.contains(e.target as Node) && !menuButton.contains(e.target as Node)) menu(false); });
  // Pointing at a part of the page shows where it comes from in the model.
  page.addEventListener('pointerover', (e) => {
    const part = (e.target as Element).closest<HTMLElement>('[data-model]');
    if (open) mark(part?.dataset.model ?? null, 'json');
  });
  page.addEventListener('pointerleave', () => mark(null));

  function menu(on: boolean) {
    menuList.hidden = !on;
    menuButton.setAttribute('aria-expanded', String(on));
  }

  function go(path: string) {
    menu(false);
    if (nav.push(path)) show(1);
    else address.value = nav.path;
  }

  function drawer(on: boolean) {
    open = on;
    panel.hidden = !on;
    shell.classList.toggle('with-model', on);
    modelButton.setAttribute('aria-expanded', String(on));
    if (on) model(view(db, parse(nav.path)));
    else mark(null);
  }

  function mark(path: string | null, scroll?: 'json') {
    for (const node of page.querySelectorAll<HTMLElement>('[data-model]')) node.classList.toggle('lit', path !== null && node.dataset.model === path);
    let first: HTMLElement | null = null;
    for (const node of panel.querySelectorAll<HTMLElement>('[data-path]')) {
      const on = path !== null && within(node.dataset.path!, path);
      node.classList.toggle('lit', on);
      if (on) first ??= node;
    }
    const box = panel.querySelector<HTMLElement>('.vt-json');
    if (scroll && first && box) box.scrollTop = first.offsetTop - box.clientHeight / 3;
  }

  function model(current: View) {
    const parts = [...page.querySelectorAll<HTMLElement>('[data-model]')];
    const known = parts.map((p) => p.dataset.model!);
    const lines = current.model === undefined ? [] : jsonLines(current.model);
    panel.replaceChildren(
      h('header', null, h('h2', null, t.model), h('button', { type: 'button', class: 'vt-icon', 'aria-label': t.close, onclick: () => { drawer(false); modelButton.focus(); } }, icon(ICONS.close))),
      h('dl', null, h('dt', null, t.component), h('dd', null, current.component), h('dt', null, t.calls), h('dd', null, current.calls.length ? current.calls.map((c) => h('code', null, c)) : t.noCall)),
      lines.length
        ? h('div', { class: 'vt-json', tabindex: 0, 'aria-label': t.json }, lines.map((l) => {
          // The most precise part of the page that this line feeds.
          const target = known.filter((k) => within(l.path, k)).sort((a, b) => b.length - a.length)[0];
          const style = `padding-left:${l.depth * 0.85 + 0.6}rem`;
          if (!target || l.path !== target || /^[\]}]/.test(l.text)) return h('div', { 'data-path': l.path, style }, l.text);
          return h('button', {
            type: 'button', 'data-path': l.path, style,
            onpointerenter: () => mark(target), onpointerleave: () => mark(null), onfocus: () => mark(target),
            onclick: () => {
              const node = parts.find((p) => p.dataset.model === target)!;
              page.scrollTo({ top: page.scrollTop + node.getBoundingClientRect().top - page.getBoundingClientRect().top - 24, behavior: reducedMotion ? 'auto' : 'smooth' });
              mark(target);
            },
          }, l.text);
        }))
        : h('p', { class: 'vt-empty' }, current.component === 'ContactPage' ? t.staticPage : current.component === 'NotFoundPage' ? t.noModel : t.failed),
      h('p', { class: 'vt-tip' }, lines.length ? t.tip : ''),
    );
  }

  function note(text: string) {
    toast.textContent = text;
    toast.classList.add('on');
    clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => toast.classList.remove('on'), 3200);
  }

  /** A link of the model: the addresses are invented, so the demo says where it would have gone. */
  const link = (item: Link, path: string) =>
    h('button', { type: 'button', class: 'vt-link', 'data-model': path, onclick: () => note(t.outside(item.link)) }, icon(ICONS.link), h('span', null, item.text));

  function home() {
    return h('div', { class: 'vt-home' },
      h('div', { class: 'vt-intro' }, h('h1', null, 'Project ', h('em', null, 'Hub')), h('p', null, t.lead)),
      db.members.length
        ? h('ul', { class: 'vt-team' }, db.members.map((m, i) => h('li', { 'data-model': String(i) },
          h('button', { type: 'button', onclick: () => go(memberPath(m)) },
            h('span', { class: 'vt-portrait' }, art(m.avatar)),
            h('strong', null, `${m.firstName} ${m.lastName}`), h('span', { class: 'job' }, m.job), h('span', { class: 'count' }, t.projects(m.projects.length))))))
        : h('p', null, t.nobody));
  }

  function profile(member: Member, projects: Project[]) {
    const { contact } = member;
    const reach: [string, string, string][] = [
      [ICONS.phone, t.phone, contact.phone_number], [ICONS.mail, 'Email', contact.mail], [ICONS.code, 'GitHub', contact.github], [ICONS.link, 'LinkedIn', contact.linkedin],
    ];
    return h('div', { class: 'vt-profile' },
      h('section', { class: 'vt-who' },
        h('span', { class: 'vt-portrait', 'data-model': 'member.avatar' }, art(member.avatar)),
        h('div', null,
          h('h1', { 'data-model': 'member.lastName' }, `${member.lastName} ${member.firstName}`),
          h('p', { class: 'lead', 'data-model': 'member.presentation' }, member.presentation),
          h('p', { class: 'place', 'data-model': 'member.location' }, icon(ICONS.pin), member.location))),
      h('div', { class: 'vt-facts' },
        h('section', { 'data-model': 'member.contact' }, h('h2', null, 'Contact'),
          h('dl', null, reach.map(([d, label, value]) => h('div', null, h('dt', null, icon(d), h('span', null, label)), h('dd', null, value))))),
        h('section', { 'data-model': 'member.skills' }, h('h2', null, t.skills), h('ul', { class: 'vt-chips' }, member.skills.map((k) => h('li', null, k))))),
      h('section', { class: 'vt-projects' }, h('h2', null, t.projectsTitle),
        h('ul', null, projects.map((p, i) => h('li', { 'data-model': `projects.${i}` },
          h('button', { type: 'button', onclick: () => go(projectPath(member, p)) },
            h('span', { class: 'vt-frame' }, art(p.cover)), h('span', { class: 'txt' }, h('strong', null, p.title), h('span', null, p.description))))))),
      h('section', { class: 'vt-more' }, h('h2', null, t.links),
        h('ul', null, member.supplementary_link.map((l, i) => h('li', null, link(l, `member.supplementary_link.${i}`))))));
  }

  function player(file: string, title: string) {
    let time = 0;
    let playing = false;
    const picture = art(file);
    picture.classList.add('held');
    const bar = h('input', { type: 'range', min: 0, max: DURATION, step: 0.1, value: 0, 'aria-label': t.position, oninput: () => { time = Number(bar.value); paint(); } });
    const clock = h('span', { class: 'clock' });
    const button = h('button', { type: 'button', class: 'vt-icon', onclick: toggle });
    const paint = () => {
      bar.value = String(time);
      clock.textContent = `0:${String(Math.floor(time)).padStart(2, '0')} / 0:${DURATION}`;
    };
    const set = (on: boolean) => {
      playing = on;
      picture.classList.toggle('held', !on);
      button.replaceChildren(icon(on ? ICONS.pause : ICONS.play));
      button.setAttribute('aria-label', on ? t.pause : t.play);
    };
    function toggle() {
      set(!playing);
      if (!playing) return;
      if (time >= DURATION) time = 0;
      video?.stop();
      video = loop(element, (seconds) => {
        if (!playing) return false;
        time = Math.min(DURATION, time + seconds);
        paint();
        if (time >= DURATION) { set(false); return false; }
        return true;
      });
    }
    const element = h('figure', { class: 'vt-video' }, h('div', { class: 'vt-frame', role: 'img', 'aria-label': t.videoAlt(title) }, picture), h('figcaption', null, button, bar, clock));
    set(false);
    paint();
    return element;
  }

  function block(b: ProjectBlock, index: number, project: Project) {
    const body =
      b.type === 'title' ? h('h2', { tabindex: -1 }, b.content)
      : b.type === 'text' ? h('p', null, b.content)
      : b.type === 'video' ? player(b.content, project.title)
      : h('figure', { class: 'vt-frame', role: 'img', 'aria-label': t.imageAlt(project.title) }, art(b.content));
    return h('div', { class: `vt-block ${b.type}`, 'data-model': `blocks.${index}` }, body);
  }

  function project(p: Project) {
    const content = h('div', { class: 'vt-content' }, p.blocks.map((b, i) => block(b, i, p)));
    const jump = (index: number) => {
      const target = content.children[index] as HTMLElement;
      page.scrollTo({ top: page.scrollTop + target.getBoundingClientRect().top - page.getBoundingClientRect().top - 16, behavior: reducedMotion ? 'auto' : 'smooth' });
      target.querySelector<HTMLElement>('h2')?.focus({ preventScroll: true });
    };
    return h('article', { class: 'vt-project' },
      h('header', null,
        h('div', { class: 'vt-cover', 'data-model': 'cover' }, art(p.cover)),
        h('h1', { 'data-model': 'title' }, p.title),
        h('p', { class: 'lead', 'data-model': 'description' }, p.description),
        h('ul', { class: 'vt-chips', 'data-model': 'stack' }, p.stack.map((k) => h('li', null, k))),
        h('div', { class: 'vt-outs' }, p.supplementary_link.map((l, i) => link(l, `supplementary_link.${i}`)))),
      h('div', { class: 'vt-columns' },
        h('nav', { class: 'vt-toc', 'aria-label': t.toc }, h('h2', null, t.toc), h('ul', null, toc(p).map((e) => h('li', null, h('button', { type: 'button', onclick: () => jump(e.index) }, e.title))))),
        content));
  }

  const skeleton = () => h('div', { class: 'vt-skeleton' }, h('span'), h('span'), h('span'), h('p', null, t.loading));
  const notFound = () => h('div', { class: 'vt-404' }, h('h1', null, '404'), h('p', null, t.notFound));

  function render(route: Route, current: View) {
    switch (route.page) {
      case 'home': return home();
      case 'contact': return contactPage();
      case 'profile': {
        const found = current.model as { member: Member; projects: Project[] } | undefined;
        return found ? profile(found.member, found.projects) : skeleton();
      }
      case 'project': return current.model ? project(current.model as Project) : skeleton();
      default: return notFound();
    }
  }

  function contactPage() {
    const email = h('input', { id: 'vt-mail', type: 'email', autocomplete: 'off', placeholder: 'Email', 'aria-describedby': 'vt-mail-note' });
    const hint = h('p', { class: 'vt-hint', id: 'vt-mail-note' });
    const check = () => {
      const bad = email.value !== '' && !emailOk(email.value);
      hint.textContent = bad ? t.badMail : '';
      email.setAttribute('aria-invalid', String(bad));
      return !bad;
    };
    email.addEventListener('blur', check);
    email.addEventListener('input', () => { if (hint.textContent) check(); });
    const result = h('p', { class: 'vt-result' });
    return h('div', { class: 'vt-contact' },
      h('header', null, h('h1', null, 'Contact'), h('p', { class: 'lead' }, t.contactLead)),
      h('section', { class: 'vt-info' }, h('h2', null, t.info),
        h('p', null, icon(ICONS.mail), 'Email : contact@example.org'),
        h('p', null, icon(ICONS.phone), `${t.phone} : +33 1 99 00 00 00`),
        h('div', { class: 'vt-outs' }, link({ text: 'GitHub', link: 'https://example.org/code' }, ''), link({ text: 'LinkedIn', link: 'https://example.org/linkedin' }, ''))),
      h('form', {
        novalidate: true,
        onsubmit: (e: Event) => {
          e.preventDefault();
          result.textContent = check() ? t.notSent : '';
          if (check()) announce(t.notSent);
          else email.focus();
        },
      },
        h('h2', null, t.write),
        h('input', { type: 'text', placeholder: t.name, 'aria-label': t.name, autocomplete: 'off' }),
        h('label', { class: 'sr', for: 'vt-mail' }, 'Email'), email, hint,
        h('textarea', { placeholder: 'Message', 'aria-label': 'Message', rows: 5 }),
        h('button', { type: 'submit', class: 'vt-send' }, t.send), result));
  }

  /** `direction`: 1 forwards, -1 back, 0 first page. */
  function show(direction: number) {
    video?.stop();
    video = null;
    toast.classList.remove('on');
    const route = parse(nav.path);
    const current = view(db, route);
    const content = render(route, current);
    content.classList.add('vt-view');
    if (direction) content.classList.add(direction > 0 ? 'in' : 'out');
    const withBack = route.page === 'profile' || route.page === 'project' || (route.page === 'contact' && nav.canBack);
    back.disabled = !(withBack || nav.canBack);
    address.value = nav.path;
    page.replaceChildren(content);
    page.scrollTop = 0;
    if (open) model(current);
    if (direction) {
      // Keyboard and screen reader users start again from the title of the new page.
      const title = content.querySelector<HTMLElement>('h1') ?? page;
      title.tabIndex = -1;
      title.focus({ preventScroll: true });
      announce(t.opened(nav.path));
    }
  }

  show(0);
}
