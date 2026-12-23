/** The invented website that the program reads: a card game that does not exist. */
import { random } from '../_kit/random';
import { CLOSE, OPEN, type Changes, type Player, type SiteMatch } from './scraper';

export const BASE = 'https://recifs.example';
const AUGMENTS = ['TideCaller', 'SaltForge', 'GlassReef', 'SecondWind', 'DeepPockets', 'LanternKeeper', 'CoralArmor', 'StormDividend', 'OldMap'];
const NAMES: Player[] = [
  { playerName: 'Brisant', region: 'euw1' }, { playerName: 'Nacre', region: 'na1' }, { playerName: 'Houle', region: 'kr' },
  { playerName: 'Ecume', region: 'euw1' }, { playerName: 'Vigie', region: 'br1' }, { playerName: 'Abysse', region: 'na1' },
  { playerName: 'Ressac', region: 'kr' }, { playerName: 'Galet', region: 'euw1' },
];

export const leaderboard = (region: string): Player[] => NAMES.filter((p) => region === 'All' || p.region.replace(/\d/, '') === region.toLowerCase());

export function profile(player: Player, changes: Changes = {}): SiteMatch[] {
  const r = random([...player.playerName].reduce((sum, c) => sum * 31 + c.charCodeAt(0), 7));
  return Array.from({ length: 8 }, (_, i) => {
    const augments = r.shuffle(AUGMENTS).slice(0, r.next() < 0.15 ? 2 : 3).map((a) => `RCF_Augment_${a}`);
    if (changes.newNaming && i === 1) augments[0] = 'RCF_Boon_Undertow';
    const match: SiteMatch = { id: `${player.region.toUpperCase()}-${r.int(100000, 999999)}`, patch: i < 5 ? '13.4' : '13.3', info: { placement: r.int(1, 8), augments } };
    if (changes.missingPlacement && i === 2) delete match.info.placement;
    return match;
  });
}

function page(title: string, data: unknown, changes: Changes): string {
  const open = changes.newAttribute ? OPEN.replace('<script ', '<script nonce="r4c1f5" ') : OPEN;
  const close = changes.extraScript ? '</script><script src="/audience.js"></script></body></html>' : CLOSE;
  return `<!DOCTYPE html><html><head><title>${title}</title></head><body><div id="__next">…</div>${open}${JSON.stringify(data)}${close}`;
}

export const leaderboardPage = (region: string, changes: Changes = {}) =>
  page('Classement', { props: { pageProps: { data: [{ region }, leaderboard(region)] } } }, changes);

export function profilePage(player: Player, changes: Changes = {}): string {
  const matches = profile(player, changes);
  const initialData = changes.renamedKey ? { games: matches } : { matches };
  return page(player.playerName, { props: { pageProps: { initialData } } }, changes);
}
