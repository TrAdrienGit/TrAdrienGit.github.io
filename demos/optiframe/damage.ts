/** Port of warframe_damage_calculation.py (OptiFrame), without its printing and without changing its inputs. */

export const TYPES = ['impact', 'puncture', 'slash', 'cold', 'heat', 'toxin', 'electricity', 'viral', 'corrosive', 'magnetic', 'radiation', 'gas', 'blast', 'void'] as const;
export type DamageType = (typeof TYPES)[number];
const PHYSICAL: readonly DamageType[] = ['impact', 'puncture', 'slash'];
type PerType = Partial<Record<DamageType, number>>;

export interface Weapon {
  damage: PerType;
  critChance: number;
  critMultiplier: number;
  statusChance: number;
  statusDuration: number;
  fireRate: number;
  projectiles: number;
  magazine: number;
  reload: number;
  /** Summoned weapon: its physical damage follows the ability strength. */
  exalted: boolean;
}

/** Percentages added by the mods, already summed stat by stat, as in modding_data.py. */
export interface Build {
  damage: number; faction: number; types: PerType;
  critChance: number; critMultiplier: number; flatCritChance: number; flatCritDamage: number;
  statusChance: number; statusDamage: number; statusDuration: number;
  multishot: number; fireRate: number; magazine: number; reload: number;
  headshotBonus: number; weakPoint: number;
}

export interface Enemy {
  baseLevel: number; level: number; armor: number; otherResistance: number;
  vulnerability: PerType;
  head: number;
  stacks: { viral: number; slash: number; heat: number; toxin: number; electricity: number; gas: number; blast: number };
}

export const BUFFS = ['roar', 'roarSubsumed', 'eclipse', 'eclipseSubsumed', 'nourish', 'nourishSubsumed', 'prowl', 'quiver', 'echo', 'ambush', 'vigorousSwap', 'holsterAmp'] as const;
export type Buff = (typeof BUFFS)[number];

export const CRIT_METHODS = ['average', 'lct', 'hct', 'nc'] as const;
export const STATUS_METHODS = ['average', 'manual', 'ns'] as const;

export interface Settings {
  strength: number;
  headshot: boolean;
  buffs: ReadonlySet<Buff>;
  crit: (typeof CRIT_METHODS)[number];
  status: (typeof STATUS_METHODS)[number];
}

export const STEPS = ['quantized', 'damage', 'faction', 'critical', 'multishot', 'eclipse', 'armor', 'viral'] as const;

export interface Result {
  scale: number;
  /** Damage of each type in sixteenths of the unmodded total: from the weapon, then added by the mods. */
  sixteenths: { type: DamageType; base: number; added: number }[];
  armor: number;
  reduction: number;
  /** Running value after each step, in the order of STEPS. */
  steps: number[];
  hit: number;
  echo: number;
  status: number;
  total: number;
  dpsNoReload: number;
  dps: number;
}

export const applyMod = (base: number, percent: number) => base * (1 + percent / 100);

/** Python's round(): ties go to the even number. */
export function pyRound(value: number): number {
  const low = Math.floor(value);
  const rest = value - low;
  if (rest !== 0.5) return rest > 0.5 ? low + 1 : low;
  return low % 2 === 0 ? low : low + 1;
}

export function armorOf(enemy: Enemy): number {
  const gap = enemy.level - enemy.baseLevel;
  const t = (gap - 70) / 10;
  const s = gap < 70 ? 0 : gap > 80 ? 1 : 3 * t ** 2 - 2 * t ** 3;
  const low = 1 + 0.005 * Math.pow(gap, 1.75);
  const high = 1 + 0.4 * Math.pow(gap, 0.75);
  return Math.min(2700, enemy.armor * (low * (1 - s) + high * s));
}

export function calculate(weapon: Weapon, build: Build, enemy: Enemy, settings: Settings): Result {
  const { buffs, strength } = settings;
  const has = (b: Buff) => buffs.has(b);
  const base = (type: DamageType) => {
    const value = weapon.damage[type] ?? 0;
    return weapon.exalted && PHYSICAL.includes(type) ? applyMod(value, strength) : value;
  };
  const added: PerType = { ...build.types };

  let damageMod = build.damage;
  if (has('ambush')) damageMod += 150;
  if (has('vigorousSwap')) damageMod += 165;
  if (has('holsterAmp')) damageMod += 60;
  const headshotBonus = build.headshotBonus + (has('prowl') ? (40 * strength) / 100 : 0);
  let faction = applyMod(1, build.faction);
  if (has('roar')) faction += ((50 / 100) * strength) / 100;
  else if (has('roarSubsumed')) faction += ((30 / 100) * strength) / 100;
  if (has('nourish')) added.viral = (added.viral ?? 0) + (75 * strength) / 100;
  else if (has('nourishSubsumed')) added.viral = (added.viral ?? 0) + (45 * strength) / 100;

  const critChance = applyMod(weapon.critChance, build.critChance) + build.flatCritChance;
  const critMultiplier = applyMod(weapon.critMultiplier, build.critMultiplier + (has('quiver') ? strength : 0)) + build.flatCritDamage;
  const headMultiplier = enemy.head + (build.weakPoint / 100) * 1.5;

  const armor = armorOf(enemy);
  const reduction = 90 * Math.sqrt(armor / 2700);

  const total = TYPES.reduce((sum, type) => sum + base(type), 0);
  const scale = total / 16;
  const sixteenths = TYPES.map((type) => ({
    type,
    base: pyRound(base(type) / scale),
    // Physical mods apply to their own damage type, elemental mods to the whole weapon.
    added: pyRound(((PHYSICAL.includes(type) ? base(type) : total) * (added[type] ?? 0)) / 100 / scale),
  })).filter((t) => t.base || t.added);

  const vulnerable = (type: DamageType) => 1 + (enemy.vulnerability[type] ?? 0) / 100;
  const quantized = sixteenths.reduce((sum, t) => sum + (t.base * scale + t.added * scale) * vulnerable(t.type), 0);
  const unmodded = sixteenths.reduce((sum, t) => sum + t.base * scale * vulnerable(t.type), 0);

  const critical = (value: number) => {
    const head = value * headMultiplier;
    const bonus = 1 + headshotBonus / 100;
    if (settings.crit === 'nc') return settings.headshot ? head * bonus : value;
    const tier = settings.crit === 'lct' ? Math.floor(critChance / 100) : settings.crit === 'hct' ? Math.ceil(critChance / 100) : critChance / 100;
    if (settings.crit !== 'average' && tier <= 0) return settings.headshot ? head * bonus : value;
    // Kept as written: off the head, the script multiplies by the multiplier and the crit tier.
    return settings.headshot ? head * (1 + tier * (2 * critMultiplier - 1)) * bonus : value * critMultiplier * tier;
  };
  const multishot = applyMod(weapon.projectiles, build.multishot);
  const eclipse = has('eclipse') ? 1 + (200 / 100) * (strength / 100) : has('eclipseSubsumed') ? 1 + (30 / 100) * (strength / 100) : 1;
  const viral = enemy.stacks.viral ? 2 + 0.25 * (enemy.stacks.viral - 1) : 1;

  const s1 = quantized * (1 + damageMod / 100);
  const s2 = s1 * faction;
  const s3 = critical(s2);
  const s4 = s3 * multishot;
  const s5 = s4 * eclipse;
  // Kept as written: the armour reduction is added instead of subtracted.
  const s6 = s5 * (1 + reduction / 100) * (1 + enemy.otherResistance / 100);
  const hit = s6 * viral;

  let status = 0;
  if (settings.status !== 'ns') {
    const dot = critical(unmodded * (1 + damageMod / 100) * faction);
    const after = faction * (1 + build.statusDamage / 100);
    const duration = applyMod(weapon.statusDuration, build.statusDuration);
    const elemental = (type: DamageType) => 1 + (build.types[type] ?? 0) / 100;
    const blast = dot * 0.3 * after * vulnerable('blast') * (enemy.stacks.blast >= 10 ? 10 : 1);
    const procs = [
      { type: 'heat', value: dot * 0.5 * elemental('heat') * after * vulnerable('heat') * duration, stacks: enemy.stacks.heat },
      { type: 'electricity', value: dot * 0.5 * elemental('electricity') * after * vulnerable('electricity') * duration, stacks: enemy.stacks.electricity },
      { type: 'gas', value: dot * 0.5 * after * vulnerable('gas') * duration, stacks: enemy.stacks.gas },
      { type: 'toxin', value: dot * 0.5 * elemental('toxin') * after * vulnerable('toxin') * duration, stacks: enemy.stacks.toxin },
      { type: 'slash', value: dot * 0.35 * after * vulnerable('slash') * duration, stacks: enemy.stacks.slash },
      { type: 'blast', value: blast, stacks: enemy.stacks.blast },
    ] as const;
    if (settings.status === 'manual') status = procs.reduce((sum, p) => sum + p.value * p.stacks, 0);
    else {
      // Kept as written: the mod is divided by 100 twice in these weights.
      const weight = (type: DamageType) => applyMod(base(type), (added[type] ?? 0) / 100);
      const all = TYPES.reduce((sum, type) => sum + weight(type), 0);
      status = (applyMod(weapon.statusChance, build.statusChance) / 100) * procs.reduce((sum, p) => sum + p.value * (weight(p.type) / all), 0);
    }
  }

  const echo = has('echo') ? hit * ((0.26 * strength) / 100) * faction * (settings.headshot ? headMultiplier * (1 + headshotBonus / 100) : 1) : 0;
  const sum = hit + echo + status;
  const magazine = applyMod(weapon.magazine, build.magazine);
  const emptying = magazine / applyMod(weapon.fireRate, build.fireRate);
  return {
    scale, sixteenths, armor, reduction,
    steps: [quantized, s1, s2, s3, s4, s5, s6, hit],
    hit, echo, status, total: sum,
    dpsNoReload: (sum * magazine) / emptying,
    dps: (sum * magazine) / (emptying + applyMod(weapon.reload, build.reload)),
  };
}
