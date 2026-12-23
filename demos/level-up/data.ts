import { hash } from '../_kit/emblem';
import { random } from '../_kit/random';
import type { Game } from './stats';

export const REGIONS = ['Europe West', 'Europe Nordic & East', 'North America', 'Korea', 'Japan', 'Brazil', 'Oceania'];
const CHAMPIONS = ['Brumelle', 'Kaldor', 'Isen', 'Orsalia', 'Vexil', 'Tamaris', 'Noxane', 'Rakoun', 'Sélène', 'Dargan', 'Mirval', 'Ombrine'];

export interface Player {
  name: string;
  region: string;
  games: Game[];
  /** Plays a few more games, as if time had passed since the last visit. */
  play(count: number): Game[];
}

/** The same name always gives the same invented player, whose level slowly improves. */
export function player(name: string, region: string): Player {
  const r = random(hash(`${name.toLowerCase()}@${region}`));
  const pool = r.shuffle(CHAMPIONS).slice(0, 5);
  const skill = r.between(0.22, 0.45);
  let count = 0;

  const one = (): Game => {
    const form = Math.min(0.92, skill + count * 0.013 + r.between(-0.2, 0.2));
    const seconds = r.int(1380, 2340);
    const minutes = seconds / 60;
    const win = r.next() < 0.18 + form * 0.72;
    const teamKills = Math.round(minutes * r.between(0.7, 1.15) * (win ? 1.1 : 0.72));
    const involved = Math.max(1, Math.round(teamKills * Math.min(0.88, 0.26 + form * 0.5)));
    const kills = Math.round(involved * r.between(0.25, 0.6));
    const deaths = Math.max(0, Math.round(r.between(2, 9.5) * (1.3 - form)));
    count++;
    return {
      id: `DEMO_${(hash(name.toLowerCase()) % 9000) + 1000}${String(count).padStart(3, '0')}`,
      champion: pool[Math.min(pool.length - 1, Math.floor(r.next() ** 1.7 * pool.length))],
      ranked: r.next() < 0.62,
      win,
      kills,
      deaths,
      assists: involved - kills,
      participation: involved / teamKills,
      minions: Math.round(minutes * (3.9 + form * 4.6 + r.between(-0.7, 0.7))),
      vision: Math.round(minutes * (0.35 + form * 0.95 + r.between(-0.16, 0.16))),
      gold: Math.round(minutes * (290 + form * 170)),
      level: Math.min(18, Math.round(6 + minutes * 0.3 + form * 2)),
      seconds,
    };
  };

  const games = Array.from({ length: 24 }, one);
  return {
    name,
    region,
    games,
    play(n) {
      const fresh = Array.from({ length: n }, one);
      games.push(...fresh);
      return fresh;
    },
  };
}
