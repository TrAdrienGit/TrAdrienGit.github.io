/** Calculations of the dashboard, free of any display. */
export interface Game {
  id: string;
  champion: string;
  ranked: boolean;
  win: boolean;
  kills: number;
  deaths: number;
  assists: number;
  /** Share of the team's kills the player took part in, 0 to 1. */
  participation: number;
  minions: number;
  vision: number;
  gold: number;
  level: number;
  seconds: number;
}

export interface Filter {
  ranked: boolean;
  champion: string | null;
}

export type Metric = 'participation' | 'minions' | 'vision' | 'deaths';

export const kda = (g: Pick<Game, 'kills' | 'deaths' | 'assists'>) => (g.kills + g.assists) / Math.max(1, g.deaths);
export const perMinute = (value: number, g: Game) => value / (g.seconds / 60);

export const METRICS: Record<Metric, (g: Game) => number> = {
  participation: (g) => g.participation * 100,
  minions: (g) => perMinute(g.minions, g),
  vision: (g) => perMinute(g.vision, g),
  deaths: (g) => g.deaths,
};

export const select = (games: Game[], filter: Filter) =>
  games.filter((g) => (!filter.ranked || g.ranked) && (!filter.champion || g.champion === filter.champion));

const mean = (values: number[]) => (values.length ? values.reduce((a, b) => a + b, 0) / values.length : 0);

export function averages(games: Game[]) {
  return {
    winrate: mean(games.map((g) => Number(g.win))) * 100,
    kda: mean(games.map(kda)),
    kills: mean(games.map((g) => g.kills)),
    deaths: mean(games.map((g) => g.deaths)),
    assists: mean(games.map((g) => g.assists)),
    participation: mean(games.map(METRICS.participation)),
    minions: mean(games.map(METRICS.minions)),
    vision: mean(games.map(METRICS.vision)),
  };
}

/** Least squares line through the values, or null when there are too few of them to speak of a trend. */
export function trend(values: number[]): { start: number; end: number } | null {
  const n = values.length;
  if (n < 3) return null;
  const mx = (n - 1) / 2;
  const my = mean(values);
  let top = 0;
  let bottom = 0;
  values.forEach((v, x) => {
    top += (x - mx) * (v - my);
    bottom += (x - mx) ** 2;
  });
  const slope = top / bottom;
  return { start: my - slope * mx, end: my + slope * mx };
}

/** Round upper bound for an axis, with its steps. */
export function axis(max: number): { max: number; steps: number[] } {
  const rough = Math.max(max, 0.001) / 4;
  const unit = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * unit).find((v) => v >= rough)!;
  const count = Math.ceil(max / step - 1e-9);
  return { max: step * count, steps: Array.from({ length: count + 1 }, (_, i) => +(i * step).toFixed(4)) };
}

export function toCsv(games: Game[]): string {
  const header = 'game_id,queue,win,champion,kills,deaths,assists,kda,kill_participation,cs_per_minute,vision_per_minute,gold,level,duration_s';
  const rows = games.map((g) =>
    [g.id, g.ranked ? 'ranked' : 'normal', Number(g.win), g.champion, g.kills, g.deaths, g.assists, kda(g).toFixed(2), g.participation.toFixed(3),
      METRICS.minions(g).toFixed(1), METRICS.vision(g).toFixed(2), g.gold, g.level, g.seconds].join(','),
  );
  return [header, ...rows].join('\n') + '\n';
}
