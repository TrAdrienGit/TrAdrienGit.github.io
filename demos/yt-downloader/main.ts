import type { DemoContext } from '../_kit/types';
import { announce, h, s } from '../_kit/dom';
import { emblem } from '../_kit/emblem';
import { loop } from '../_kit/time';
import { EXAMPLES, VIDEOS, type Video } from './data';
import {
  AUDIO_FORMATS, createJob, fileName, formatBytes, formatEta, isAudio, listQualities, pickQuality, progressText, qualityOptions, selector, step, videoIdFromUrl, VIDEO_FORMATS, watchUrl,
  type Format, type Job, type Message,
} from './logic';
import { thumb } from './thumbs';

const TEXT = {
  fr: {
    address: 'Adresse de la vidéo', go: 'Ouvrir', tabs: 'Onglets', newTab: 'Nouvel onglet', close: 'Fermer l’onglet', empty: 'Collez l’adresse d’une vidéo, ou choisissez un exemple.',
    invented: 'Site et vidéos inventés : la vraie extension agit sur les pages vidéo de YouTube. Rien n’est téléchargé.', unknown: 'Pas de page vidéo à cette adresse : le bouton n’apparaît pas.',
    hood: 'Sous le capot', messages: 'Messages', command: 'yt-dlp', folder: 'Dossier', downloads: 'Téléchargements', noFile: 'Aucun fichier pour le moment.', reveal: 'Fichier montré dans le dossier.',
    running: 'Un processus par téléchargement', idle: 'Aucun hôte lancé.', noMessage: 'Les messages entre l’extension et l’hôte s’affichent ici.',
    noCommand: 'Lancez un téléchargement pour voir les arguments passés à yt-dlp.', note: 'Terminé', fail: 'Échec', dismiss: 'Fermer la notification', cached: 'liste en mémoire pendant 10 min',
    subscribe: 'S’abonner', views: (n: string) => `${n} vues`,
  },
  en: {
    address: 'Video address', go: 'Open', tabs: 'Tabs', newTab: 'New tab', close: 'Close tab', empty: 'Paste a video address, or pick an example.',
    invented: 'Made-up site and videos: the real extension works on YouTube video pages. Nothing is downloaded.', unknown: 'No video page at this address: the button does not appear.',
    hood: 'Under the hood', messages: 'Messages', command: 'yt-dlp', folder: 'Folder', downloads: 'Downloads', noFile: 'No file yet.', reveal: 'File shown in the folder.',
    running: 'One process per download', idle: 'No host running.', noMessage: 'Messages between the extension and the host show up here.',
    noCommand: 'Start a download to see the arguments given to yt-dlp.', note: 'Done', fail: 'Failed', dismiss: 'Dismiss notification', cached: 'list kept in memory for 10 min',
    subscribe: 'Subscribe', views: (n: string) => `${n} views`,
  },
};

interface Tab {
  key: number;
  video: Video | null;
  open: boolean;
  loading: number;
  busy: boolean;
  job: Job | null;
  status: { text: string; percent: number | null; kind: '' | 'ok' | 'err' } | null;
  path: string | null;
  error: string;
  closed: boolean;
}

type Panel = 'messages' | 'command' | 'folder';

export default function mount({ root, lang, reducedMotion }: DemoContext) {
  const t = TEXT[lang];
  let keys = 0;
  // The extension keeps the last format and quality.
  let format: Format = 'mp4';
  let quality = 'best';
  let panel: Panel = 'messages';
  let command = '';
  const failed = new Set<string>();
  const cache = new Set<string>();
  const messages: { out: boolean; text: string; kind: string }[] = [];
  const files: { name: string; size: number }[] = [];
  const jobs: Tab[] = [];

  const makeTab = (video: Video | null): Tab => ({ key: ++keys, video, open: false, loading: 0, busy: false, job: null, status: null, path: null, error: '', closed: false });
  const tabs: Tab[] = [makeTab(VIDEOS[0]), makeTab(VIDEOS[2])];
  let active = tabs[0];

  const strip = h('div', { class: 'strip', role: 'group', 'aria-label': t.tabs });
  const address = h('input', { type: 'text', autocomplete: 'off', spellcheck: 'false', list: 'yd-examples', 'aria-label': t.address, placeholder: t.address });
  const bar = h('form', { class: 'bar', onsubmit: (e: Event) => { e.preventDefault(); navigate(address.value); } },
    address, h('datalist', { id: 'yd-examples' }, EXAMPLES.map((v) => h('option', { value: v }))), h('button', { type: 'submit' }, t.go));
  const page = h('div', { class: 'page', tabindex: 0, 'aria-label': t.address });
  const dialog = h('div', { class: 'dialog', role: 'dialog', 'aria-label': 'Télécharger', hidden: true, onkeydown: (e: KeyboardEvent) => { if (e.key === 'Escape') closeDialog(); } });
  const toasts = h('div', { class: 'toasts' });
  const processes = h('div', { class: 'procs' });
  const content = h('div', { class: 'content', tabindex: 0, 'aria-label': t.hood });
  const panelTabs = h('div', { class: 'panel-tabs', role: 'group', 'aria-label': t.hood },
    (['messages', 'command', 'folder'] as Panel[]).map((p) => h('button', { type: 'button', 'data-panel': p, onclick: () => { panel = p; drawPanel(); } }, t[p])));

  root.append(h('div', { class: 'yd' },
    h('section', { class: 'browser' }, strip, bar, h('div', { class: 'view' }, page, dialog, toasts)),
    h('aside', null, h('h2', null, t.hood), processes, panelTabs, content, h('p', { class: 'invented' }, t.invented)),
  ));

  // ---------------------------------------------------------------- dialog, same structure as the extension
  const title = h('p', { class: 'title' });
  const chip = (f: Format) => h('button', { type: 'button', 'data-format': f, onclick: () => { format = f; drawDialog(); } }, f.toUpperCase());
  const chips = [...VIDEO_FORMATS, ...AUDIO_FORMATS].map(chip);
  const select = h('select', { 'aria-label': 'Qualité', onchange: () => { quality = select.value; } });
  const fill = h('i');
  const statusLine = h('p', { class: 'status', 'aria-live': 'off' });
  const progress = h('div', { class: 'progress', hidden: true }, h('div', { class: 'meter' }, fill), statusLine);
  const reveal = h('button', { type: 'button', onclick: () => { panel = 'folder'; log(true, `{"cmd":"reveal"}`); drawPanel(); announce(t.reveal); } }, 'Ouvrir le dossier');
  const cancelButton = h('button', { type: 'button', onclick: () => cancel(active) }, 'Annuler');
  const go = h('button', { type: 'button', class: 'go', onclick: () => start(active) }, 'Télécharger');
  dialog.append(
    h('header', null, h('h2', null, 'Télécharger'), h('button', { type: 'button', class: 'x', 'aria-label': 'Fermer', onclick: closeDialog }, cross())),
    title,
    h('div', { class: 'group' }, h('span', null, 'Vidéo'), h('div', { class: 'chips', role: 'group', 'aria-label': 'Vidéo' }, chips.slice(0, 3))),
    h('div', { class: 'group' }, h('span', null, 'Audio'), h('div', { class: 'chips', role: 'group', 'aria-label': 'Audio' }, chips.slice(3))),
    h('label', { class: 'group' }, h('span', null, 'Qualité'), select),
    progress,
    h('footer', null, reveal, cancelButton, go));

  function cross() {
    return s('svg', { viewBox: '0 0 16 16', 'aria-hidden': 'true' }, s('path', { d: 'm4 4 8 8m0-8-8 8' }));
  }

  let ready = false;

  function closeDialog() {
    active.open = false;
    drawDialog();
    page.querySelector<HTMLElement>('.dl')?.focus();
  }

  function openDialog() {
    const tab = active;
    const video = tab.video!;
    tab.open = true;
    if (cache.has(video.id)) log(false, `formats ${video.id} (${t.cached})`);
    else if (!tab.loading) {
      tab.loading = 0.7;
      log(true, JSON.stringify({ cmd: 'formats', url: watchUrl(video.id) }));
      tick.wake();
    }
    drawDialog();
  }

  function drawDialog() {
    const tab = active;
    dialog.hidden = !tab.open || !tab.video;
    if (dialog.hidden) return;
    const video = tab.video!;
    const loading = !cache.has(video.id) && !isAudio(format);
    const options = loading ? [{ id: '', label: 'Chargement des qualités…' }] : qualityOptions(format, video.streams, 'Meilleure');
    title.textContent = video.title;
    for (const b of chips) {
      b.setAttribute('aria-pressed', String(b.dataset.format === format));
      b.disabled = tab.busy;
    }
    select.replaceChildren(...options.map((o) => h('option', { value: o.id, selected: o.id === pickQuality(options, quality) }, o.label)));
    select.disabled = loading || tab.busy;
    go.disabled = loading || tab.busy;
    cancelButton.hidden = !tab.busy;
    reveal.hidden = !tab.path;
    drawStatus(tab);
  }

  function drawStatus(tab: Tab) {
    progress.hidden = !tab.status;
    if (!tab.status) return;
    statusLine.textContent = tab.status.text;
    statusLine.className = `status ${tab.status.kind}`;
    fill.style.width = `${tab.status.percent ?? 100}%`;
    fill.classList.toggle('wait', tab.status.percent === null && !tab.status.kind);
  }

  // ---------------------------------------------------------------- jobs
  function log(out: boolean, text: string, kind = '') {
    // Successive progress messages replace each other, to keep the log readable.
    const previous = kind.startsWith('progress') ? messages.find((m) => m.kind === kind) : undefined;
    if (previous) previous.text = text;
    else messages.unshift({ out, text, kind });
    messages.length = Math.min(messages.length, 40);
    if (panel === 'messages') drawPanel();
  }

  function start(tab: Tab) {
    const video = tab.video!;
    const options = qualityOptions(format, video.streams, 'Meilleure');
    quality = pickQuality(options, select.value || quality);
    const audio = isAudio(format);
    const sound = video.seconds * 20_000;
    const best = listQualities(video.streams)[0]?.id;
    const picked = video.streams.find((s) => `${s.height}p${s.fps > 30 ? s.fps : ''}` === (quality === 'best' ? best : quality));
    const parts = audio ? [sound] : [picked!.size, sound];
    const fails = video.flaky && !failed.has(video.id);
    if (fails) failed.add(video.id);
    const total = parts.reduce((a, b) => a + b, 0);
    // Six to fourteen seconds, so that there is time to watch.
    const speed = total / Math.min(14, Math.max(6, total / 20_000_000));
    tab.job = createJob(parts, `${t.downloads}\\${fileName(video.title, video.id, format)}`, speed, !audio && quality !== 'best', fails ? 0.4 : null);
    tab.busy = true;
    tab.path = null;
    tab.status = { text: 'Démarrage…', percent: null, kind: '' };
    command = [...selector(format, quality, video.streams), '--embed-metadata', ...(['wav', 'webm'].includes(format) ? [] : ['--embed-thumbnail']), '--', watchUrl(video.id)].join(' ');
    jobs.push(tab);
    log(true, JSON.stringify({ cmd: 'download', url: watchUrl(video.id), format, quality }));
    drawDialog();
    drawTabs();
    drawPanel();
    // The opening scene must not take the focus: a browser refuses it inside a frame nobody has clicked.
    if (ready) cancelButton.focus();
    tick.wake();
  }

  function receive(tab: Tab, msg: Message) {
    if (msg.type === 'progress') {
      tab.status = { text: progressText(msg), percent: msg.stage === 'download' ? msg.percent : null, kind: '' };
      const short = msg.stage === 'download'
        ? { type: 'progress', stage: msg.stage, part: msg.part, percent: Math.round(msg.percent), speed: Math.round(msg.speed), eta: Math.round(msg.eta) }
        : msg;
      log(false, JSON.stringify(short), `progress-${tab.key}-${msg.stage}-${msg.stage === 'download' ? msg.part : 0}`);
      return;
    }
    end(tab);
    log(false, JSON.stringify(msg), msg.type);
    if (msg.type === 'done') {
      tab.path = msg.path;
      tab.status = { text: `Terminé : ${msg.path}`, percent: 100, kind: 'ok' };
      files.unshift({ name: msg.path.split('\\')[1], size: tab.job!.parts.reduce((a, b) => a + b, 0) });
    } else if (msg.type === 'error') {
      tab.status = { text: msg.message, percent: 100, kind: 'err' };
    } else tab.status = { text: 'Annulé.', percent: 0, kind: 'err' };
    announce(tab.status.text);
    // The page is gone: the background script tells the result with a notification.
    if (tab.closed && msg.type !== 'cancelled') notify(msg.type === 'done' ? 'Téléchargement terminé' : 'Échec du téléchargement', msg.type === 'done' ? msg.path : msg.message);
    drawPanel();
  }

  function end(tab: Tab) {
    tab.busy = false;
    const i = jobs.indexOf(tab);
    if (i >= 0) jobs.splice(i, 1);
  }

  function cancel(tab: Tab) {
    log(true, `{"cmd":"cancel"}`);
    tab.job!.over = true;
    receive(tab, { type: 'cancelled' });
    drawDialog();
    drawTabs();
  }

  function notify(head: string, body: string) {
    const note = h('div', { class: 'toast', role: 'status' }, h('div', null, h('strong', null, head), h('span', null, body)),
      h('button', { type: 'button', class: 'x', 'aria-label': t.dismiss, onclick: () => note.remove() }, cross()));
    toasts.replaceChildren(note);
  }

  let since = 0;
  const tick = loop(root, (seconds) => {
    since += seconds;
    if (since < 0.2) return true;
    const dt = since;
    since = 0;
    let loading = false;
    for (const tab of tabs) {
      if (!tab.loading) continue;
      tab.loading = Math.max(0, tab.loading - dt);
      if (tab.loading) loading = true;
      else {
        const video = tab.video!;
        cache.add(video.id);
        log(false, JSON.stringify({ type: 'formats', id: video.id, duration: video.seconds, video: listQualities(video.streams).map((q) => q.id) }));
        if (tab === active) drawDialog();
      }
    }
    for (const tab of [...jobs]) {
      const msg = step(tab.job!, dt);
      if (!msg) continue;
      receive(tab, msg);
      if (tab === active) {
        if (msg.type === 'progress') drawStatus(tab);
        else drawDialog();
      }
    }
    drawProcesses();
    drawTabs();
    return loading || jobs.length > 0;
  });

  // ---------------------------------------------------------------- browser
  function navigate(value: string) {
    const id = videoIdFromUrl(value.trim());
    const video = VIDEOS.find((v) => v.id === id) ?? null;
    // Leaving a page closes its port, the download goes on in the background.
    if (active.busy) {
      active.closed = true;
      const next = makeTab(video);
      tabs.splice(tabs.indexOf(active), 1, next);
      active = next;
    } else Object.assign(active, makeTab(video), { key: active.key });
    active.error = video || !value.trim() ? '' : t.unknown;
    drawAll();
    if (video) page.querySelector<HTMLElement>('.dl')?.focus();
    else announce(active.error);
  }

  function addTab() {
    if (tabs.length >= 4) return;
    active = makeTab(null);
    tabs.push(active);
    drawAll();
    address.focus();
  }

  function closeTab(tab: Tab) {
    tab.closed = true;
    const i = tabs.indexOf(tab);
    tabs.splice(i, 1);
    if (!tabs.length) tabs.push(makeTab(null));
    if (active === tab) active = tabs[Math.max(0, i - 1)];
    drawAll();
  }

  let drawn = '';
  function drawTabs() {
    const signature = tabs.map((x) => `${x.key}${x.video?.id}${x === active}${x.busy}`).join();
    if (signature === drawn) return;
    drawn = signature;
    strip.replaceChildren(
      ...tabs.map((tab) => h('div', { class: `tab${tab === active ? ' on' : ''}` },
        h('button', { type: 'button', 'aria-pressed': String(tab === active), onclick: () => { active = tab; drawAll(); } },
          tab.busy ? h('i', { class: 'busy', 'aria-hidden': 'true' }) : null, h('span', null, tab.video?.title ?? t.newTab)),
        h('button', { type: 'button', class: 'x', 'aria-label': `${t.close} ${tab.video?.title ?? ''}`.trim(), onclick: () => closeTab(tab) }, cross()))),
      h('button', { type: 'button', class: 'plus', 'aria-label': t.newTab, disabled: tabs.length >= 4, onclick: addTab },
        s('svg', { viewBox: '0 0 16 16', 'aria-hidden': 'true' }, s('path', { d: 'M8 3v10M3 8h10' }))));
  }

  function drawPage() {
    const video = active.video;
    address.value = video ? `lucarne.example/watch?v=${video.id}` : '';
    if (!video) {
      page.replaceChildren(h('div', { class: 'start' },
        h('p', null, active.error || t.empty),
        h('ul', null, EXAMPLES.map((url, i) => h('li', null, h('button', { type: 'button', onclick: () => navigate(url) },
          thumb(VIDEOS[i].scene), h('span', null, h('strong', null, VIDEOS[i].title), h('code', null, url))))))),
      );
      return;
    }
    const others = VIDEOS.filter((v) => v !== video);
    page.replaceChildren(
      h('div', { class: 'player' }, thumb(video.scene), h('span', null, formatEta(video.seconds))),
      h('h1', null, video.title),
      h('div', { class: 'owner' }, emblem(video.channel), h('strong', null, video.channel),
        h('button', { type: 'button', class: 'sub', 'aria-pressed': 'false', onclick: (e: Event) => { const b = e.currentTarget as HTMLElement; b.setAttribute('aria-pressed', String(b.getAttribute('aria-pressed') !== 'true')); } }, t.subscribe),
        h('button', { type: 'button', class: 'dl', 'aria-haspopup': 'dialog', onclick: openDialog },
          s('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true' }, s('path', { d: 'M12 4v11m0 0-4.5-4.5M12 15l4.5-4.5M5 19h14' })), h('span', null, 'Télécharger'))),
      h('ul', { class: 'more' }, others.map((v) => h('li', null, h('button', { type: 'button', onclick: () => navigate(`lucarne.example/watch?v=${v.id}`) },
        thumb(v.scene), h('strong', null, v.title), h('small', null, v.channel))))),
    );
  }

  function drawProcesses() {
    processes.replaceChildren(
      h('p', null, jobs.length ? t.running : t.idle),
      ...jobs.map((tab) => h('div', { class: 'proc' }, h('span', null, tab.video!.title), h('strong', null, tab.status?.percent == null ? '…' : `${tab.status.percent.toFixed(0)} %`))));
  }

  function drawPanel() {
    for (const b of panelTabs.children) b.setAttribute('aria-pressed', String((b as HTMLElement).dataset.panel === panel));
    if (panel === 'messages') {
      content.replaceChildren(messages.length
        ? h('ol', { class: 'wire' }, messages.map((m) => h('li', { class: `${m.out ? 'out' : 'in'} ${m.kind}` }, h('b', null, m.out ? '→' : '←'), h('code', null, m.text))))
        : h('p', null, t.noMessage));
    } else if (panel === 'command') {
      content.replaceChildren(command ? h('code', { class: 'cmd' }, `python -m yt_dlp … ${command}`) : h('p', null, t.noCommand));
    } else {
      content.replaceChildren(files.length
        ? h('ul', { class: 'files' }, files.map((f) => h('li', null, h('span', null, f.name), h('small', null, formatBytes(f.size)))))
        : h('p', null, t.noFile));
    }
  }

  function drawAll() {
    drawn = '';
    drawTabs();
    drawPage();
    drawDialog();
    drawProcesses();
    drawPanel();
  }

  // Opening scene: a file already there, one download running in the second tab, the dialog open on the first.
  files.push({ name: fileName('Atelier de reliure, pas à pas', 'b3Ks0qLm_2v', 'mp3'), size: 11_800_000 });
  cache.add(VIDEOS[2].id);
  active = tabs[1];
  drawDialog();
  format = 'mp3';
  quality = '192';
  start(tabs[1]);
  tabs[1].job!.got = tabs[1].job!.parts[0] * 0.3;
  if (reducedMotion) tabs[1].job!.speed /= 3;
  format = 'mp4';
  quality = 'best';
  active = tabs[0];
  cache.add(VIDEOS[0].id);
  log(true, JSON.stringify({ cmd: 'formats', url: watchUrl(VIDEOS[0].id) }));
  log(false, JSON.stringify({ type: 'formats', id: VIDEOS[0].id, video: listQualities(VIDEOS[0].streams).map((q) => q.id) }));
  tabs[0].open = true;
  drawAll();
  ready = true;
}
