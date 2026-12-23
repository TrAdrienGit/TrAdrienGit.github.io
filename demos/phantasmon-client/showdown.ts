import { ABILITIES, ITEMS, MOVES, NATURES, species, SPECIES, spread, STATS, TYPES, type Creature, type Named, type Stat, type Type } from './data';
import { legality, type Refusal } from './rules';

/** Showdown text format, in both directions. */

const LABELS: Record<Stat, string> = { hp: 'HP', atk: 'Atk', def: 'Def', spa: 'SpA', spd: 'SpD', spe: 'Spe' };
const find = <T extends Named>(list: T[], text: string) => list.find((e) => [e.en, e.fr, e.id].some((n) => n.toLowerCase() === text.trim().toLowerCase()));

export type Draft = Omit<Creature, 'uuid' | 'place'>;
export type ParseError = { block: number; reason: 'species' | 'ability' | 'move' | 'item' | 'line'; value: string } | { block: number; reason: 'legality'; refusal: Refusal };

export function parseTeam(text: string): { drafts: Draft[]; errors: ParseError[] } {
  const drafts: Draft[] = [];
  const errors: ParseError[] = [];
  text.split(/\n\s*\n/).map((b) => b.trim()).filter(Boolean).forEach((block, index) => {
    const n = index + 1;
    const [head, ...lines] = block.split('\n').map((l) => l.trim());
    const [left, itemName] = head.split(' @ ');
    let name = left.trim();
    let gender: Draft['gender'] = '';
    const g = /\s\((M|F)\)$/.exec(name);
    if (g) { gender = g[1] === 'M' ? 'male' : 'female'; name = name.slice(0, g.index); }
    const nick = /^(.+) \((.+)\)$/.exec(name);
    const s = find(SPECIES, nick ? nick[2] : name);
    if (!s) return void errors.push({ block: n, reason: 'species', value: nick ? nick[2] : name });
    const draft: Draft = {
      species: s.id, nickname: nick ? nick[1] : '', level: 100, shiny: false, gender, nature: 'serious', ability: s.abilities[0],
      item: '', teraType: '', preTera: false, ivs: spread(31), evs: spread(0), moves: [],
    };
    const fail = (reason: 'species' | 'ability' | 'move' | 'item' | 'line', value: string) => errors.push({ block: n, reason, value });
    if (itemName) {
      const item = find(ITEMS, itemName);
      if (item) draft.item = item.id;
      else fail('item', itemName);
    }
    for (const line of lines) {
      const [key, value = ''] = line.split(/:\s*/);
      const nature = /^(\w+) Nature$/.exec(line);
      if (line.startsWith('-')) {
        const found = find(MOVES, line.slice(1));
        if (found && s.moves.includes(found.id) && !draft.moves.includes(found.id) && draft.moves.length < 4) draft.moves.push(found.id);
        else fail('move', line.slice(1).trim());
      } else if (nature) {
        draft.nature = find(NATURES, nature[1])?.id ?? draft.nature;
      } else if (key === 'Ability') {
        const ability = find(ABILITIES, value);
        if (ability && s.abilities.includes(ability.id)) draft.ability = ability.id;
        else fail('ability', value);
      } else if (key === 'Level') draft.level = Math.min(100, Math.max(1, Number(value) || 100));
      else if (key === 'Shiny') draft.shiny = value === 'Yes';
      else if (key === 'Tera Type') draft.teraType = (Object.keys(TYPES) as Type[]).find((t) => TYPES[t][0].toLowerCase() === value.toLowerCase()) ?? '';
      else if (key === 'EVs' || key === 'IVs') {
        for (const part of value.split('/')) {
          const [amount, label] = part.trim().split(' ');
          const stat = STATS.find((x) => LABELS[x] === label);
          if (stat && Number.isInteger(Number(amount))) draft[key === 'EVs' ? 'evs' : 'ivs'][stat] = Number(amount);
          else fail('line', part.trim());
        }
      } else fail('line', line);
    }
    const refusal = legality(draft);
    if (refusal) errors.push({ block: n, reason: 'legality', refusal });
    drafts.push(draft);
  });
  return { drafts, errors };
}

export function exportTeam(list: readonly Draft[]): string {
  return list.map((c) => {
    const s = species.get(c.species)!;
    const stats = (values: Draft['ivs'], skip: number) => STATS.filter((x) => values[x] !== skip).map((x) => `${values[x]} ${LABELS[x]}`).join(' / ');
    const en = <T extends Named>(all: T[], id: string) => all.find((e) => e.id === id)?.en;
    return [
      `${c.nickname ? `${c.nickname} (${s.en})` : s.en}${c.gender ? ` (${c.gender === 'male' ? 'M' : 'F'})` : ''}${c.item ? ` @ ${en(ITEMS, c.item)}` : ''}`,
      `Ability: ${en(ABILITIES, c.ability)}`,
      `Level: ${c.level}`,
      c.shiny && 'Shiny: Yes',
      c.teraType && `Tera Type: ${TYPES[c.teraType][0]}`,
      stats(c.evs, 0) && `EVs: ${stats(c.evs, 0)}`,
      `${en(NATURES, c.nature)} Nature`,
      stats(c.ivs, 31) && `IVs: ${stats(c.ivs, 31)}`,
      ...c.moves.map((m) => `- ${en(MOVES, m)}`),
    ].filter(Boolean).join('\n');
  }).join('\n\n');
}
