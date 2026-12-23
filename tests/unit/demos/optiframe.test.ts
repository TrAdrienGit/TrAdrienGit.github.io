import { describe, expect, it } from 'vitest';
import { calculate, pyRound, type Build, type Enemy, type Settings, type Weapon } from '../../../demos/optiframe/damage';
import { cleanName, destination } from '../../../demos/optiframe/sort';

// Reference values printed by the original Python script for the same inputs.
const weapon = (damage: Weapon['damage'], rest: Partial<Weapon>): Weapon => ({
  damage, critChance: 25, critMultiplier: 2, statusChance: 20, statusDuration: 6, fireRate: 1.25, projectiles: 7, magazine: 1, reload: 0.9, exalted: false, ...rest,
});
const bow = weapon({ impact: 33.6, puncture: 192, slash: 14.4 }, { exalted: true });
const rifle = weapon({ impact: 7.1, puncture: 6.2, slash: 9.7, magnetic: 12.7 }, { critChance: 23, critMultiplier: 2.1, statusChance: 31, fireRate: 11.67, projectiles: 1, magazine: 70, reload: 1.7 });

const build = (rest: Partial<Build>): Build => ({
  damage: 0, faction: 0, types: {}, critChance: 0, critMultiplier: 0, flatCritChance: 0, flatCritDamage: 0, statusChance: 0, statusDamage: 0,
  statusDuration: 0, multishot: 0, fireRate: 0, magazine: 0, reload: 0, headshotBonus: 0, weakPoint: 0, ...rest,
});
const acuity = build({ damage: 495, faction: 155, types: { magnetic: 255 }, critChance: 550, critMultiplier: 120, flatCritDamage: 3, fireRate: -20, weakPoint: 350 });
const basic = build({ damage: 495, faction: 155, types: { magnetic: 255 }, critChance: 200, critMultiplier: 120, multishot: 230, fireRate: -20 });

const stacks = { viral: 0, slash: 0, heat: 1, toxin: 0, electricity: 0, gas: 0, blast: 0 };
const runner: Enemy = { baseLevel: 1, level: 175, armor: 0, otherResistance: 0, vulnerability: { viral: -50, gas: 50, blast: 50 }, head: 3, stacks };
const demolisher: Enemy = { baseLevel: 1, level: 175, armor: 0, otherResistance: 0, vulnerability: { puncture: 50, magnetic: 50 }, head: 3, stacks: { ...stacks, viral: 10 } };

const settings = (rest: Partial<Settings> = {}): Settings => ({ strength: 120, headshot: false, buffs: new Set(), crit: 'average', status: 'average', ...rest });
const close = (value: number, expected: number) => expect(value / expected).toBeCloseTo(1, 9);

describe('OptiFrame damage calculation', () => {
  it('gives the figures of the script for its first comparison', () => {
    const r = calculate(bow, acuity, demolisher, settings({ strength: 358, headshot: true, buffs: new Set(['prowl', 'quiver', 'echo']) }));
    close(r.steps[0], 5770.8);
    close(r.hit, 2440439458.0761056);
    close(r.echo, 116220332189.4038);
    close(r.status, 1411968.5436011755);
    close(r.total, 118662183616.0235);
    close(r.dps, 62453780850.53869);
  });

  it.each([
    [rifle, basic, runner, settings(), 160362.6093600756],
    [rifle, basic, runner, settings({ crit: 'lct', status: 'manual' }), 79997.85369481414],
    [weapon({ impact: 1.7, puncture: 15.6, slash: 155.7 }, { critMultiplier: 2.3, statusChance: 39, fireRate: 2.5, projectiles: 1, magazine: 11, reload: 2.3 }), basic, demolisher, settings({ crit: 'hct', status: 'ns' }), 1264228.1636937796],
    [weapon({ impact: 1.7, puncture: 15.6, slash: 155.7 }, { critMultiplier: 2.3, statusChance: 39, fireRate: 2.5, projectiles: 1, magazine: 11, reload: 2.3 }), build({}), runner, settings({ crit: 'nc' }), 462.55148787313425],
  ])('gives the same damage per second as the script (%#)', (w, b, e, s, expected) => {
    close(calculate(w, b, e, s).dps, expected);
  });

  it('counts the damage in sixteenths of the weapon', () => {
    const r = calculate(rifle, basic, runner, settings());
    close(r.scale, 35.7 / 16);
    expect(r.sixteenths.find((t) => t.type === 'magnetic')).toEqual({ type: 'magnetic', base: 6, added: 41 });
  });

  it('keeps the armour step as written: armour raises the damage', () => {
    const armored = { ...runner, armor: 100 };
    expect(calculate(rifle, basic, armored, settings()).hit).toBeGreaterThan(calculate(rifle, basic, runner, settings()).hit);
  });

  it('does not change the build it reads', () => {
    calculate(rifle, basic, runner, settings({ buffs: new Set(['nourish']) }));
    expect(basic.types).toEqual({ magnetic: 255 });
  });

  it('rounds like Python', () => {
    expect([0.5, 1.5, 2.5, 2.6].map(pyRound)).toEqual([0, 2, 2, 3]);
  });

  it('sorts the export entries into files like the C++ program', () => {
    expect(destination({ source: 'ExportWeapons', uniqueName: 'a', name: '<ARC> Bow', productCategory: 'LongGuns' })).toBe('data/json/weapons/LongGuns/ARC Bow.json');
    expect(destination({ source: 'ExportModSet', uniqueName: '/Sets/Hunter/HunterSetMod' })).toBe('data/json/upgrades/modSets/HunterSetMod.json');
    expect(destination({ source: 'ExportRelicArcane', uniqueName: 'a', name: 'Relic', relicRewards: true })).toBeNull();
    expect(cleanName('"x"')).toBe('x');
  });
});
