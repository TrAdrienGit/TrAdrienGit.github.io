import { h } from '../_kit/dom';
import { creatureArt } from './creatures';
import { abilities, inkOn, items, moves, natures, species, STATS, TYPES, type Creature, type Lang, type Type } from './data';
import { evTotal, hiddenPower, displayName, EV_TOTAL_MAX } from './rules';
import type { Text } from './text';
import { icon } from './ui';

export function typeChip(type: Type, lang: Lang) {
  const [en, fr, colour] = TYPES[type];
  return h('span', { class: 'type', style: `background:${colour};color:${inkOn(colour)}` }, lang === 'fr' ? fr : en);
}

const field = (label: string, ...value: (Node | string)[]) => h('div', { class: 'field' }, h('h4', null, label), h('div', null, value));

/** The creature card shared by the PC, the editor and the trade screen. */
export function card(c: Creature | undefined, t: Text, lang: Lang): HTMLElement {
  if (!c) return h('article', { class: 'card empty' }, h('p', null, t.noSelection));
  const s = species.get(c.species)!;
  const nature = natures.get(c.nature)!;
  const item = items.get(c.item);
  const total = evTotal(c.evs);
  return h('article', { class: 'card' },
    h('header', null,
      h('h3', null, displayName(c, lang), c.gender && h('span', { class: c.gender, title: t.genders[c.gender] }, c.gender === 'male' ? ' ♂' : ' ♀')),
      h('span', null, t.level(c.level))),
    h('div', { class: 'view' },
      h('div', { class: 'types' }, s.types.map((type) => typeChip(type, lang))),
      c.shiny && h('span', { class: 'shiny' }, icon('star'), t.shiny),
      h('div', { class: 'model' }, creatureArt(c.species, c.shiny))),
    h('div', { class: 'facts' },
      field(t.item, item ? item[lang] : t.none),
      field(t.nature, nature[lang], nature.up ? h('span', { class: 'mods' }, h('b', { class: 'up' }, `+${t.stats[nature.up]}`), h('b', { class: 'down' }, `−${t.stats[nature.down!]}`)) : ''),
      field(t.ability, abilities.get(c.ability)![lang]),
      h('div', { class: 'field duo' },
        h('div', null, h('h4', null, t.tera), c.teraType ? typeChip(c.teraType, lang) : h('span', null, t.teraNone)),
        h('div', null, h('h4', null, t.hidden), typeChip(hiddenPower(c.ivs), lang)))),
    h('div', { class: 'sets' },
      h('section', { class: 'movelist' }, h('h4', null, t.moves), h('ul', null, c.moves.map((id) => {
        const move = moves.get(id)!;
        return h('li', null,
          h('div', null, h('strong', null, move[lang]), h('small', null, move.power ? `${t.power} ${move.power} · ${t.accuracy} ${move.accuracy} %` : `PP ${move.pp}`)),
          h('div', null, typeChip(move.type, lang), h('span', { class: `cat ${move.category}` }, t.categories[move.category])));
      }))),
      h('table', null,
        h('thead', null, h('tr', null, h('th', null, ''), h('th', { scope: 'col' }, 'IV'), h('th', { scope: 'col' }, 'EV'))),
        h('tbody', null, STATS.map((stat) => h('tr', { class: nature.up === stat ? 'up' : nature.down === stat ? 'down' : '' },
          h('th', { scope: 'row' }, t.stats[stat], nature.up === stat ? ' +' : nature.down === stat ? ' −' : ''),
          h('td', null, String(c.ivs[stat])),
          h('td', { class: 'ev', style: `--share:${Math.min(1, c.evs[stat] / 252)}` }, String(c.evs[stat]))))),
        h('tfoot', null, h('tr', { class: total > EV_TOTAL_MAX ? 'over' : '' }, h('th', { scope: 'row' }, t.totalEv), h('td', { colspan: 2 }, `${total} / ${EV_TOTAL_MAX}`))))));
}
