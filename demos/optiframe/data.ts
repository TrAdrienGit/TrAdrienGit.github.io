/** Invented weapons, targets, setups and export entries: none of them comes from the game. */
import type { Build, Enemy, Weapon } from './damage';
import type { Entry } from './sort';

type Named<T> = T & { name: { fr: string; en: string } };

export const WEAPONS: Named<Weapon>[] = [
  { name: { fr: 'Arc de brume', en: 'Mist bow' }, damage: { impact: 30, puncture: 180, slash: 20 }, critChance: 25, critMultiplier: 2, statusChance: 20, statusDuration: 6, fireRate: 1.25, projectiles: 7, magazine: 1, reload: 0.9, exalted: true },
  { name: { fr: 'Carabine Ortie', en: 'Nettle carbine' }, damage: { impact: 8, puncture: 6, slash: 10, magnetic: 12 }, critChance: 23, critMultiplier: 2.1, statusChance: 31, statusDuration: 6, fireRate: 11, projectiles: 1, magazine: 70, reload: 1.7, exalted: false },
  { name: { fr: 'Lance-épines', en: 'Thorn launcher' }, damage: { impact: 2, puncture: 18, slash: 150 }, critChance: 25, critMultiplier: 2.3, statusChance: 39, statusDuration: 6, fireRate: 2.5, projectiles: 1, magazine: 11, reload: 2.3, exalted: false },
];

const quiet = { viral: 0, slash: 0, heat: 1, toxin: 0, electricity: 0, gas: 0, blast: 0 };
export const ENEMIES: Named<Enemy>[] = [
  { name: { fr: 'Démolisseur, niveau 175', en: 'Wrecker, level 175' }, baseLevel: 1, level: 175, armor: 0, otherResistance: 0, vulnerability: { puncture: 50, magnetic: 50 }, head: 3, stacks: { ...quiet, viral: 10 } },
  { name: { fr: 'Coureur, niveau 175', en: 'Runner, level 175' }, baseLevel: 1, level: 175, armor: 0, otherResistance: 0, vulnerability: { viral: -50, gas: 50, blast: 50 }, head: 3, stacks: quiet },
  { name: { fr: 'Rempart blindé, niveau 60', en: 'Armoured bulwark, level 60' }, baseLevel: 1, level: 60, armor: 120, otherResistance: 0, vulnerability: { corrosive: 50 }, head: 2, stacks: { ...quiet, slash: 2 } },
];

const empty: Build = { damage: 0, faction: 0, types: {}, critChance: 0, critMultiplier: 0, flatCritChance: 0, flatCritDamage: 0, statusChance: 0, statusDamage: 0, statusDuration: 0, multishot: 0, fireRate: 0, magazine: 0, reload: 0, headshotBonus: 0, weakPoint: 0 };
export const BUILD_A: Build = { ...empty, damage: 495, faction: 155, types: { magnetic: 255 }, critChance: 200, critMultiplier: 120, multishot: 230, fireRate: -20 };
export const BUILD_B: Build = { ...empty, damage: 495, faction: 155, types: { magnetic: 255 }, critChance: 550, critMultiplier: 120, weakPoint: 350, fireRate: -20 };

export const ENTRIES: Entry[] = [
  { source: 'ExportWeapons', uniqueName: '/Demo/Weapons/MistBow', name: 'Mist Bow', productCategory: 'LongGuns' },
  { source: 'ExportWeapons', uniqueName: '/Demo/Weapons/Gale', name: '<ARCHWING> Gale', productCategory: 'SpaceGuns' },
  { source: 'ExportWeapons', uniqueName: '/Demo/Weapons/Sickle', name: 'Reed Sickle', productCategory: 'Melee' },
  { source: 'ExportWarframes', uniqueName: '/Demo/Suits/Heron', name: 'Heron', productCategory: 'Suits' },
  { source: 'ExportWarframes', uniqueName: '/Demo/Suits/Kestrel', name: '<ARCHWING> Kestrel', productCategory: 'SpaceSuits' },
  { source: 'ExportUpgrades', uniqueName: '/Demo/Mods/LongSight', name: 'Long Sight', type: 'PRIMARY' },
  { source: 'ExportUpgrades', uniqueName: '/Demo/Mods/Ember', name: 'Ember "Ward"', type: 'WARFRAME' },
  { source: 'ExportModSet', uniqueName: '/Demo/Sets/Hunter/HunterSetMod' },
  { source: 'ExportRelicArcane', uniqueName: '/Demo/Relics/Amber', name: 'Amber Relic', relicRewards: true },
  { source: 'ExportRelicArcane', uniqueName: '/Demo/Arcanes/Surge', name: 'Arcane Surge', levelStats: true },
];
