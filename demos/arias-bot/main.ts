import './style.css';
import type { DemoContext } from '../_kit/types';
import { announce, h, s } from '../_kit/dom';
import { emblem } from '../_kit/emblem';
import { random } from '../_kit/random';
import { wait } from '../_kit/time';
import { COMMANDS, complete, handle, iterationLog, type BotState, type Role } from './bot';
import { channel, makeBan, network, REASONS, VIEWERS } from './data';
import { disconnect, FILTERS, findChannel, update, type Channel, type FilterName, type Report } from './network';

const TEXT = {
  fr: {
    rooms: 'Salons', dm: 'Privé', serverSide: 'Réseau et portail', you: 'Visiteur', role: 'Rôle', admin: 'Admin', member: 'Membre', bot: 'bot',
    input: 'Message ou commande', send: 'Envoyer', try: 'À essayer', commands: 'Commandes', logsEmpty: 'Tapez !log start dans #bot-commands pour suivre ici le journal du bot.',
    dmEmpty: 'Le bot envoie ici les codes demandés avec !code.', stopped: 'Le bot est arrêté.', restart: 'Relancer le bot',
    onlyCommands: 'Le bot ne lit les commandes que dans #bot-commands.', chat: 'Salon', net: 'Réseau', portal: 'Portail',
    master: (n: number) => `${n} compte${n > 1 ? 's' : ''} dans la liste commune`, daily: 'Mise à jour chaque jour à 5 h UTC', threadOn: 'Tâche quotidienne lancée', threadOff: 'Tâche quotidienne arrêtée (!thread start)', skip: 'Passer à 5 h',
    parts: ['Lire les bannis de chaque chaîne', 'Mettre à jour la liste commune', 'Bannir selon les filtres'], bans: (n: number) => `${n} banni${n > 1 ? 's' : ''}`,
    partner: 'partenaire', affiliate: 'affiliée', plain: 'non affiliée', fromBot: (c: string) => `via ${c}`, byMod: 'par la modération', noReason: 'sans commentaire', timeout: 'temporaire',
    unban: 'Débannir', banOne: 'Bannir un spectateur', simulated: 'Actions de modération Twitch, simulées.', channel: 'Chaîne', filters: 'Bans acceptés sur la chaîne',
    give: 'Give-Only : partage sans recevoir', receive: 'Receive-Only : reçoit sans partager', ignored: 'Les catégories sont ignorées tant que « Sans commentaire » est coché.',
    leave: 'Se déconnecter', join: 'Rejoindre le réseau', joinHelp: 'Demandez un code avec !code, puis saisissez-le ici.', code: 'Code reçu en privé', name: 'Nom de la chaîne', connect: 'Se connecter avec Twitch',
    badCode: 'Code inconnu : retour à l’entrée.', bannedMember: 'You are a banned member.', joined: (n: string) => `${n} a rejoint le réseau.`, left: (n: string) => `${n} a quitté le réseau.`, taken: 'Cette chaîne est déjà inscrite.',
    updated: (a: number, b: number) => `Mise à jour : ${a} ajout(s) à la liste, ${b} bannissement(s) appliqué(s).`,
    filterNames: { permanent: 'Définitif', timeout: 'Temporaire', commented: 'Avec commentaire', notcommented: 'Sans commentaire', sexism: 'Sexisme', homophobia: 'Homophobie', rascism: 'Racisme', backseat: 'Backseat', spam: 'Spam', username: 'Pseudo', other: 'Autre', trusted: 'Affiliées et partenaires seulement' },
    help: { '!update': 'lance la mise à jour', '!help': 'liste les commandes', '!code': 'code à usage unique', '!getid': 'identifiant d’une chaîne', '!ban': 'exclut un membre du réseau', '!unban': 'réintègre un membre', '!revert': 'annule les bans du bot sur une chaîne', '!thread start': 'lance la tâche quotidienne', '!thread stop': 'arrête la tâche', '!log start': 'suit le journal', '!log stop': 'arrête le suivi', '!stop': 'arrête le bot' },
    chatter: { '!update': 'Le banni d’AtelierNox est arrivé chez moi aussi.', '!code': 'Pense à vérifier tes messages privés.', '!thread start': 'Parfait, plus besoin d’y penser.', '!stop': 'Et voilà, il dort.', '!revert': 'Les bans manuels sont restés, c’est ce qu’il faut.' },
    hello: 'Quelqu’un peut lancer une mise à jour ? J’ai banni un compte chez AtelierNox.',
  },
  en: {
    rooms: 'Channels', dm: 'Private', serverSide: 'Network and portal', you: 'Visitor', role: 'Role', admin: 'Admin', member: 'Member', bot: 'bot',
    input: 'Message or command', send: 'Send', try: 'Try', commands: 'Commands', logsEmpty: 'Type !log start in #bot-commands to follow the bot log here.',
    dmEmpty: 'The bot sends here the codes asked with !code.', stopped: 'The bot is stopped.', restart: 'Restart the bot',
    onlyCommands: 'The bot only reads commands in #bot-commands.', chat: 'Chat', net: 'Network', portal: 'Portal',
    master: (n: number) => `${n} account${n > 1 ? 's' : ''} in the shared list`, daily: 'Update every day at 5:00 UTC', threadOn: 'Daily task running', threadOff: 'Daily task stopped (!thread start)', skip: 'Jump to 5:00',
    parts: ['Read the bans of each channel', 'Update the shared list', 'Ban according to filters'], bans: (n: number) => `${n} ban${n > 1 ? 's' : ''}`,
    partner: 'partner', affiliate: 'affiliate', plain: 'not affiliated', fromBot: (c: string) => `via ${c}`, byMod: 'by a moderator', noReason: 'no comment', timeout: 'temporary',
    unban: 'Unban', banOne: 'Ban a viewer', simulated: 'Twitch moderation actions, simulated.', channel: 'Channel', filters: 'Bans accepted on the channel',
    give: 'Give-Only: shares without receiving', receive: 'Receive-Only: receives without sharing', ignored: 'Categories are ignored while “Without comment” is checked.',
    leave: 'Disconnect', join: 'Join the network', joinHelp: 'Ask for a code with !code, then enter it here.', code: 'Code received privately', name: 'Channel name', connect: 'Connect with Twitch',
    badCode: 'Unknown code: back to the entry page.', bannedMember: 'You are a banned member.', joined: (n: string) => `${n} joined the network.`, left: (n: string) => `${n} left the network.`, taken: 'This channel is already registered.',
    updated: (a: number, b: number) => `Update: ${a} added to the list, ${b} ban(s) applied.`,
    filterNames: { permanent: 'Permanent', timeout: 'Timeout', commented: 'Only commented', notcommented: 'Without comment', sexism: 'Sexism', homophobia: 'Homophobia', rascism: 'Racism', backseat: 'Backseat', spam: 'Spam', username: 'Username', other: 'Other', trusted: 'Affiliates and partners only' },
    help: { '!update': 'runs the update', '!help': 'lists the commands', '!code': 'one-time code', '!getid': 'id of a channel', '!ban': 'excludes a member of the network', '!unban': 'lets a member back', '!revert': 'undoes the bot’s bans on a channel', '!thread start': 'starts the daily task', '!thread stop': 'stops the task', '!log start': 'follows the log', '!log stop': 'stops following', '!stop': 'stops the bot' },
    chatter: { '!update': 'The ban from AtelierNox reached my channel too.', '!code': 'Check your private messages.', '!thread start': 'Great, nothing to remember now.', '!stop': 'And off it goes.', '!revert': 'Manual bans stayed, as they should.' },
    hello: 'Can someone run an update? I banned an account on AtelierNox.',
  },
};

type Room = 'commands' | 'logs' | 'dm';
const ROOMS: Record<Room, string> = { commands: '#bot-commands', logs: '#bot-logs', dm: 'Arias_bot' };

export default function mount({ root, lang, reducedMotion }: DemoContext) {
  const t = TEXT[lang];
  const rng = random(41);
  const state: BotState = { running: true, thread: false, logging: false, codes: [], network: network() };
  let role: Role = 'admin';
  let room: Room = 'commands';
  let side: 'net' | 'portal' = 'net';
  let shown = 'BrumeLive';
  let open = 'AtelierNox';
  let part = 0;
  let selected = 0;
  let viewer = 5;
  let notice = '';
  const fresh = new Set<string>();
  const reacted = new Set<string>();
  const pendingLog: string[] = [];
  let clock = 14 * 60 + 2;

  const lists: Record<Room, HTMLElement> = {
    commands: h('ol', { class: 'msgs', tabindex: 0, 'aria-label': ROOMS.commands }),
    logs: h('ol', { class: 'msgs logs', tabindex: 0, 'aria-label': ROOMS.logs }),
    dm: h('ol', { class: 'msgs', tabindex: 0, 'aria-label': t.dm }),
  };
  const unread = new Set<Room>();

  const rooms = h('nav', { class: 'rooms', 'aria-label': t.rooms });
  const roles = h('div', { class: 'roles', role: 'group', 'aria-label': t.role },
    (['admin', 'member'] as Role[]).map((r) => h('button', { type: 'button', 'data-role': r, onclick: () => { role = r; drawRoles(); drawChips(); suggest(); } }, t[r])));
  const stage = h('div', { class: 'stage' }, lists.commands, lists.logs, lists.dm);
  const down = h('div', { class: 'down', hidden: true }, h('p', null, t.stopped), h('button', { type: 'button', onclick: restart }, t.restart));
  const chips = h('div', { class: 'chips', role: 'group', 'aria-label': t.try });
  const menu = h('ul', { class: 'menu', role: 'listbox', id: 'ab-menu', 'aria-label': t.commands, hidden: true });
  const input = h('input', { type: 'text', autocomplete: 'off', spellcheck: 'false', maxlength: 80, placeholder: t.input, 'aria-label': t.input, role: 'combobox', 'aria-controls': 'ab-menu', 'aria-expanded': 'false', oninput: () => { selected = 0; suggest(); }, onkeydown: keys });
  const form = h('form', { class: 'compose', onsubmit: (e: Event) => { e.preventDefault(); submit(input.value); } }, menu, input, h('button', { type: 'submit' }, t.send));

  const sideTabs = h('div', { class: 'side-tabs', role: 'group', 'aria-label': `${t.net}, ${t.portal}` },
    (['net', 'portal'] as const).map((k) => h('button', { type: 'button', 'data-side': k, onclick: () => { side = k; notice = ''; drawSide(); } }, t[k])));
  const panel = h('div', { class: 'panel', tabindex: 0, 'aria-label': `${t.net}, ${t.portal}` });
  const app = h('div', { class: 'ab', 'data-view': 'chat' });
  const views = h('div', { class: 'views', role: 'group', 'aria-label': `${t.chat}, ${t.serverSide}` },
    (['chat', 'side'] as const).map((v) => h('button', { type: 'button', 'aria-pressed': String(v === 'chat'), onclick: (e: Event) => {
      app.dataset.view = v;
      for (const b of views.children) b.setAttribute('aria-pressed', String(b === e.currentTarget));
    } }, v === 'chat' ? t.chat : t.serverSide)));

  app.append(views,
    h('section', { class: 'chat', 'aria-label': t.chat }, h('header', null, rooms, roles), stage, down, chips, form),
    h('aside', null, sideTabs, panel));
  root.append(app);

  // ---------------------------------------------------------------- messages
  function post(where: Room, author: string, text: string, isBot = false) {
    const list = lists[where];
    const last = list.lastElementChild as HTMLElement | null;
    const grouped = last?.dataset.author === author;
    clock += 1;
    const time = `${String(Math.floor(clock / 60) % 24).padStart(2, '0')}:${String(clock % 60).padStart(2, '0')}`;
    const face = isBot ? mark() : emblem(author);
    list.append(h('li', { 'data-author': author, class: `${grouped ? 'grouped' : ''}${isBot ? ' from-bot' : ''}` },
      grouped ? h('span', { class: 'gap' }) : face,
      h('div', null,
        grouped ? null : h('p', { class: 'who' }, h('strong', null, author), isBot ? h('em', null, t.bot) : null, h('time', null, time)),
        h('p', { class: 'body' }, text))));
    while (list.children.length > 60) list.firstElementChild!.remove();
    list.scrollTop = list.scrollHeight;
    if (where !== room) { unread.add(where); drawRooms(); }
  }

  function mark() {
    return s('svg', { viewBox: '0 0 40 40', class: 'mark', 'aria-hidden': 'true' },
      s('rect', { width: 40, height: 40, rx: 8 }),
      s('path', { d: 'M20 7 31 11v9c0 7-5 11-11 13C14 31 9 27 9 20v-9z' }),
      s('path', { d: 'm14 27 12-14' }));
  }

  function submit(raw: string) {
    const text = raw.trim();
    if (!text) return;
    input.value = '';
    suggest();
    if (room !== 'commands') {
      post(room, t.you, text);
      post(room, 'Arias_bot', t.onlyCommands, true);
      return;
    }
    post('commands', t.you, text);
    const before = state.logging;
    const out = handle(state, role, t.you, text, rng.next);
    if (!before) pendingLog.length = 0;
    pendingLog.push(...out.log);
    if (out.report) animate(out.report);
    wait(reducedMotion ? 0 : 260).then(() => {
      for (const r of out.replies) {
        post(r.to === 'dm' ? 'dm' : 'commands', 'Arias_bot', r.text, true);
        announce(`Arias_bot: ${r.text}`);
      }
      const command = COMMANDS.find((c) => text.startsWith(c.name))?.name as keyof typeof t.chatter | undefined;
      const line = command && t.chatter[command];
      // A member reacts the first time only.
      if (line && !reacted.has(command) && out.replies.length + out.log.length > 0) {
        reacted.add(command);
        wait(reducedMotion ? 0 : 900).then(() => post('commands', command === '!code' ? 'Sacha' : 'Noor', line));
      }
      down.hidden = state.running;
      drawChips();
      drawSide();
    });
  }

  function restart() {
    state.running = true;
    down.hidden = true;
    post('commands', 'Arias_bot', 'I am reborn.', true);
    drawChips();
  }

  // The original sends the last log line to #bot-logs every two seconds.
  setInterval(() => {
    if (!state.logging || !pendingLog.length || !root.isConnected) return;
    post('logs', 'Arias_bot', pendingLog.shift()!, true);
    drawEmpty();
  }, reducedMotion ? 200 : 700);

  async function animate(report: Report) {
    fresh.clear();
    for (const step of [1, 2, 3]) {
      part = step;
      if (step === 3) for (const a of report.applied) fresh.add(`${a.channel}/${a.user}`);
      drawSide();
      await wait(reducedMotion ? 0 : 550);
    }
    part = 4;
    drawSide();
    announce(t.updated(report.added.length, report.applied.length));
  }

  // ---------------------------------------------------------------- composer
  function suggest() {
    const found = complete(input.value, role);
    selected = Math.min(selected, Math.max(0, found.length - 1));
    menu.hidden = !found.length;
    input.setAttribute('aria-expanded', String(!!found.length));
    menu.replaceChildren(...found.map((c, i) => h('li', { role: 'option', id: `ab-opt-${i}`, 'aria-selected': String(i === selected), onpointerdown: (e: Event) => { e.preventDefault(); choose(i); } },
      h('code', null, `${c.name} ${c.args}`.trim()), h('span', null, t.help[c.name]))));
    if (found.length) input.setAttribute('aria-activedescendant', `ab-opt-${selected}`);
    else input.removeAttribute('aria-activedescendant');
  }

  function choose(i: number) {
    const c = complete(input.value, role)[i];
    if (!c) return;
    input.value = c.args ? `${c.name} ` : c.name;
    input.focus();
    suggest();
  }

  function keys(e: KeyboardEvent) {
    const n = menu.children.length;
    if (!n || menu.hidden) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      selected = (selected + (e.key === 'ArrowDown' ? 1 : n - 1)) % n;
      suggest();
    } else if (e.key === 'Tab' && !e.shiftKey) {
      e.preventDefault();
      choose(selected);
    } else if (e.key === 'Escape') menu.hidden = true;
  }

  function drawChips() {
    const admin = ['!update', '!help', '!getid PixelOrage', state.thread ? '!thread stop' : '!thread start', state.logging ? '!log stop' : '!log start', '!code', '!revert AtelierNox', '!ban 4821907', '!stop'];
    chips.replaceChildren(...(role === 'admin' ? admin : ['!code', '!help']).map((c, i) =>
      h('button', { type: 'button', class: i === 0 ? 'main' : '', onclick: () => { show('commands'); submit(c); } }, c)));
  }

  function drawRoles() {
    for (const b of roles.children) b.setAttribute('aria-pressed', String((b as HTMLElement).dataset.role === role));
  }

  function drawRooms() {
    rooms.replaceChildren(...(Object.keys(ROOMS) as Room[]).map((k) =>
      h('button', { type: 'button', 'aria-pressed': String(k === room), onclick: () => show(k) }, k === 'dm' ? t.dm : ROOMS[k], unread.has(k) ? h('b', null, lang === 'fr' ? ' (nouveau)' : ' (new)') : null)));
  }

  function show(next: Room) {
    room = next;
    unread.delete(next);
    for (const [k, list] of Object.entries(lists)) list.hidden = k !== next;
    lists[next].scrollTop = lists[next].scrollHeight;
    drawRooms();
    drawEmpty();
  }

  function drawEmpty() {
    for (const [k, text] of [['logs', t.logsEmpty], ['dm', t.dmEmpty]] as const) {
      const note = lists[k].querySelector('.empty');
      if (lists[k].querySelector('li:not(.empty)')) note?.remove();
      else if (!note) lists[k].append(h('li', { class: 'empty' }, text));
    }
  }

  // ---------------------------------------------------------------- network and portal
  function drawSide() {
    for (const b of sideTabs.children) b.setAttribute('aria-pressed', String((b as HTMLElement).dataset.side === side));
    const scroll = panel.scrollTop;
    const focused = (document.activeElement as HTMLElement | null)?.dataset.key;
    panel.replaceChildren(...(side === 'net' ? netView() : portalView()));
    panel.scrollTop = scroll;
    if (focused) panel.querySelector<HTMLElement>(`[data-key="${CSS.escape(focused)}"]`)?.focus();
  }

  function netView() {
    const { network: net } = state;
    const kind = (c: Channel) => (c.type ? t[c.type] : t.plain);
    return [
      h('h2', null, t.master(net.master.length)),
      h('div', { class: 'daily' },
        h('p', null, h('strong', null, t.daily), h('span', null, state.thread ? t.threadOn : t.threadOff)),
        h('button', { type: 'button', 'data-key': 'skip', disabled: !state.thread || !state.running, onclick: () => {
          const report = update(net);
          pendingLog.push(...iterationLog(report));
          animate(report);
        } }, t.skip)),
      h('ol', { class: 'parts' }, t.parts.map((label, i) => h('li', { class: part === i + 1 ? 'now' : part > i + 1 ? 'done' : '' }, label))),
      h('ul', { class: 'channels' }, net.channels.map((c) => h('li', null,
        h('button', { type: 'button', class: 'channel', 'data-key': c.name, 'aria-expanded': String(c.name === open), onclick: () => { open = open === c.name ? '' : c.name; drawSide(); } },
          emblem(c.name), h('span', null, h('strong', null, c.name), h('small', null, kind(c))), h('em', null, t.bans(c.bans.length))),
        c.name !== open ? null : h('div', { class: 'bans' },
          h('ul', null, c.bans.map((b) => h('li', { class: `${b.from ? 'bot' : ''}${fresh.has(`${c.name}/${b.user}`) ? ' fresh' : ''}` },
            h('span', null, h('strong', null, b.user), h('small', null, `${b.reason || t.noReason}${b.timeout ? `, ${t.timeout}` : ''}. ${b.from ? t.fromBot(b.from) : t.byMod}`)),
            h('button', { type: 'button', 'data-key': `${c.name}/${b.user}`, 'aria-label': `${t.unban} ${b.user}`, onclick: () => { c.bans = c.bans.filter((x) => x !== b); drawSide(); } }, t.unban)))),
          h('button', { type: 'button', class: 'add', 'data-key': `add/${c.name}`, onclick: () => {
            const used = new Set(net.channels.flatMap((x) => x.bans.map((b) => b.user)));
            const name = VIEWERS.find((v) => !used.has(v)) ?? `viewer_${++viewer}`;
            c.bans.push(makeBan(name, REASONS[viewer++ % REASONS.length]));
            fresh.clear();
            fresh.add(`${c.name}/${name}`);
            part = 0;
            drawSide();
          } }, t.banOne))))),
      h('p', { class: 'note' }, t.simulated),
    ];
  }

  function portalView() {
    const net = state.network;
    const current = findChannel(net, shown) ?? net.channels[0];
    const code = h('input', { name: 'code', 'data-key': 'code', autocomplete: 'off', spellcheck: 'false', required: true, value: state.codes.at(-1) ?? '' });
    const name = h('input', { name: 'channel', 'data-key': 'name', autocomplete: 'off', maxlength: 24, required: true, value: 'LunaQuartz' });
    const join = h('form', { class: 'join', onsubmit: (e: Event) => {
      e.preventDefault();
      const asked = name.value.trim();
      if (!state.codes.includes(code.value.trim())) notice = t.badCode;
      else if (findChannel(net, asked)) notice = t.taken;
      else {
        const id = 7000000 + net.channels.length * 1117;
        if (net.banned.includes(id)) notice = t.bannedMember;
        else {
          state.codes = state.codes.filter((c) => c !== code.value.trim());
          net.channels.push(channel(id, asked, '', [makeBan('blunt_spoon', 'spam links in chat')]));
          shown = open = asked;
          notice = t.joined(asked);
        }
      }
      announce(notice);
      drawSide();
    } },
      h('h3', null, t.join), h('p', null, t.joinHelp),
      h('label', null, t.code, code), h('label', null, t.name, name),
      h('button', { type: 'submit', 'data-key': 'connect' }, t.connect),
      h('p', { class: 'notice' }, notice));
    if (!current) return [join];
    const check = (key: string, label: string, on: boolean, set: (v: boolean) => void) =>
      h('label', { class: 'check' }, h('input', { type: 'checkbox', 'data-key': key, checked: on, onchange: (e: Event) => { set((e.target as HTMLInputElement).checked); drawSide(); } }), h('span', null, label));
    return [
      h('label', { class: 'pick' }, t.channel, h('select', { 'data-key': 'pick', onchange: (e: Event) => { shown = (e.target as HTMLSelectElement).value; drawSide(); } },
        net.channels.map((c) => h('option', { selected: c === current, value: c.name }, c.name)))),
      h('fieldset', null, h('legend', null, t.filters),
        FILTERS.map((f: FilterName) => check(f, t.filterNames[f], current.filters[f], (v) => (current.filters[f] = v))),
        current.filters.notcommented ? h('p', { class: 'note' }, t.ignored) : null),
      h('div', { class: 'options' },
        check('give', t.give, current.giveOnly, (v) => (current.giveOnly = v)),
        check('receive', t.receive, current.receiveOnly, (v) => (current.receiveOnly = v))),
      h('button', { type: 'button', class: 'leave', 'data-key': 'leave', onclick: () => {
        disconnect(net, current.name);
        notice = t.left(current.name);
        shown = net.channels[0]?.name ?? '';
        announce(notice);
        drawSide();
      } }, t.leave),
      join,
    ];
  }

  post('commands', 'Arias_bot', 'I am reborn.', true);
  post('commands', 'Noor', '!help');
  post('commands', 'Arias_bot', 'Available commands : !help | !code', true);
  post('commands', 'Sacha', t.hello);
  show('commands');
  drawRoles();
  drawChips();
  drawSide();
}
