import './style.css';
import type { DemoContext } from '../_kit/types';
import { announce, h, s } from '../_kit/dom';
import { emblem } from '../_kit/emblem';
import { wait } from '../_kit/time';
import logo from './assets/logo.webp?url';
import { chart } from './chart';
import { player, REGIONS, type Player } from './data';
import { averages, kda, METRICS, select, toCsv, trend, type Filter, type Game, type Metric } from './stats';

const TEXT = {
  fr: {
    name: "Nom d'invocateur", region: 'Région', go: 'Voir les stats', export: 'Exporter', update: 'Mettre à jour', updating: 'Mise à jour…',
    try: 'Essayez n’importe quel nom : les parties sont inventées.', games: (n: number) => `${n} partie${n > 1 ? 's' : ''}`, none: 'Aucune partie avec ce filtre.',
    all: 'Toutes les parties', ranked: 'Classées seulement', every: 'Tous les champions', champion: 'Champion', queue: 'File',
    winrate: 'Victoires', win: 'victoire', loss: 'défaite', rankedOne: 'Classée', normal: 'Normale', trend: 'Tendance',
    metrics: { participation: 'Participation aux kills', minions: 'Sbires par minute', vision: 'Vision par minute', deaths: 'Morts' },
    better: 'en progrès', worse: 'en recul', flat: 'stable', matches: 'Historique', calls: 'Appels à l’API de Riot', cached: 'déjà en base, aucun appel', stored: 'enregistrée en base',
    added: (n: number) => `${n} parties ajoutées`, chart: 'Évolution au fil des parties',
  },
  en: {
    name: 'Summoner name', region: 'Region', go: 'Get stats', export: 'Export', update: 'Update', updating: 'Updating…',
    try: 'Try any name: the games are made up.', games: (n: number) => `${n} game${n > 1 ? 's' : ''}`, none: 'No game with this filter.',
    all: 'All games', ranked: 'Ranked only', every: 'All champions', champion: 'Champion', queue: 'Queue',
    winrate: 'Win rate', win: 'win', loss: 'loss', rankedOne: 'Ranked', normal: 'Normal', trend: 'Trend',
    metrics: { participation: 'Kill participation', minions: 'Minions per minute', vision: 'Vision per minute', deaths: 'Deaths' },
    better: 'improving', worse: 'declining', flat: 'steady', matches: 'Match history', calls: 'Calls to the Riot API', cached: 'already stored, no call', stored: 'stored',
    added: (n: number) => `${n} games added`, chart: 'Evolution game after game',
  },
};

const METRIC_NAMES: Metric[] = ['participation', 'minions', 'vision', 'deaths'];

export default function mount({ root, lang, reducedMotion }: DemoContext) {
  const t = TEXT[lang];
  const number = (value: number, digits: number) => value.toLocaleString(lang === 'fr' ? 'fr-FR' : 'en-GB', { minimumFractionDigits: digits, maximumFractionDigits: digits });
  const format = (metric: Metric, value: number) =>
    metric === 'participation' ? `${number(value, 0)}${lang === 'fr' ? '\u00a0' : ''}%` : metric === 'deaths' ? number(value, Number.isInteger(value) ? 0 : 1) : number(value, metric === 'vision' ? 2 : 1);

  let current: Player = player('Kestrel', REGIONS[0]);
  let filter: Filter = { ranked: false, champion: null };
  let metric: Metric = 'minions';
  let busy = false;

  // Header: search, export, update.
  const name = h('input', { name: 'name', value: current.name, maxlength: 16, required: true, autocomplete: 'off', spellcheck: 'false', 'aria-label': t.name, placeholder: t.name });
  const region = h('select', { 'aria-label': t.region }, REGIONS.map((r) => h('option', null, r)));
  const update = h('button', { class: 'solid', type: 'button', onclick: refresh }, t.update);
  const header = h('header', { class: 'lu-head' },
    h('img', { src: logo, alt: 'Level.Up', width: 880, height: 200 }),
    h('form', { onsubmit: search }, name, region, h('button', { type: 'submit' }, t.go)),
    h('div', { class: 'acts' }, h('button', { type: 'button', onclick: save }, t.export), update),
  );

  // Profile: who, and four gauges.
  const who = h('div', { class: 'who' });
  const gauges = { winrate: gauge(t.winrate), participation: gauge(t.metrics.participation), minions: gauge(t.metrics.minions), vision: gauge(t.metrics.vision) };
  const score = h('div', { class: 'score' }, h('strong'), h('span'));

  // Filters: one row above everything they change.
  const queue = h('div', { class: 'switch', role: 'group', 'aria-label': t.queue },
    [false, true].map((ranked) => h('button', { type: 'button', 'aria-pressed': String(!ranked), onclick: () => setFilter({ ranked }) }, ranked ? t.ranked : t.all)));
  const champion = h('select', { 'aria-label': t.champion, onchange: () => setFilter({ champion: champion.value || null }) });

  const tabs = h('div', { class: 'tabs', role: 'group', 'aria-label': t.chart },
    METRIC_NAMES.map((m) => h('button', { type: 'button', 'data-metric': m, onclick: () => { metric = m; draw(); } }, h('span', null, t.metrics[m]), h('strong'), h('em'))));
  const rows = new Map<Game, HTMLElement>();
  const plot = chart({
    format, still: reducedMotion,
    result: (g) => (g.win ? t.win : t.loss),
    summary: (m, games) => `${t.metrics[m]}, ${t.games(games.length)}. ${direction(m, games).text}`,
    onFocus(game) {
      for (const [g, row] of rows) row.classList.toggle('on', g === game);
      if (game) {
        const row = rows.get(game)!;
        list.scrollTo({ top: row.offsetTop - list.clientHeight / 2 + row.offsetHeight / 2, behavior: reducedMotion ? 'auto' : 'smooth' });
      }
    },
  });
  const legend = h('p', { class: 'legend' }, h('span', { class: 'win' }, t.win), h('span', { class: 'loss' }, t.loss), h('span', { class: 'tr' }, t.trend));
  const list = h('ol', { class: 'games', tabindex: 0, 'aria-label': t.matches });
  const calls = h('ol', { class: 'calls', 'aria-label': t.calls });

  root.append(h('div', { class: 'lu' }, header,
    h('section', { class: 'profile' }, who, score, Object.values(gauges).map((g) => g.element)),
    h('div', { class: 'filters' }, queue, champion, h('p', { class: 'hint' }, t.try)),
    h('section', { class: 'evolution' }, tabs, plot.element, h('footer', null, legend, calls)),
    list,
  ));

  function gauge(label: string) {
    const arc = s('circle', { class: 'arc', r: 42, cx: 50, cy: 50, pathLength: 100, 'stroke-dasharray': '0 100' });
    const value = h('strong');
    return {
      element: h('div', { class: 'gauge' }, h('div', { class: 'dial' }, s('svg', { viewBox: '0 0 100 100', 'aria-hidden': 'true' }, s('circle', { class: 'track', r: 42, cx: 50, cy: 50 }), arc), value), h('span', null, label)),
      set(text: string, share: number) {
        value.textContent = text;
        arc.setAttribute('stroke-dasharray', `${Math.min(100, Math.max(0, share * 100))} 100`);
      },
    };
  }

  function direction(m: Metric, games: Game[]) {
    const line = trend(games.map(METRICS[m]));
    const change = line ? (line.end - line.start) / Math.max(0.01, Math.abs(line.start)) : 0;
    const good = m === 'deaths' ? -change : change;
    return { text: Math.abs(change) < 0.06 ? t.flat : good > 0 ? t.better : t.worse, tone: Math.abs(change) < 0.06 ? '' : good > 0 ? 'up' : 'down' };
  }

  function draw(fresh = new Set<Game>()) {
    const games = select(current.games, filter);
    const a = averages(games);
    who.replaceChildren(emblem(current.name, { pair: 5 }), h('div', null, h('h2', null, current.name), h('p', null, `${current.region}, ${t.games(games.length)}`)));
    gauges.winrate.set(format('participation', a.winrate), a.winrate / 100);
    gauges.participation.set(format('participation', a.participation), a.participation / 100);
    gauges.minions.set(format('minions', a.minions), a.minions / 12);
    gauges.vision.set(format('vision', a.vision), a.vision / 3.5);
    score.firstChild!.textContent = number(a.kda, 2);
    score.lastChild!.textContent = `${number(a.kills, 1)} / ${number(a.deaths, 1)} / ${number(a.assists, 1)}`;
    // Same thresholds as the original: red under 1, blue under 3, gold above.
    score.dataset.tier = a.kda >= 3 ? 'gold' : a.kda >= 1 ? 'blue' : 'red';

    [...queue.children].forEach((b, i) => b.setAttribute('aria-pressed', String(filter.ranked === (i === 1))));
    const champions = [...new Set(current.games.map((g) => g.champion))].sort();
    champion.replaceChildren(h('option', { value: '' }, t.every), ...champions.map((c) => h('option', { value: c, selected: c === filter.champion }, c)));
    for (const tab of tabs.children as HTMLCollectionOf<HTMLElement>) {
      const m = tab.dataset.metric as Metric;
      const d = direction(m, games);
      tab.setAttribute('aria-pressed', String(m === metric));
      tab.querySelector('strong')!.textContent = format(m, a[m]);
      const em = tab.querySelector('em')!;
      em.textContent = d.text;
      em.className = d.tone;
    }

    rows.clear();
    list.replaceChildren(...[...games].reverse().map((g) => {
      const row = h('li', { class: `${g.win ? 'win' : 'loss'}${fresh.has(g) ? ' fresh' : ''}`, onpointerenter: () => plot.focus(g), onpointerleave: () => plot.focus(null) },
        emblem(g.champion),
        h('div', null, h('strong', null, `${g.kills} / ${g.deaths} / ${g.assists}`), h('span', null, g.champion)),
        h('div', null, h('strong', { class: 'ratio' }, number(kda(g), 2)), h('span', null, `${g.win ? t.win : t.loss}, ${Math.floor(g.seconds / 60)}:${String(g.seconds % 60).padStart(2, '0')}`)),
      );
      rows.set(g, row);
      return row;
    }));
    if (!games.length) list.append(h('li', { class: 'empty' }, t.none));
    plot.show(games, metric);
  }

  function setFilter(next: Partial<Filter>) {
    filter = { ...filter, ...next };
    draw();
    announce(t.games(select(current.games, filter).length));
  }

  function log(path: string, note: string) {
    calls.prepend(h('li', null, h('code', null, path), h('span', null, note)));
    while (calls.children.length > 3) calls.lastChild!.remove();
  }

  function search(event: Event) {
    event.preventDefault();
    const asked = name.value.trim();
    if (!asked || busy) return;
    current = player(asked, region.value);
    filter = { ranked: false, champion: null };
    calls.replaceChildren();
    log(`summoner/v4/by-name/${encodeURIComponent(asked)}`, '200');
    draw();
  }

  /** Same order as the original: list of the last games, then one call for each game that is not stored yet. */
  async function refresh() {
    if (busy) return;
    busy = true;
    update.disabled = true;
    update.textContent = t.updating;
    const count = 2 + (current.games.length % 3);
    const target = current;
    log('match/v5/by-puuid/ids?count=10', '200');
    await wait(420);
    log(`${10 - count} × match/v5/{id}`, t.cached);
    const fresh = new Set<Game>();
    for (let i = 0; i < count; i++) {
      await wait(380);
      const [game] = target.play(1);
      fresh.add(game);
      log(`match/v5/${game.id}`, t.stored);
      if (target === current) draw(fresh);
    }
    announce(t.added(count));
    busy = false;
    update.disabled = false;
    update.textContent = t.update;
  }

  function save() {
    const url = URL.createObjectURL(new Blob([toCsv(select(current.games, filter))], { type: 'text/csv' }));
    h('a', { href: url, download: `level-up-${current.name.replace(/[^\p{L}\p{N}]+/gu, '-')}.csv` }).click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  for (const path of ['summoner/v4/by-name/Kestrel', 'match/v5/by-puuid/ids?count=10', '10 × match/v5/{id}']) log(path, '200');
  draw();
}
