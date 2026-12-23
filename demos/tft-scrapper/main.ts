import './style.css';
import type { DemoContext } from '../_kit/types';
import { announce, h } from '../_kit/dom';
import { loop } from '../_kit/time';
import { run, type Step } from './run';
import { leaderboard, leaderboardPage, profile, profilePage } from './site';
import { CLOSE, formatFloat, type Changes, type Mean, type Player } from './scraper';

const TEXT = {
  fr: {
    site: 'Le site (inventé)', view: 'Vue', page: 'Page', source: 'Code source', board: 'Classement des marées', rank: 'Rang', player: 'Joueur', region: 'Région',
    history: (n: string) => `Parties de ${n}`, unread: 'au-delà de la limite', place: 'Place', patch: 'Patch', augments: 'Augmentations', address: 'Adresse lue',
    program: 'Le programme', regionAsk: 'Région', all: 'Toutes', players: 'Joueurs', games: 'Parties par joueur',
    play: 'Lancer', pause: 'Pause', again: 'Relancer', step: 'Un élément', speed: 'Vitesse', slow: 'Lente', normal: 'Normale', fast: 'Rapide',
    modify: 'Modifier la page', changes: { extraScript: 'Un script ajouté après les données', newAttribute: 'Un attribut de plus sur la balise', renamedKey: 'La liste des parties renommée', missingPlacement: 'Une partie sans placement', newNaming: 'Une augmentation nommée autrement' },
    console: 'Console', rows: 'Parties retenues', none: 'Aucune pour l’instant.', result: 'augment_mean.csv', later: 'Le fichier est écrit à la fin, après la dernière partie.',
    augment: 'Augmentation', average: 'Place moyenne', count: 'Parties', download: 'Télécharger le CSV', raw: 'Contenu du fichier', crashed: 'Le programme s’arrête. Aucun fichier n’est écrit.',
    empty: 'Le fichier ne contient que sa ligne de titre.', done: (n: number) => `Fichier écrit, ${n} augmentations.`, lower: 'Plus la place est basse, meilleur est le résultat.',
  },
  en: {
    site: 'The website (invented)', view: 'View', page: 'Page', source: 'Page source', board: 'Tide leaderboard', rank: 'Rank', player: 'Player', region: 'Region',
    history: (n: string) => `Games of ${n}`, unread: 'beyond the limit', place: 'Place', patch: 'Patch', augments: 'Augments', address: 'Address being read',
    program: 'The program', regionAsk: 'Region', all: 'All', players: 'Players', games: 'Games per player',
    play: 'Run', pause: 'Pause', again: 'Run again', step: 'One element', speed: 'Speed', slow: 'Slow', normal: 'Normal', fast: 'Fast',
    modify: 'Change the page', changes: { extraScript: 'A script added after the data', newAttribute: 'One more attribute on the tag', renamedKey: 'The list of games renamed', missingPlacement: 'A game without a placement', newNaming: 'An augment named differently' },
    console: 'Console', rows: 'Games kept', none: 'None yet.', result: 'augment_mean.csv', later: 'The file is written at the end, after the last game.',
    augment: 'Augment', average: 'Average place', count: 'Games', download: 'Download the CSV', raw: 'File content', crashed: 'The program stops. No file is written.',
    empty: 'The file only holds its header line.', done: (n: number) => `File written, ${n} augments.`, lower: 'The lower the place, the better the result.',
  },
};

const SPEEDS = { slow: 1.4, normal: 4, fast: 30 };
const pretty = (name: string) => name.split('_').at(-1)!.replace(/([a-z])([A-Z])/g, '$1 $2');

export default function mount({ root, lang, reducedMotion }: DemoContext) {
  const t = TEXT[lang];
  const separator = lang === 'fr' ? ',' : '.';

  let changes: Changes = {};
  let steps: Step[] = [];
  let at = 0;
  let playing = !reducedMotion;
  let pending = 0;
  let source = false;
  let sort: { key: 'name' | 'mean' | 'games'; up: boolean } | null = null;

  const option = (value: string, label: string, selected = false) => h('option', { value, selected }, label);
  const region = h('select', { onchange: restart }, option('All', t.all), ['EUW', 'NA', 'KR', 'BR'].map((r) => option(r, r)));
  const players = h('select', { onchange: restart }, [1, 2, 3, 5, 8].map((n) => option(String(n), String(n), n === 3)));
  const games = h('select', { onchange: restart }, [2, 4, 6, 8].map((n) => option(String(n), String(n), n === 6)));
  const speed = h('select', null, (['slow', 'normal', 'fast'] as const).map((s) => option(s, t[s], s === 'normal')));
  const play = h('button', { type: 'button', class: 'go', onclick: toggle });
  const next = h('button', { type: 'button', onclick: () => { playing = false; advance(); } }, t.step);
  const boxes = (Object.keys(t.changes) as (keyof Changes)[]).map((key) =>
    h('label', null, h('input', { type: 'checkbox', onchange: (e: Event) => { changes = { ...changes, [key]: (e.target as HTMLInputElement).checked }; restart(); } }), h('span', null, t.changes[key])));

  const address = h('p', { class: 'address', 'aria-label': t.address });
  const views = h('div', { class: 'switch', role: 'group', 'aria-label': t.view },
    [false, true].map((s) => h('button', { type: 'button', onclick: () => { source = s; render(); } }, s ? t.source : t.page)));
  const page = h('div', { class: 'page', tabindex: 0, 'aria-label': t.site });
  const output = h('ol', { class: 'console', tabindex: 0, 'aria-label': t.console });
  const extracted = h('div', { class: 'extracted', tabindex: 0, 'aria-label': t.rows });
  const result = h('div', { class: 'result' });
  const rowsTitle = h('h3');

  root.append(h('div', { class: 'tf' },
    h('section', { class: 'web' }, h('div', { class: 'bar' }, address, views), page),
    h('section', { class: 'prog' },
      h('div', { class: 'ask' }, ([[t.regionAsk, region], [t.players, players], [t.games, games]] as const).map(([label, field]) => h('label', null, h('span', null, label), field))),
      h('div', { class: 'controls' }, play, next, h('label', null, h('span', null, t.speed), speed)),
      h('details', null, h('summary', null, t.modify), h('div', { class: 'boxes' }, boxes)),
      output,
      h('div', { class: 'data' }, rowsTitle, extracted),
      result,
    ),
  ));

  const animation = loop(root, (seconds) => {
    if (!playing) return false;
    pending += Math.max(0, seconds) * SPEEDS[speed.value as keyof typeof SPEEDS];
    while (pending >= 1 && playing) { pending--; advance(); }
    return playing;
  });

  function restart() {
    steps = run({ region: region.value, players: Number(players.value), games: Number(games.value), changes, separator });
    at = 0;
    pending = 0;
    sort = null;
    playing = !reducedMotion;
    if (reducedMotion) at = steps.length - 1;
    render();
    animation.wake();
  }

  function toggle() {
    if (at >= steps.length - 1) { at = 0; playing = true; }
    else playing = !playing;
    render();
    animation.wake();
  }

  function advance() {
    if (at >= steps.length - 1) return;
    at++;
    if (at >= steps.length - 1) {
      playing = false;
      const last = steps[at];
      announce(last.kind === 'csv' ? t.done(last.rows.length) : t.crashed);
    }
    render();
  }

  function render() {
    const step = steps[at];
    const past = steps.slice(0, at + 1);
    play.textContent = playing ? t.pause : at >= steps.length - 1 ? t.again : t.play;
    next.disabled = at >= steps.length - 1;
    [...views.children].forEach((b, i) => b.setAttribute('aria-pressed', String(source === (i === 1))));
    renderSite(past);
    renderConsole(past);
    renderExtracted(past);
    renderResult(step);
  }

  /** The page the program is on: the leaderboard, then each profile in turn. */
  function renderSite(past: Step[]) {
    const step = past.at(-1)!;
    const visit = past.findLast((s) => s.kind === 'profile' || s.kind === 'leaderboard' || s.kind === 'player')!;
    const onProfile = visit.kind === 'profile' && !(step.kind === 'crash' && step.where === 'leaderboard');
    address.textContent = onProfile ? visit.url : (past[0] as Extract<Step, { kind: 'leaderboard' }>).url;
    const current = step.kind === 'match' || step.kind === 'discard' ? step.position : -1;
    const who = step.kind === 'player' ? step.index : -1;
    const player: Player | null = onProfile ? visit.player : null;

    if (source) {
      const html = player ? profilePage(player, changes) : leaderboardPage(region.value, changes);
      const open = html.match(/<script[^>]*__NEXT_DATA__[^>]*>/)![0];
      const [before, rest] = html.split(open);
      const end = rest.indexOf('</script>');
      const items: unknown[] = player ? profile(player, changes) : leaderboard(region.value);
      const key = player ? (changes.renamedKey ? 'games' : 'matches') : 'data';
      const mark = player ? current : who;
      page.className = 'page source';
      page.replaceChildren(h('pre', null,
        `${before.replace(/></g, '>\n<')}\n`, h('b', { class: changes.newAttribute ? 'broken' : '' }, open), '\n',
        `{"props":{"pageProps":{${player ? '"initialData":{' : ''}\n  "${key}": [\n`,
        items.map((item, i) => [h('span', { class: i === mark ? 'now' : '' }, `    ${JSON.stringify(item)}`), ',\n']),
        `  ]\n}}${player ? '}' : ''}}\n`, h('b', { class: changes.extraScript ? 'broken' : '' }, rest.slice(end) === CLOSE ? CLOSE : rest.slice(end)),
      ));
    } else if (player) {
      page.className = 'page';
      page.replaceChildren(h('p', { class: 'brand' }, 'Marées d’Ambre'), h('h2', null, t.history(player.playerName)),
        h('ol', { class: 'games' }, profile(player, changes).map((m, i) => h('li', { class: i === current ? (step.kind === 'discard' ? 'now bad' : 'now') : i >= Number(games.value) ? 'skipped' : '' },
          h('strong', { title: t.place }, m.info.placement ?? '—'),
          h('div', null, h('p', null, `${m.id}, patch ${m.patch}${i >= Number(games.value) ? `, ${t.unread}` : ''}`), h('ul', null, m.info.augments.map((a) => h('li', null, pretty(a)))))))));
    } else {
      page.className = 'page';
      page.replaceChildren(h('p', { class: 'brand' }, 'Marées d’Ambre'), h('h2', null, t.board),
        h('table', null,
          h('thead', null, h('tr', null, [t.rank, t.player, t.region].map((c) => h('th', null, c)))),
          h('tbody', null, leaderboard(region.value).map((p, i) => h('tr', { class: i === who ? 'now' : i >= Number(players.value) ? 'skipped' : '' },
            h('td', null, i + 1), h('td', null, p.playerName), h('td', null, p.region))))));
    }
    const lit = page.querySelector<HTMLElement>('.now');
    if (lit) page.scrollTo({ top: lit.offsetTop - page.clientHeight / 2, behavior: 'auto' });
    else page.scrollTop = 0;
  }

  function renderConsole(past: Step[]) {
    const lines: [string, string?][] = [['Leaderboard extraction ...']];
    let matching = false;
    for (const s of past) {
      if (s.kind === 'profile') {
        if (!matching) lines.push(['Matchs extraction ... (may take a while)']);
        matching = true;
        lines.push([`Extracting ${s.player.playerName}'s games ...`]);
      }
      if (s.kind === 'nogames') lines.push(['Object reference not set to an instance of an object.', 'bad'], ['Failed to load games', 'bad']);
      if (s.kind === 'csv') lines.push(['Mean calculation and CSV file generation ...']);
      if (s.kind === 'crash') {
        if (s.where === 'csv') lines.push(['Mean calculation and CSV file generation ...']);
        lines.push([`Unhandled exception. ${s.error}`, 'bad']);
      }
    }
    output.replaceChildren(...lines.map(([text, tone]) => h('li', { class: tone }, text)));
    output.scrollTop = output.scrollHeight;
  }

  function renderExtracted(past: Step[]) {
    const kept = past.flatMap((s) => (s.kind === 'match' ? [s.match] : []));
    const dropped = past.filter((s) => s.kind === 'discard').length;
    rowsTitle.textContent = `${t.rows} : ${kept.length}${dropped ? (lang === 'fr' ? ` (${dropped} écartée${dropped > 1 ? 's' : ''})` : ` (${dropped} dropped)`) : ''}`;
    if (lang === 'en') rowsTitle.textContent = rowsTitle.textContent.replace(' :', ':');
    extracted.replaceChildren(kept.length
      ? h('table', null,
          h('thead', null, h('tr', null, ['id', t.patch, t.place, t.augments].map((c) => h('th', null, c)))),
          h('tbody', null, kept.map((m) => h('tr', null, h('td', null, m.id), h('td', null, m.patch), h('td', null, m.placement), h('td', null, m.augments.filter((a) => a !== null).map(pretty).join(', '))))))
      : h('p', null, t.none));
    extracted.scrollTop = extracted.scrollHeight;
  }

  function renderResult(step: Step) {
    const open = result.querySelector('details')?.open;
    if (step.kind !== 'csv') {
      result.replaceChildren(h('h3', null, t.result), h('p', { class: step.kind === 'crash' ? 'bad' : '' }, step.kind === 'crash' ? t.crashed : t.later));
      return;
    }
    const rows = [...step.rows];
    if (sort) rows.sort((a, b) => (sort!.key === 'name' ? a.name.localeCompare(b.name) : a[sort!.key] - b[sort!.key]) * (sort!.up ? 1 : -1));
    const head = (key: 'name' | 'mean' | 'games', label: string) =>
      h('th', { 'aria-sort': sort?.key === key ? (sort.up ? 'ascending' : 'descending') : 'none' },
        h('button', { type: 'button', onclick: () => { sort = { key, up: sort?.key === key ? !sort.up : key !== 'games' }; renderResult(step); result.querySelector<HTMLElement>(`[data-sort="${key}"]`)!.focus(); }, 'data-sort': key },
          label, h('i', { 'aria-hidden': 'true' }, sort?.key === key ? (sort.up ? '↑' : '↓') : '')));
    result.replaceChildren(
      h('div', { class: 'head' }, h('h3', null, t.result), h('button', { type: 'button', onclick: () => save(step.text) }, t.download)),
      rows.length
        ? h('div', { class: 'scroll', tabindex: 0, 'aria-label': t.result }, h('table', null,
            h('thead', null, h('tr', null, head('name', t.augment), head('mean', t.average), head('games', t.count))),
            h('tbody', null, rows.map((r: Mean) => h('tr', null, h('td', null, r.name),
              h('td', { class: 'mean' }, h('span', null, formatFloat(r.mean, separator)), h('i', { style: `width:${((8.6 - r.mean) / 8) * 100}%` })),
              h('td', null, r.games))))))
        : h('p', null, t.empty),
      h('details', { open }, h('summary', null, t.raw), h('pre', { tabindex: 0, 'aria-label': t.raw }, step.text)),
    );
  }

  function save(text: string) {
    const url = URL.createObjectURL(new Blob([text], { type: 'text/csv' }));
    h('a', { href: url, download: 'augment_mean.csv' }).click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  restart();
}
