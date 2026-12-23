/** Invented game: names, board states and one composition shaped like compositions.json. */

export interface Unit { name: string; cost: number; traits: string[]; hue: number }
export interface Stage { id: 'early' | 'mid' | 'late'; round: string; level: number; xp: string; gold: number; traits: [string, number, string][]; shop: number[]; board: [number, number, number][]; bench: number[] }

export const UNITS: Unit[] = [
  { name: 'Brisant', cost: 1, traits: ['Rempart', 'Marée'], hue: 196 },
  { name: 'Ocrelune', cost: 1, traits: ['Lame', 'Cendre'], hue: 28 },
  { name: 'Vesta', cost: 2, traits: ['Braise', 'Archer'], hue: 8 },
  { name: 'Mirador', cost: 2, traits: ['Rempart', 'Pierre'], hue: 220 },
  { name: 'Sillage', cost: 3, traits: ['Marée', 'Archer'], hue: 172 },
  { name: 'Quartz', cost: 3, traits: ['Pierre', 'Arcane'], hue: 280 },
  { name: 'Aubier', cost: 4, traits: ['Sylve', 'Rempart'], hue: 108 },
  { name: 'Zénith', cost: 5, traits: ['Arcane', 'Braise'], hue: 46 },
];

export const STAGES: Stage[] = [
  {
    id: 'early', round: '2-1', level: 4, xp: '2/10', gold: 9, shop: [0, 1, 3, 0, 2], bench: [1, 3],
    traits: [['Rempart', 2, '2'], ['Lame', 1, '1/2'], ['Marée', 1, '1/3']],
    board: [[0, 2, 0], [3, 3, 0], [1, 4, 1]],
  },
  {
    id: 'mid', round: '3-5', level: 6, xp: '14/36', gold: 31, shop: [4, 2, 5, 3, 6], bench: [0, 2, 4],
    traits: [['Rempart', 3, '2 › 4'], ['Marée', 2, '2 › 3'], ['Archer', 2, '2'], ['Pierre', 2, '2'], ['Braise', 1, '1/2'], ['Cendre', 1, '1/2']],
    board: [[0, 1, 0], [3, 2, 0], [5, 4, 0], [2, 1, 2], [4, 5, 3], [1, 3, 1]],
  },
  {
    id: 'late', round: '5-2', level: 8, xp: '40/68', gold: 54, shop: [7, 5, 6, 4, 7], bench: [5, 6, 2, 4, 0],
    traits: [['Rempart', 4, '4 › 6'], ['Arcane', 3, '3'], ['Archer', 3, '2 › 4'], ['Marée', 3, '3'], ['Braise', 2, '2'], ['Pierre', 2, '2'], ['Sylve', 1, '1/2'], ['Lame', 1, '1/2'], ['Cendre', 1, '1/2']],
    board: [[0, 0, 0], [6, 2, 0], [3, 3, 0], [6, 4, 0], [5, 1, 2], [2, 4, 3], [4, 6, 3], [7, 3, 3]],
  },
];

export const GUIDES = ['marees-hautes', 'garde-de-pierre', 'archers-de-braise', 'voie-arcane'].map((slug) => `https://guides.example/comps/${slug}`);

export const COMPOSITION = {
  name: 'Marées hautes', difficulty: 'Medium', rank: 'A',
  overall_strategy: 'Tenir avec les remparts jusqu’au niveau 7, puis chercher Sillage.',
  carousel_prioriy: ['lame-longue', 'gilet', 'arc', 'perle'],
  carry_champion: ['Sillage', 'Quartz'],
  early_champion: ['Brisant', 'Mirador', 'Ocrelune'],
  mid_champion: ['Sillage', 'Vesta', 'Quartz'],
  late_champion: ['Aubier', 'Zénith'],
  carry_item_1: ['arc-des-vagues', 'longue-vue'],
  carry_item_2: ['prisme'],
  augment: { tier_1: ['courant1', 'abri1'], tier_2: ['courant2', 'abri2'], tier_3: ['courant3', 'abri3'] },
  full_synergy_list: { rempart: 3, maree: 3, archer: 2, arcane: 2, pierre: 2 },
  formation: ['', '', '', '', '', '', 'sillage', 'quartz', '', '', 'vesta', '', '', '', '', '', '', '', '', '', '', '', 'brisant', 'mirador', 'aubier', 'ocrelune', '', ''],
};
