/** Port of TFT_Augment_Data/Program.cs, run on invented pages instead of the web. */

export interface Player { playerName: string; region: string }
export interface SiteMatch { id: string; patch: string; info: { placement?: number; augments: string[] } }
export interface Match { id: string; region: string; patch: string; augments: (string | null)[]; placement: string }

export interface Changes {
  /** A second script follows the data block: the closing delimiter is no longer at the end. */
  extraScript?: boolean;
  /** The data tag gets one more attribute: the opening delimiter is not found. */
  newAttribute?: boolean;
  /** The list of matches is renamed inside the JSON. */
  renamedKey?: boolean;
  /** One match of each profile has no placement. */
  missingPlacement?: boolean;
  /** An augment whose identifier does not contain "Augment_". */
  newNaming?: boolean;
}

export const OPEN = '<script id="__NEXT_DATA__" type="application/json">';
export const CLOSE = '</script></body></html>';

export const REGION_CODES: Record<string, string> = {
  br1: 'br', eun1: 'eune', euw1: 'euw', jp1: 'jp', kr: 'kr', la1: 'lan', la2: 'las', na1: 'na', oc1: 'oce', tr1: 'tr', ru: 'ru',
  ph2: 'ph', sg2: 'sg', th2: 'th', tw2: 'tw', vn2: 'vn',
};
export const convertRegion = (region: string) => REGION_CODES[region] ?? region;

/** string.Split(delimiter, StringSplitOptions.RemoveEmptyEntries) */
const split = (text: string, delimiter: string) => text.split(delimiter).filter((part) => part !== '');

export function extractJson(html: string): string {
  let body = html;
  let parts = split(body, OPEN);
  if (parts.length >= 2) body = parts[1];
  parts = split(body, CLOSE);
  if (parts.length >= 1) body = parts[0];
  return body;
}

export function convertAugment(augment: string): string {
  const parts = split(augment, 'Augment_');
  if (parts.length < 2) throw new RangeError('Index was outside the bounds of the array.');
  return parts[1];
}

/** Same digits as a .NET float: the shortest text that gives back the same single precision value. */
export function formatFloat(value: number, separator = '.'): string {
  const single = Math.fround(value);
  let text = String(single);
  for (let digits = 1; digits <= 9; digits++) {
    const short = Number(single.toPrecision(digits));
    if (Math.fround(short) === single) { text = String(short); break; }
  }
  return text.replace('.', separator);
}

export function parseLeaderboard(json: string, count: number): Player[] {
  const list = JSON.parse(json).props.pageProps.data[1] as Player[];
  return list.slice(0, count).map((p) => ({ playerName: String(p.playerName), region: String(p.region) }));
}

export interface Reading {
  matches: Match[];
  /** Position in the page of each kept match. */
  kept: number[];
  discarded: number[];
  /** True when the list of matches itself was not found: "Failed to load games". */
  failed: boolean;
}

export function parseProfile(json: string, region: string, limit: number): Reading {
  const data = JSON.parse(json);
  const reading: Reading = { matches: [], kept: [], discarded: [], failed: false };
  const list = data?.props?.pageProps?.initialData?.matches as SiteMatch[] | undefined;
  if (!Array.isArray(list)) return { ...reading, failed: true };
  list.slice(0, limit).forEach((raw, index) => {
    if (raw.id === undefined || raw.patch === undefined || raw.info?.placement === undefined || !Array.isArray(raw.info.augments)) {
      reading.discarded.push(index);
      return;
    }
    const found = raw.info.augments;
    const augments: (string | null)[] = [null, null, null];
    if (found.length >= 1 && found.length <= 3) found.forEach((a, i) => (augments[i] = a));
    reading.matches.push({ id: raw.id, region: convertRegion(region), patch: raw.patch, augments, placement: String(raw.info.placement) });
    reading.kept.push(index);
  });
  return reading;
}

export function uniqueAugments(matches: readonly Match[]): string[] {
  const list: string[] = [];
  for (const match of matches) for (const name of match.augments) if (name !== null && !list.includes(name)) list.push(name);
  return list;
}

export interface Mean { augment: string; name: string; games: number; mean: number }

/** Each match counts once for an augment, as augments.Contains does. */
export function means(matches: readonly Match[]): Mean[] {
  return uniqueAugments(matches).map((augment) => {
    let games = 0;
    let total = 0;
    for (const match of matches) {
      if (match.augments.includes(augment)) {
        games++;
        total = Math.fround(total + Number(match.placement));
      }
    }
    return { augment, name: convertAugment(augment), games, mean: Math.fround(total / games) };
  });
}

export function toCsv(rows: readonly Mean[], separator = '.'): string {
  return 'Augment name;Average placement\r\n' + rows.map((r) => `${r.name};${formatFloat(r.mean, separator)}\r\n`).join('');
}

export const leaderboardUrl = (base: string, region: string) => (region === 'All' ? `${base}/leaderboards` : `${base}/leaderboards/${region}`);
export const profileUrl = (base: string, player: Player) => `${base}/player/${convertRegion(player.region)}/${player.playerName}`;
