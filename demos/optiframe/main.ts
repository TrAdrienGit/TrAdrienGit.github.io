import './style.css';
import type { DemoContext } from '../_kit/types';
import { announce, h } from '../_kit/dom';
import { loop } from '../_kit/time';
import { calculate, CRIT_METHODS, STATUS_METHODS, STEPS, type Buff, type Build, type DamageType, type Result, type Settings } from './damage';
import { BUILD_A, BUILD_B, ENEMIES, ENTRIES, WEAPONS } from './data';
import { destination, type Entry } from './sort';

const TEXT = {
  fr: {
    views: 'Vue', compare: 'Comparer deux équipements', filing: 'Tri des données', situation: 'Situation', weapon: 'Arme', target: 'Cible', strength: 'Puissance des pouvoirs (%)',
    headshot: 'Tir à la tête', crit: 'Critiques', status: 'Altérations', buffs: 'Bonus actifs',
    critNames: { average: 'Moyenne', lct: 'Palier bas', hct: 'Palier haut', nc: 'Sans critique' }, statusNames: { average: 'Moyenne', manual: 'Cumuls fixés', ns: 'Aucune' },
    buffNames: { echo: 'Écho (coup en plus)', prowl: 'Affût', quiver: 'Flèche de brume', roar: 'Cri de meute', eclipse: 'Voile', nourish: 'Sève (ajoute du viral)', ambush: 'Embuscade (+150 %)', vigorousSwap: 'Changement d’arme (+165 %)', holsterAmp: 'Arme dégainée (+60 %)' },
    setups: 'Équipements (bonus en %)', stat: 'Statistique', copy: 'Copier A vers B',
    fields: { damage: 'Dégâts', faction: 'Faction', magnetic: 'Magnétique', viral: 'Viral', heat: 'Feu', corrosive: 'Corrosif', slash: 'Tranchant', critChance: 'Chance critique', critMultiplier: 'Dégâts critiques', flatCritChance: 'Critique fixe', multishot: 'Multitir', weakPoint: 'Points faibles', statusChance: 'Chance d’altération', fireRate: 'Cadence', reload: 'Rechargement' },
    dps: 'Dégâts par seconde, rechargement compris', best: (w: string, p: string) => `${w} fait ${p} de plus`, equal: 'Les deux se valent',
    steps: { quantized: 'Base en seizièmes', damage: 'Modifications de dégâts', faction: 'Faction', critical: 'Critique et tête', multishot: 'Multitir', eclipse: 'Voile', armor: 'Armure', viral: 'Cumuls viraux' },
    cascade: 'Le coup, étape par étape (échelle logarithmique)', echo: 'Écho', statusLine: 'Altérations', total: 'Total par tir', noReload: 'Par seconde, sans recharger',
    sixteenths: 'La base découpée en seizièmes', one: (v: string) => `1 seizième = ${v}`, weaponPart: 'arme', modPart: 'ajouté', build: (b: string) => `Équipement ${b}`,
    types: { impact: 'Impact', puncture: 'Perforation', slash: 'Tranchant', cold: 'Froid', heat: 'Feu', toxin: 'Poison', electricity: 'Électricité', viral: 'Viral', corrosive: 'Corrosif', magnetic: 'Magnétique', radiation: 'Radiation', gas: 'Gaz', blast: 'Explosion', void: 'Néant' },
    armorNote: 'Cette cible a une armure : le script ajoute la réduction au lieu de la retirer. La démo garde cette erreur.',
    headNote: 'Hors tête, le script multiplie par la chance critique : sous 100 %, il sous-estime le coup. La démo garde ce calcul.',
    run: 'Ranger', runAgain: 'Ranger à nouveau', step: 'Une entrée', entries: 'Entrées de l’export public (inventées)', files: 'Fichiers écrits par le programme C++', skipped: 'ignorée : relique avec récompenses', pending: 'Aucun fichier pour l’instant.', filed: (n: number) => `${n} fichiers écrits.`,
  },
  en: {
    views: 'View', compare: 'Compare two setups', filing: 'Data filing', situation: 'Situation', weapon: 'Weapon', target: 'Target', strength: 'Ability strength (%)',
    headshot: 'Headshot', crit: 'Critical hits', status: 'Status effects', buffs: 'Active buffs',
    critNames: { average: 'Average', lct: 'Lower tier', hct: 'Upper tier', nc: 'No critical' }, statusNames: { average: 'Average', manual: 'Fixed stacks', ns: 'None' },
    buffNames: { echo: 'Echo (extra hit)', prowl: 'Stalk', quiver: 'Mist arrow', roar: 'Pack cry', eclipse: 'Veil', nourish: 'Sap (adds viral)', ambush: 'Ambush (+150%)', vigorousSwap: 'Weapon swap (+165%)', holsterAmp: 'Freshly drawn (+60%)' },
    setups: 'Setups (bonus in %)', stat: 'Statistic', copy: 'Copy A to B',
    fields: { damage: 'Damage', faction: 'Faction', magnetic: 'Magnetic', viral: 'Viral', heat: 'Heat', corrosive: 'Corrosive', slash: 'Slash', critChance: 'Critical chance', critMultiplier: 'Critical damage', flatCritChance: 'Flat critical', multishot: 'Multishot', weakPoint: 'Weak points', statusChance: 'Status chance', fireRate: 'Fire rate', reload: 'Reload time' },
    dps: 'Damage per second, reload included', best: (w: string, p: string) => `${w} deals ${p} more`, equal: 'Both are even',
    steps: { quantized: 'Base in sixteenths', damage: 'Damage mods', faction: 'Faction', critical: 'Critical and head', multishot: 'Multishot', eclipse: 'Veil', armor: 'Armour', viral: 'Viral stacks' },
    cascade: 'One hit, step by step (logarithmic scale)', echo: 'Echo', statusLine: 'Status effects', total: 'Total per shot', noReload: 'Per second, no reload',
    sixteenths: 'The base cut into sixteenths', one: (v: string) => `1 sixteenth = ${v}`, weaponPart: 'weapon', modPart: 'added', build: (b: string) => `Setup ${b}`,
    types: { impact: 'Impact', puncture: 'Puncture', slash: 'Slash', cold: 'Cold', heat: 'Heat', toxin: 'Toxin', electricity: 'Electricity', viral: 'Viral', corrosive: 'Corrosive', magnetic: 'Magnetic', radiation: 'Radiation', gas: 'Gas', blast: 'Blast', void: 'Void' },
    armorNote: 'This target has armour: the script adds the reduction instead of subtracting it. The demo keeps the mistake.',
    headNote: 'Off the head, the script multiplies by the critical chance: below 100% it underestimates the hit. The demo keeps this.',
    run: 'File them', runAgain: 'File them again', step: 'One entry', entries: 'Entries of the public export (invented)', files: 'Files written by the C++ program', skipped: 'skipped: relic with rewards', pending: 'No file yet.', filed: (n: number) => `${n} files written.`,
  },
};

type Field = keyof typeof TEXT.fr.fields;
const FIELDS = Object.keys(TEXT.fr.fields) as Field[];
const TYPE_FIELDS = ['magnetic', 'viral', 'heat', 'corrosive', 'slash'] as const;
const isType = (f: Field): f is (typeof TYPE_FIELDS)[number] => (TYPE_FIELDS as readonly string[]).includes(f);
const BUFFS = Object.keys(TEXT.fr.buffNames) as (keyof typeof TEXT.fr.buffNames)[];

export default function mount({ root, lang, reducedMotion }: DemoContext) {
  const t = TEXT[lang];
  const locale = lang === 'fr' ? 'fr-FR' : 'en-GB';
  const compact = new Intl.NumberFormat(locale, { notation: 'compact', maximumSignificantDigits: 3 });
  const plain = new Intl.NumberFormat(locale, { maximumFractionDigits: 2 });
  const short = (v: number) => (v < 10000 ? plain.format(Math.round(v * 10) / 10) : compact.format(v));
  const percent = (v: number) => new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: v < 0.1 ? 1 : 0 }).format(v);

  const builds: Build[] = [structuredClone(BUILD_A), structuredClone(BUILD_B)];
  const buffs = new Set<Buff>(['prowl', 'echo']);
  let shown = 1; // setup whose sixteenths are drawn

  /* ---------- Situation ---------- */
  const choice = (label: string, options: [string, string][]) => {
    const select = h('select', { onchange: update }, options.map(([value, text]) => h('option', { value }, text)));
    return { select, element: h('label', null, h('span', null, label), select) };
  };
  const weapon = choice(t.weapon, WEAPONS.map((w, i) => [String(i), w.name[lang]]));
  const enemy = choice(t.target, ENEMIES.map((e, i) => [String(i), e.name[lang]]));
  const crit = choice(t.crit, CRIT_METHODS.map((m) => [m, t.critNames[m]]));
  const status = choice(t.status, STATUS_METHODS.map((m) => [m, t.statusNames[m]]));
  const strength = h('input', { type: 'number', value: 200, min: 0, max: 600, step: 5, oninput: update });
  const headshot = h('input', { type: 'checkbox', checked: true, onchange: update });
  const toggles = BUFFS.map((b) => h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: buffs.has(b), onchange: (e: Event) => { if ((e.target as HTMLInputElement).checked) buffs.add(b); else buffs.delete(b); update(); } }), h('span', null, t.buffNames[b])));

  /* ---------- Setups ---------- */
  const read = (build: Build, field: Field) => (isType(field) ? (build.types[field as DamageType] ?? 0) : build[field]);
  const inputs = builds.map((build, side) => FIELDS.map((field) => h('input', {
    type: 'number', step: 5, value: read(build, field), 'aria-label': `${t.fields[field]}, ${'AB'[side]}`,
    oninput: (e: Event) => {
      const value = (e.target as HTMLInputElement).valueAsNumber;
      // A bonus below -90 % would give a null or negative rate of fire.
      const safe = Number.isFinite(value) ? Math.max(-90, value) : 0;
      if (isType(field)) builds[side].types[field] = safe;
      else builds[side][field] = safe;
      update();
    },
  })));
  const copy = h('button', { type: 'button', onclick: () => {
    builds[1] = structuredClone(builds[0]);
    FIELDS.forEach((f, i) => (inputs[1][i].value = String(read(builds[1], f))));
    update();
  } }, t.copy);

  /* ---------- Results ---------- */
  const scores = [0, 1].map((side) => ({ value: h('strong'), side }));
  const verdict = h('p', { class: 'verdict' });
  const note = h('p', { class: 'note' });
  const rows = [...STEPS, 'echo', 'statusLine', 'total', 'noReload'].map((key) => {
    const bars = [0, 1].map((side) => ({ bar: h('i'), value: h('b'), line: h('span', { class: `line ${'ab'[side]}` }) }));
    for (const [side, b] of bars.entries()) b.line.append(h('em', null, 'AB'[side]), h('span', { class: 'track' }, b.bar), b.value);
    const label = key === 'echo' ? t.echo : key === 'statusLine' || key === 'total' || key === 'noReload' ? t[key] : t.steps[key as (typeof STEPS)[number]];
    const factor = h('small');
    return { key, bars, factor, element: h('li', { class: key === 'total' ? 'sum' : '' }, h('p', null, h('span', null, label), factor), h('div', null, bars.map((b) => b.line))) };
  });
  const tabs = h('div', { class: 'switch', role: 'group', 'aria-label': t.sixteenths }, [0, 1].map((side) => h('button', { type: 'button', onclick: () => { shown = side; update(); } }, t.build('AB'[side]))));
  const unit = h('p', { class: 'unit' });
  const cells = h('ul', { class: 'cells' });

  const compare = h('div', { class: 'compare' },
    h('section', { class: 'situation' }, h('h2', null, t.situation), weapon.element, enemy.element,
      h('label', null, h('span', null, t.strength), strength), crit.element, status.element,
      h('label', { class: 'check' }, headshot, h('span', null, t.headshot)),
      h('fieldset', null, h('legend', null, t.buffs), toggles)),
    h('section', { class: 'setups' }, h('h2', null, t.setups),
      h('table', null,
        h('thead', null, h('tr', null, h('th', null, t.stat), h('th', null, 'A'), h('th', null, 'B'))),
        h('tbody', null, FIELDS.map((f, i) => h('tr', null, h('th', { scope: 'row' }, t.fields[f]), h('td', null, inputs[0][i]), h('td', null, inputs[1][i]))))),
      copy),
    h('section', { class: 'results' },
      h('div', { class: 'scores' }, h('h2', null, t.dps),
        scores.map((s) => h('p', { class: 'ab'[s.side] }, h('em', null, 'AB'[s.side]), s.value)), verdict),
      note,
      h('h2', null, t.cascade),
      h('ol', { class: 'cascade' }, rows.map((r) => r.element)),
      h('div', { class: 'sixteen' }, h('div', { class: 'head' }, h('h2', null, t.sixteenths), tabs), unit, cells)),
  );

  /* ---------- Data filing ---------- */
  let filed = 0;
  let filing = false;
  let clock = 0;
  const entryList = h('ol', { class: 'entries' });
  const tree = h('div', { class: 'tree' });
  const fileRun = h('button', { type: 'button', class: 'go', onclick: () => {
    if (filed >= ENTRIES.length) filed = 0;
    filing = !reducedMotion;
    if (reducedMotion) filed = ENTRIES.length;
    renderFiling();
    animation.wake();
  } });
  const fileStep = h('button', { type: 'button', onclick: () => { filing = false; fileOne(); } }, t.step);
  const sorting = h('div', { class: 'filing', hidden: true },
    h('section', null, h('div', { class: 'controls' }, fileRun, fileStep), h('h2', null, t.entries), entryList),
    h('section', null, h('h2', null, t.files), tree));

  const views = h('div', { class: 'switch views', role: 'group', 'aria-label': t.views }, [t.compare, t.filing].map((label, i) => h('button', { type: 'button', 'aria-pressed': String(i === 0), onclick: () => {
    compare.hidden = i !== 0;
    sorting.hidden = i !== 1;
    [...views.children].forEach((b, j) => b.setAttribute('aria-pressed', String(i === j)));
  } }, label)));

  root.append(h('div', { class: 'of' }, views, compare, sorting));

  const animation = loop(root, (seconds) => {
    if (!filing) return false;
    clock += Math.max(0, seconds);
    if (clock > 0.35) { clock = 0; fileOne(); }
    return filing;
  });

  function fileOne() {
    if (filed < ENTRIES.length) filed++;
    if (filed >= ENTRIES.length) { filing = false; announce(t.filed(ENTRIES.filter(destination).length)); }
    renderFiling();
  }

  const json = (e: Entry) => JSON.stringify(Object.fromEntries(Object.entries(e).filter(([k]) => k !== 'source' && k !== 'uniqueName').map(([k, v]) => [k, k === 'relicRewards' || k === 'levelStats' ? '[…]' : v])));

  function renderFiling() {
    fileRun.textContent = filed >= ENTRIES.length ? t.runAgain : t.run;
    fileStep.disabled = filed >= ENTRIES.length;
    entryList.replaceChildren(...ENTRIES.map((e, i) => h('li', { class: i === filed - 1 ? 'now' : i < filed ? 'done' : '' },
      h('strong', null, e.source), h('code', null, e.name === undefined ? e.uniqueName : json(e)),
      i < filed && !destination(e) && h('em', null, t.skipped))));
    const folders = new Map<string, { file: string; fresh: boolean }[]>();
    ENTRIES.slice(0, filed).forEach((e, i) => {
      const path = destination(e);
      if (!path) return;
      const cut = path.lastIndexOf('/');
      const folder = path.slice(0, cut + 1);
      folders.set(folder, [...(folders.get(folder) ?? []), { file: path.slice(cut + 1), fresh: i === filed - 1 }]);
    });
    tree.replaceChildren(...(folders.size
      ? [...folders].map(([folder, files]) => h('div', null, h('p', null, folder), h('ul', null, files.map((f) => h('li', { class: f.fresh ? 'fresh' : '' }, f.file)))))
      : [h('p', null, t.pending)]));
  }

  /* ---------- Calculation ---------- */
  function update() {
    const arm = WEAPONS[Number(weapon.select.value)];
    const foe = ENEMIES[Number(enemy.select.value)];
    const settings: Settings = { strength: Math.max(0, strength.valueAsNumber || 0), headshot: headshot.checked, buffs, crit: crit.select.value as Settings['crit'], status: status.select.value as Settings['status'] };
    const results = builds.map((build) => calculate(arm, build, foe, settings));
    const [a, b] = results;

    scores.forEach((s) => (s.value.textContent = short(results[s.side].dps)));
    const gain = Math.abs(b.dps - a.dps) / Math.max(1e-9, Math.min(a.dps, b.dps));
    verdict.textContent = gain < 0.001 ? t.equal : t.best(b.dps > a.dps ? 'B' : 'A', gain > 100 ? `× ${short(gain + 1)}` : percent(gain));
    FIELDS.forEach((f, i) => inputs[1][i].classList.toggle('changed', read(builds[0], f) !== read(builds[1], f)));

    const notes = [foe.armor > 0 && t.armorNote, !settings.headshot && (settings.crit === 'average' || settings.crit === 'hct' || settings.crit === 'lct') && t.headNote].filter(Boolean) as string[];
    note.textContent = notes.join(' ');
    note.hidden = !notes.length;

    const value = (r: Result, key: string) => {
      const index = (STEPS as readonly string[]).indexOf(key);
      if (index >= 0) return r.steps[index];
      return key === 'echo' ? r.echo : key === 'statusLine' ? r.status : key === 'total' ? r.total : r.dpsNoReload;
    };
    const top = Math.log10(Math.max(10, ...results.flatMap((r) => [r.total, r.dpsNoReload, ...r.steps])));
    for (const row of rows) {
      const index = (STEPS as readonly string[]).indexOf(row.key);
      // A step that changes nothing for both setups is left out.
      row.element.hidden = (index > 0 && results.every((r) => r.steps[index] === r.steps[index - 1])) || ((row.key === 'echo' || row.key === 'statusLine') && results.every((r) => !value(r, row.key)));
      results.forEach((r, side) => {
        const v = value(r, row.key);
        row.bars[side].bar.style.width = `${Math.max(0, Math.log10(Math.max(1, v)) / top) * 100}%`;
        row.bars[side].value.textContent = short(v);
      });
      const factors = index > 0 ? results.map((r) => plain.format(r.steps[index] / (r.steps[index - 1] || 1))) : [];
      row.factor.textContent = !factors.length ? '' : factors[0] === factors[1] ? `× ${factors[0]}` : `A × ${factors[0]}, B × ${factors[1]}`;
    }

    [...tabs.children].forEach((button, i) => button.setAttribute('aria-pressed', String(i === shown)));
    const r = results[shown];
    unit.textContent = `${t.one(plain.format(r.scale))}. ${lang === 'fr' ? 'Plein' : 'Solid'} : ${t.weaponPart}, ${lang === 'fr' ? 'contour' : 'outline'} : ${t.modPart}.`;
    if (lang === 'en') unit.textContent = unit.textContent!.replace(' :', ':').replace(' :', ':');
    cells.replaceChildren(...r.sixteenths.map((s) => h('li', null,
      h('span', null, t.types[s.type]),
      h('span', { class: 'row', 'aria-hidden': 'true' }, Array.from({ length: Math.min(64, Math.max(0, s.base)) }, () => h('i')), Array.from({ length: Math.min(64, Math.max(0, s.added)) }, () => h('i', { class: 'mod' }))),
      h('b', null, `${s.base} + ${s.added}`))));
  }

  update();
  renderFiling();
}
