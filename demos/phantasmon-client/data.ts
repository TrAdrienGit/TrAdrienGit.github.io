import { random } from '../_kit/random';

/** Invented content: species, moves, abilities and items. The shapes and the rules follow the mod. */
export type Lang = 'fr' | 'en';
export type Named = { id: string; en: string; fr: string };

export const STATS = ['hp', 'atk', 'def', 'spa', 'spd', 'spe'] as const;
export type Stat = (typeof STATS)[number];
export type Spread = Record<Stat, number>;

/** Official type colours, as in the mod. */
export const TYPES = {
  normal: ['Normal', 'Normal', '#9fa19f'], fire: ['Fire', 'Feu', '#e62829'], water: ['Water', 'Eau', '#2980ef'],
  electric: ['Electric', 'Électrik', '#fac000'], grass: ['Grass', 'Plante', '#3fa129'], ice: ['Ice', 'Glace', '#3dcef3'],
  fighting: ['Fighting', 'Combat', '#ff8000'], poison: ['Poison', 'Poison', '#9141cb'], ground: ['Ground', 'Sol', '#915121'],
  flying: ['Flying', 'Vol', '#81b9ef'], psychic: ['Psychic', 'Psy', '#ef4179'], bug: ['Bug', 'Insecte', '#91a119'],
  rock: ['Rock', 'Roche', '#afa981'], ghost: ['Ghost', 'Spectre', '#704170'], dragon: ['Dragon', 'Dragon', '#5060e1'],
  dark: ['Dark', 'Ténèbres', '#624d4e'], steel: ['Steel', 'Acier', '#60a1b8'], fairy: ['Fairy', 'Fée', '#ef70ef'],
} as const;
export type Type = keyof typeof TYPES;

const luminance = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
/** Black or white, whichever reads better on a flat colour. */
export const inkOn = (hex: string) => (luminance(hex) + 0.05) / 0.05 >= 1.05 / (luminance(hex) + 0.05) ? '#000000' : '#ffffff';

/** Natures: the stat raised and the stat lowered; neutral ones have neither. */
export const NATURES: { id: string; en: string; fr: string; up?: Stat; down?: Stat }[] = (
  [
    ['hardy', 'Hardy', 'Hardi'], ['lonely', 'Lonely', 'Solo', 'atk', 'def'], ['adamant', 'Adamant', 'Rigide', 'atk', 'spa'],
    ['naughty', 'Naughty', 'Mauvais', 'atk', 'spd'], ['brave', 'Brave', 'Brave', 'atk', 'spe'], ['bold', 'Bold', 'Assuré', 'def', 'atk'],
    ['docile', 'Docile', 'Docile'], ['impish', 'Impish', 'Malin', 'def', 'spa'], ['lax', 'Lax', 'Lâche', 'def', 'spd'],
    ['relaxed', 'Relaxed', 'Relax', 'def', 'spe'], ['modest', 'Modest', 'Modeste', 'spa', 'atk'], ['mild', 'Mild', 'Doux', 'spa', 'def'],
    ['serious', 'Serious', 'Sérieux'], ['rash', 'Rash', 'Foufou', 'spa', 'spd'], ['quiet', 'Quiet', 'Discret', 'spa', 'spe'],
    ['calm', 'Calm', 'Calme', 'spd', 'atk'], ['gentle', 'Gentle', 'Gentil', 'spd', 'def'], ['careful', 'Careful', 'Prudent', 'spd', 'spa'],
    ['bashful', 'Bashful', 'Pudique'], ['sassy', 'Sassy', 'Malpoli', 'spd', 'spe'], ['timid', 'Timid', 'Timide', 'spe', 'atk'],
    ['hasty', 'Hasty', 'Pressé', 'spe', 'def'], ['jolly', 'Jolly', 'Jovial', 'spe', 'spa'], ['naive', 'Naive', 'Naïf', 'spe', 'spd'],
    ['quirky', 'Quirky', 'Bizarre'],
  ] as [string, string, string, Stat?, Stat?][]
).map(([id, en, fr, up, down]) => ({ id, en, fr, up, down }));

export type Category = 'physical' | 'special' | 'status';
export type Move = Named & { type: Type; category: Category; power: number; accuracy: number; pp: number };

export const MOVES: Move[] = (
  [
    ['ember-fang', 'Ember Fang', 'Croc Braise', 'fire', 'physical', 75, 95, 16], ['flare-wheel', 'Flare Wheel', 'Roue Ardente', 'fire', 'special', 95, 85, 16],
    ['tide-lash', 'Tide Lash', 'Fouet Marin', 'water', 'special', 85, 100, 24], ['shell-ram', 'Shell Ram', 'Charge Carapace', 'water', 'physical', 80, 95, 16],
    ['vine-snare', 'Vine Snare', 'Liane Piège', 'grass', 'physical', 70, 100, 24], ['sun-bloom', 'Sun Bloom', 'Éclosion', 'grass', 'special', 110, 90, 8],
    ['arc-jolt', 'Arc Jolt', 'Arc Voltaïque', 'electric', 'special', 90, 100, 24], ['static-veil', 'Static Veil', 'Voile Statique', 'electric', 'status', 0, 90, 32],
    ['rime-shard', 'Rime Shard', 'Éclat de Givre', 'ice', 'physical', 65, 100, 32], ['white-gale', 'White Gale', 'Bise Blanche', 'ice', 'special', 100, 80, 8],
    ['stone-drop', 'Stone Drop', 'Chute de Pierre', 'rock', 'physical', 85, 90, 16], ['quake-step', 'Quake Step', 'Pas Sismique', 'ground', 'physical', 100, 100, 16],
    ['night-rake', 'Night Rake', 'Griffe Nocturne', 'dark', 'physical', 70, 100, 24], ['taunting-grin', 'Taunting Grin', 'Sourire Narquois', 'dark', 'status', 0, 100, 32],
    ['gust-dive', 'Gust Dive', 'Piqué Rafale', 'flying', 'physical', 90, 95, 16], ['roost-calm', 'Roost Calm', 'Repos Perché', 'flying', 'status', 0, 100, 8],
    ['rivet-shot', 'Rivet Shot', 'Tir Rivet', 'steel', 'physical', 80, 100, 24], ['plate-up', 'Plate Up', 'Blindage', 'steel', 'status', 0, 100, 16],
    ['wisp-burst', 'Wisp Burst', 'Feu Errant', 'ghost', 'special', 80, 100, 24], ['hollow-touch', 'Hollow Touch', 'Main Creuse', 'ghost', 'physical', 90, 90, 16],
    ['wyrm-crash', 'Wyrm Crash', 'Fracas Draconique', 'dragon', 'physical', 120, 85, 8], ['old-pulse', 'Old Pulse', 'Souffle Ancien', 'dragon', 'special', 85, 100, 16],
    ['mind-ring', 'Mind Ring', 'Anneau Mental', 'psychic', 'special', 90, 100, 16], ['still-thought', 'Still Thought', 'Pensée Calme', 'psychic', 'status', 0, 100, 32],
    ['spore-cloud', 'Spore Cloud', 'Nuage de Spores', 'poison', 'status', 0, 75, 24], ['acid-drip', 'Acid Drip', 'Goutte Acide', 'poison', 'special', 75, 100, 24],
    ['charm-light', 'Charm Light', 'Lueur Charme', 'fairy', 'special', 80, 100, 24], ['quick-tap', 'Quick Tap', 'Tape Éclair', 'normal', 'physical', 40, 100, 48],
    ['guard-up', 'Guard Up', 'Garde Haute', 'normal', 'status', 0, 100, 16], ['swing-back', 'Swing Back', 'Contre-Pas', 'bug', 'physical', 70, 100, 32],
  ] as [string, string, string, Type, Category, number, number, number][]
).map(([id, en, fr, type, category, power, accuracy, pp]) => ({ id, en, fr, type, category, power, accuracy, pp }));

export const ABILITIES: Named[] = [
  ['kindle', 'Kindle', 'Attisement'], ['cloak', 'Heat Cloak', 'Cape Chaude'], ['undertow', 'Undertow', 'Ressac'], ['slick', 'Slick Skin', 'Peau Lisse'],
  ['mulch', 'Mulch', 'Paillis'], ['bulwark', 'Bulwark', 'Rempart'], ['surge', 'Surge', 'Surtension'], ['jitter', 'Jitter', 'Fébrilité'],
  ['frostcoat', 'Frost Coat', 'Manteau Givré'], ['poise', 'Poise', 'Maintien'], ['gravel', 'Gravel Hide', 'Cuir Gravier'], ['stubborn', 'Stubborn', 'Tête Dure'],
  ['echo', 'Echo Sense', 'Écho'], ['ambush', 'Ambush', 'Embuscade'], ['radiance', 'Radiance', 'Rayonnement'], ['sweetscent', 'Sweet Scent', 'Doux Parfum'],
  ['clockwork', 'Clockwork', 'Rouages'], ['magnet', 'Magnet Grip', 'Pince Aimant'], ['drift', 'Drift', 'Dérive'], ['chill', 'Cold Spot', 'Point Froid'],
  ['hoard', 'Hoard', 'Trésor'], ['scales', 'Hard Scales', 'Écailles'], ['insight', 'Insight', 'Clairvoyance'], ['levity', 'Levity', 'Légèreté'],
  ['spores', 'Spore Coat', 'Sporulation'], ['dampcap', 'Damp Cap', 'Chapeau Humide'], ['keeneye', 'Far Sight', 'Longue Vue'], ['updraft', 'Updraft', 'Courant Chaud'],
].map(([id, en, fr]) => ({ id, en, fr }));

export const ITEMS: Named[] = [
  ['ration', 'Ration Tin', 'Gamelle'], ['boots', 'Heavy Boots', 'Grosses Bottes'], ['lens', 'Keen Lens', 'Loupe Fine'], ['band', 'Iron Band', 'Bandeau Fer'],
  ['scarf', 'Swift Scarf', 'Écharpe Vive'], ['vest', 'Ward Vest', 'Veste Garde'], ['berry', 'Tart Berry', 'Baie Acidulée'], ['charm', 'River Charm', 'Galet Porte-bonheur'],
].map(([id, en, fr]) => ({ id, en, fr }));

export type Species = Named & { types: Type[]; abilities: string[]; moves: string[]; genderless?: boolean };

export const SPECIES: Species[] = (
  [
    ['cindlet', 'Cindlet', 'Braisillon', ['fire'], ['kindle', 'cloak'], ['ember-fang', 'flare-wheel', 'quick-tap', 'night-rake', 'guard-up', 'taunting-grin']],
    ['rippin', 'Rippin', 'Ondule', ['water'], ['undertow', 'slick'], ['tide-lash', 'shell-ram', 'rime-shard', 'quick-tap', 'guard-up', 'still-thought']],
    ['mossback', 'Mossback', 'Moussard', ['grass', 'ground'], ['mulch', 'bulwark'], ['vine-snare', 'quake-step', 'sun-bloom', 'stone-drop', 'guard-up', 'spore-cloud']],
    ['zappet', 'Zappet', 'Voltiflet', ['electric'], ['surge', 'jitter'], ['arc-jolt', 'static-veil', 'quick-tap', 'swing-back', 'gust-dive', 'guard-up']],
    ['frostelle', 'Frostelle', 'Givrelle', ['ice', 'fairy'], ['frostcoat', 'poise'], ['rime-shard', 'white-gale', 'charm-light', 'roost-calm', 'gust-dive', 'still-thought']],
    ['cragmite', 'Cragmite', 'Rocaboule', ['rock'], ['gravel', 'stubborn'], ['stone-drop', 'quake-step', 'rivet-shot', 'guard-up', 'plate-up', 'quick-tap'], true],
    ['duskwing', 'Duskwing', 'Noctule', ['dark', 'flying'], ['echo', 'ambush'], ['night-rake', 'gust-dive', 'taunting-grin', 'roost-calm', 'hollow-touch', 'quick-tap']],
    ['glowbloom', 'Glowbloom', 'Lumiflore', ['grass', 'fairy'], ['radiance', 'sweetscent'], ['sun-bloom', 'charm-light', 'vine-snare', 'spore-cloud', 'still-thought', 'guard-up']],
    ['cogmaw', 'Cogmaw', 'Pincerouage', ['steel'], ['clockwork', 'magnet'], ['rivet-shot', 'plate-up', 'shell-ram', 'stone-drop', 'guard-up', 'swing-back'], true],
    ['wispet', 'Wispet', 'Spectrin', ['ghost'], ['drift', 'chill'], ['wisp-burst', 'hollow-touch', 'white-gale', 'taunting-grin', 'still-thought', 'night-rake'], true],
    ['drakorn', 'Drakorn', 'Dracornu', ['dragon'], ['hoard', 'scales'], ['wyrm-crash', 'old-pulse', 'ember-fang', 'quake-step', 'gust-dive', 'guard-up']],
    ['mindorb', 'Mindorb', 'Orbusette', ['psychic'], ['insight', 'levity'], ['mind-ring', 'still-thought', 'charm-light', 'wisp-burst', 'static-veil', 'guard-up'], true],
    ['sporling', 'Sporling', 'Champignou', ['poison', 'grass'], ['spores', 'dampcap'], ['acid-drip', 'spore-cloud', 'vine-snare', 'sun-bloom', 'guard-up', 'quick-tap']],
    ['gustail', 'Gustail', 'Alizéon', ['flying'], ['keeneye', 'updraft'], ['gust-dive', 'roost-calm', 'quick-tap', 'swing-back', 'night-rake', 'guard-up']],
  ] as [string, string, string, Type[], string[], string[], boolean?][]
).map(([id, en, fr, types, abilities, moves, genderless]) => ({ id, en, fr, types, abilities, moves, genderless }));

const byId = <T extends { id: string }>(list: T[]) => new Map(list.map((e) => [e.id, e]));
export const species = byId(SPECIES);
export const moves = byId(MOVES);
export const abilities = byId(ABILITIES);
export const items = byId(ITEMS);
export const natures = byId(NATURES);

export type Place = { team: number } | { box: number; slot: number };
export type Creature = {
  uuid: string;
  species: string;
  nickname: string;
  level: number;
  shiny: boolean;
  gender: '' | 'male' | 'female';
  nature: string;
  ability: string;
  item: string;
  teraType: Type | '';
  preTera: boolean;
  ivs: Spread;
  evs: Spread;
  moves: string[];
  place: Place;
};

export const BOXES = 16;
export const BOX_SIZE = 30;
export const BOX_COLUMNS = 6;
export const TEAM_SIZE = 6;
/** Boxes shown as team boxes (one team per row) when the demo opens. */
export const TEAM_BOXES = [1];

export const spread = (value: number): Spread => ({ hp: value, atk: value, def: value, spa: value, spd: value, spe: value });

/** One creature with a plausible competitive set, drawn from the given generator. */
export function creature(r: ReturnType<typeof random>, uuid: string, speciesId: string, place: Place, level = 100): Creature {
  const s = species.get(speciesId)!;
  const [first, second] = r.shuffle(STATS.filter((x) => x !== 'hp'));
  const evs = { ...spread(0), hp: 4, [first]: 252, [second]: 252 };
  const ivs = spread(31);
  if (r.next() < 0.25) ivs.atk = 0;
  return {
    uuid, species: speciesId, nickname: '', level, place,
    shiny: r.next() < 0.1,
    gender: s.genderless ? '' : r.pick(['male', 'female'] as const),
    nature: r.pick(NATURES.filter((n) => n.up)).id,
    ability: r.pick(s.abilities),
    item: r.next() < 0.85 ? r.pick(ITEMS).id : '',
    teraType: r.next() < 0.7 ? r.pick(Object.keys(TYPES) as Type[]) : '',
    preTera: false,
    ivs, evs,
    moves: r.shuffle(s.moves).slice(0, 4),
  };
}

/** The player's storage when the demo opens: a team, a loose box, a team box and a few strays. */
export function storage(seed = 7): Creature[] {
  const r = random(seed);
  const ids = SPECIES.map((s) => s.id);
  let count = 0;
  const make = (speciesId: string, place: Place, level = 100) => creature(r, `c${++count}`, speciesId, place, level);
  const list: Creature[] = ['drakorn', 'frostelle', 'cogmaw', 'cindlet', 'duskwing', 'mossback'].map((id, i) => make(id, { team: i + 1 }, 50));
  const loose = [...r.shuffle(ids), ...r.shuffle(ids)];
  [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 17, 18, 20, 21, 24].forEach((slot, i) => list.push(make(loose[i], { box: 0, slot })));
  for (let row = 0; row < 4; row++) r.shuffle(ids).slice(0, 6).forEach((id, column) => list.push(make(id, { box: 1, slot: row * BOX_COLUMNS + column })));
  r.shuffle(ids).slice(0, 8).forEach((id, slot) => list.push(make(id, { box: 2, slot })));
  list[0].shiny = true;
  list[0].item = 'band';
  return list;
}

/** The other player of the live trade, with an active team of their own. */
export function partnerTeam(seed = 31): Creature[] {
  const r = random(seed);
  return ['glowbloom', 'wispet', 'zappet', 'cragmite', 'mindorb', 'gustail'].map((id, i) => creature(r, `p${i + 1}`, id, { team: i + 1 }, 50));
}
