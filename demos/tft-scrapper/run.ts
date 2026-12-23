/** One whole run of the program, as a list of events the interface can play one by one. */
import { extractJson, leaderboardUrl, means, parseLeaderboard, parseProfile, profileUrl, toCsv, type Changes, type Match, type Mean, type Player } from './scraper';
import { BASE, leaderboardPage, profilePage } from './site';

export interface Options { region: string; players: number; games: number; changes: Changes; separator: string }

export type Step =
  | { kind: 'leaderboard'; url: string; file: string }
  | { kind: 'player'; index: number; player: Player }
  | { kind: 'profile'; index: number; player: Player; url: string; file: string }
  | { kind: 'match'; index: number; position: number; match: Match }
  | { kind: 'discard'; index: number; position: number }
  | { kind: 'nogames'; index: number; player: Player }
  | { kind: 'csv'; rows: Mean[]; text: string }
  | { kind: 'crash'; error: string; where: 'leaderboard' | 'profile' | 'csv' };

export function run({ region, players, games, changes, separator }: Options): Step[] {
  const steps: Step[] = [{ kind: 'leaderboard', url: leaderboardUrl(BASE, region), file: 'leaderboard.json' }];
  let list: Player[];
  try {
    list = parseLeaderboard(extractJson(leaderboardPage(region, changes)), players);
  } catch {
    return [...steps, { kind: 'crash', error: 'System.Text.Json.JsonException', where: 'leaderboard' }];
  }
  list.forEach((player, index) => steps.push({ kind: 'player', index, player }));
  const all: Match[] = [];
  for (const [index, player] of list.entries()) {
    steps.push({ kind: 'profile', index, player, url: profileUrl(BASE, player), file: `player_json/${player.playerName}_profile.json` });
    const reading = parseProfile(extractJson(profilePage(player, changes)), player.region, games);
    if (reading.failed) steps.push({ kind: 'nogames', index, player });
    let next = 0;
    for (let position = 0; next < reading.matches.length || reading.discarded.includes(position); position++) {
      if (reading.discarded.includes(position)) steps.push({ kind: 'discard', index, position });
      else {
        all.push(reading.matches[next]);
        steps.push({ kind: 'match', index, position, match: reading.matches[next++] });
      }
    }
  }
  try {
    const rows = means(all);
    steps.push({ kind: 'csv', rows, text: toCsv(rows, separator) });
  } catch {
    steps.push({ kind: 'crash', error: 'System.IndexOutOfRangeException', where: 'csv' });
  }
  return steps;
}
