// The ban-sharing network of Arias_bot, in memory: tags, filters and the three-part daily update.

export const FILTERS = ['permanent', 'timeout', 'commented', 'notcommented', 'sexism', 'homophobia', 'rascism', 'backseat', 'spam', 'username', 'other', 'trusted'] as const;
export type FilterName = (typeof FILTERS)[number];
export type Filters = Record<FilterName, boolean>;

export interface Ban {
  user: string;
  userId: number;
  reason: string;
  timeout: boolean;
  /** Channel the ban comes from when the bot applied it, null when a moderator did. */
  from: string | null;
}

export interface Channel {
  id: number;
  name: string;
  type: 'partner' | 'affiliate' | '';
  giveOnly: boolean;
  receiveOnly: boolean;
  filters: Filters;
  bans: Ban[];
}

export interface Shared extends Omit<Ban, 'from'> {
  origin: string;
}

export interface Network {
  channels: Channel[];
  master: Shared[];
  /** Ids that may not join the network any more (!ban). */
  banned: number[];
}

export interface Report {
  withdrawn: { channel: string; user: string }[];
  removed: string[];
  added: string[];
  applied: { channel: string; user: string; origin: string }[];
}

/** Same default as the portal: permanent bans, with or without comment. */
export function defaultFilters(): Filters {
  const on: FilterName[] = ['permanent', 'commented', 'notcommented', 'sexism', 'homophobia', 'rascism', 'other'];
  return Object.fromEntries(FILTERS.map((f) => [f, on.includes(f)])) as Filters;
}

export function tagsOf(reason: string, timeout: boolean, trusted: boolean): Filters {
  const has = (word: string) => reason.includes(word);
  const commented = reason !== '';
  const tags = {
    permanent: !timeout, timeout, commented, notcommented: !commented,
    sexism: has('sex'), homophobia: has('homophobia'), rascism: has('racism'), backseat: has('backseat'), spam: has('spam'), username: has('name'),
    other: false, trusted,
  };
  tags.other = commented && !(tags.sexism || tags.homophobia || tags.rascism || tags.backseat || tags.spam || tags.username);
  return tags;
}

const CATEGORIES: FilterName[] = ['sexism', 'homophobia', 'rascism', 'backseat', 'spam', 'username', 'other'];

/** (permanent or timeout) and (commented or not) and categories and trusted, as in the original query. */
export function eligible(tags: Filters, filters: Filters) {
  const any = (names: FilterName[]) => names.some((n) => filters[n] && tags[n]);
  if (!any(['permanent', 'timeout']) || !any(['commented', 'notcommented'])) return false;
  // The categories are only looked at when "without comment" is off.
  if (!filters.notcommented && !any(CATEGORIES)) return false;
  return !filters.trusted || tags.trusted;
}

const trusted = (network: Network, name: string) => !!network.channels.find((c) => c.name === name)?.type;

/** Removes every ban the bot applied on a channel (!revert, disconnection, receive-only). */
export function revert(channel: Channel) {
  const gone = channel.bans.filter((b) => b.from !== null);
  channel.bans = channel.bans.filter((b) => b.from === null);
  return gone.map((b) => b.user);
}

export function update(network: Network): Report {
  const report: Report = { withdrawn: [], removed: [], added: [], applied: [] };
  // Part 1: receive-only channels get back every ban of the bot.
  for (const channel of network.channels.filter((c) => c.receiveOnly)) {
    for (const user of revert(channel)) report.withdrawn.push({ channel: channel.name, user });
  }

  // Part 2: the master list follows the bans that the moderators of the sharing channels made.
  const shared = new Map<number, Shared[]>();
  for (const channel of network.channels.filter((c) => !c.receiveOnly)) {
    for (const { from, ...ban } of channel.bans) {
      if (from === null) shared.set(ban.userId, [...(shared.get(ban.userId) ?? []), { ...ban, origin: channel.name }]);
    }
  }
  network.master = network.master.flatMap((entry) => {
    const sources = shared.get(entry.userId);
    if (sources) return [sources.find((s) => s.origin === entry.origin) ?? sources[0]];
    report.removed.push(entry.user);
    for (const channel of network.channels) channel.bans = channel.bans.filter((b) => b.from === null || b.userId !== entry.userId);
    return [];
  });
  for (const [id, [first]] of shared) {
    if (network.master.some((m) => m.userId === id)) continue;
    network.master.push(first);
    report.added.push(first.user);
  }

  // Part 3: each channel receives what its filters accept.
  for (const channel of network.channels.filter((c) => !c.giveOnly)) {
    for (const entry of network.master) {
      if (entry.origin === channel.name || channel.bans.some((b) => b.userId === entry.userId)) continue;
      if (!eligible(tagsOf(entry.reason, entry.timeout, trusted(network, entry.origin)), channel.filters)) continue;
      const { origin, ...ban } = entry;
      channel.bans.push({ ...ban, from: origin });
      report.applied.push({ channel: channel.name, user: entry.user, origin });
    }
  }
  return report;
}

export function findChannel(network: Network, name: string) {
  return network.channels.find((c) => c.name.toLowerCase() === name.trim().toLowerCase());
}

/** A channel leaves: the bot's bans are lifted there and its own bans leave the list at the next update. */
export function disconnect(network: Network, name: string) {
  const channel = findChannel(network, name);
  if (!channel) return;
  revert(channel);
  network.channels = network.channels.filter((c) => c !== channel);
}
