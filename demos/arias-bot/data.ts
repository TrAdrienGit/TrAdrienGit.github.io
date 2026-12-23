// Invented channels and viewers. Reasons stay in English: the bot sorts them by looking for English words.
import { random } from '../_kit/random';
import { defaultFilters, update, type Ban, type Channel, type Network } from './network';

export const VIEWERS = ['grumpy_otter', 'xx_nullbyte', 'pixel_goblin', 'salt_miner', 'linkdropper', 'copycat_kev', 'armchair_coach', 'loud_parrot', 'mr_capslock', 'sneaky_fern', 'blunt_spoon', 'static_noise'];
export const REASONS = ['spam links in chat', 'sexist remarks', 'racism', 'backseat gaming', 'offensive username', 'homophobia', '', 'harassing a moderator'];

export function makeBan(name: string, reason: string, timeout = false): Ban {
  const r = random([...name].reduce((n, c) => n * 31 + c.charCodeAt(0), 7));
  return { user: name, userId: r.int(1_000_000, 9_999_999), reason, timeout, from: null };
}

export function channel(id: number, name: string, type: Channel['type'], bans: Ban[] = []): Channel {
  return { id, name, type, giveOnly: false, receiveOnly: false, filters: defaultFilters(), bans };
}

export function network(): Network {
  const net: Network = {
    channels: [
      channel(4100234, 'BrumeLive', 'partner', [makeBan('linkdropper', 'spam links in chat'), makeBan('loud_parrot', 'harassing a moderator')]),
      channel(5230871, 'AtelierNox', 'affiliate', [makeBan('salt_miner', 'sexist remarks')]),
      channel(6011559, 'PixelOrage', '', [makeBan('mr_capslock', '')]),
    ],
    master: [],
    banned: [],
  };
  update(net);
  // Banned since the last update, so that "!update" has something to share.
  net.channels[1].bans.push(makeBan('copycat_kev', 'racism'));
  return net;
}
