/**
 * Simulated backend: same message names, rules, error codes and database writes as the Java service.
 * Pure state, no timer and no display, so that every rule can be tested.
 */
import { random } from '../_kit/random';

export type Who = 'a' | 'b';
export const other = (who: Who): Who => (who === 'a' ? 'b' : 'a');

/** phantasmon.presence.ttl and phantasmon.presence.sweep-interval-ms of the real service. */
export const PRESENCE_TTL = 30_000;
export const SWEEP_EVERY = 10_000;
export const INVITE_TTL = 60_000;

/** `up`: socket alive. `cut`: network lost, the server does not know yet. `closed`: no session on the server. */
export type Link = 'up' | 'cut' | 'closed';

export interface Creature {
  uuid: string;
  owner: Who;
  species: string;
  level: number;
  teamSlot: number | null;
  boxId: number | null;
  boxSlot: number | null;
}
export type TradeStatus = 'PENDING' | 'COMPLETED' | 'CANCELLED';
export interface Trade {
  uuid: string;
  initiator: Who;
  recipient: Who;
  offered: string;
  requested: string;
  status: TradeStatus;
}
export interface IdempotencyKey {
  requestUuid: string;
  player: Who;
  endpoint: string;
  response: unknown;
}
export interface Session {
  uuid: string;
  initiator: Who;
  recipient: Who;
  offers: Record<Who, string | null>;
  ready: Record<Who, boolean>;
}
export interface Invite {
  uuid: string;
  inviter: Who;
  invitee: Who;
  at: number;
}
export interface Player {
  uuid: string;
  name: string;
  link: Link;
  lastBeat: number;
}
export interface World {
  now: number;
  players: Record<Who, Player>;
  pokemon: Creature[];
  trades: Trade[];
  keys: IdempotencyKey[];
  /** In memory only, like the real PresenceService. */
  presence: Partial<Record<Who, { ghost: string | null }>>;
  invites: Invite[];
  session: Session | null;
  id(): string;
}

export interface Message {
  type: string;
  data: Record<string, unknown>;
}
export interface Delivery {
  to: Who;
  message: Message;
  lost: boolean;
}
export type Rule = 'connected' | 'self' | 'free' | 'invite' | 'session' | 'exists' | 'owner' | 'team' | 'offers' | 'pending' | 'recipient' | 'noPending' | 'key' | 'slot';
export interface Check {
  rule: Rule;
  ok: boolean;
}
export interface Trace {
  checks: Check[];
  out: Delivery[];
  /** Database rows written, by uuid. */
  rows: string[];
  tx: 'commit' | 'rollback' | null;
}

export const trace = (): Trace => ({ checks: [], out: [], rows: [], tx: null });

/** Records the rule and tells whether it holds. */
export function check(t: Trace, rule: Rule, ok: boolean) {
  t.checks.push({ rule, ok });
  return ok;
}

export function push(world: World, t: Trace, to: Who, type: string, data: Record<string, unknown>) {
  const { link } = world.players[to];
  if (link === 'closed') return;
  t.out.push({ to, message: { type, data }, lost: link === 'cut' });
}

export function createWorld(): World {
  const r = random(41);
  const hex = (length: number) => Array.from({ length }, () => r.int(0, 15).toString(16)).join('');
  const id = () => `${hex(8)}-${hex(4)}-4${hex(3)}-9${hex(3)}-${hex(12)}`;
  const creature = (owner: Who, species: string, level: number, teamSlot: number | null, boxSlot: number | null = null): Creature =>
    ({ uuid: id(), owner, species, level, teamSlot, boxId: boxSlot === null ? null : 1, boxSlot });
  return {
    now: 0,
    players: { a: { uuid: id(), name: 'Aster', link: 'up', lastBeat: 0 }, b: { uuid: id(), name: 'Brume', link: 'up', lastBeat: 0 } },
    pokemon: [
      creature('a', 'rochelune', 42, 1), creature('a', 'braisillon', 36, 2), creature('a', 'mousserin', 51, 3), creature('a', 'galetin', 12, null, 1),
      creature('b', 'ondiflor', 47, 1), creature('b', 'voltapic', 39, 2), creature('b', 'brumelle', 55, 3), creature('b', 'pistou', 8, null, 1),
    ],
    trades: [],
    keys: [],
    presence: { a: { ghost: null }, b: { ghost: null } },
    invites: [],
    session: null,
    id,
  };
}

export const find = (world: World, uuid: unknown) => world.pokemon.find((p) => p.uuid === uuid);
export const team = (world: World, who: Who) =>
  world.pokemon.filter((p) => p.owner === who && p.teamSlot !== null).sort((x, y) => x.teamSlot! - y.teamSlot!);
export const firstFreeSlot = (world: World, owner: Who) => {
  const taken = new Set(world.pokemon.filter((p) => p.owner === owner && p.boxId !== null).map((p) => `${p.boxId}:${p.boxSlot}`));
  for (let box = 1; box <= 16; box++) for (let slot = 1; slot <= 30; slot++) if (!taken.has(`${box}:${slot}`)) return { boxId: box, boxSlot: slot };
  return null;
};

/** The Pokemon object as the API writes it (snake_case). */
export const json = (world: World, p: Creature) => ({
  uuid: p.uuid,
  owner_uuid: world.players[p.owner].uuid,
  species: p.species,
  level: p.level,
  box_id: p.boxId,
  box_slot: p.boxSlot,
  team_slot: p.teamSlot,
});

const whoIs = (world: World, uuid: unknown): Who | undefined => (['a', 'b'] as const).find((w) => world.players[w].uuid === uuid);
const groupOf = (world: World, who: Who): Who[] => (world.presence[who] && world.presence[other(who)] ? [other(who)] : []);

function sessionError(world: World, t: Trace, who: Who, code: string) {
  push(world, t, who, 'TradeSessionError', { error_code: code });
}

function spawnData(world: World, who: Who, p: Creature) {
  return { player_uuid: world.players[who].uuid, pokemon_uuid: p.uuid, species: p.species, level: p.level };
}

function recall(world: World, t: Trace, who: Who, which: (uuid: string) => boolean = () => true) {
  const presence = world.presence[who];
  const ghost = presence?.ghost;
  if (!presence || !ghost || !which(ghost)) return;
  presence.ghost = null;
  for (const to of [...groupOf(world, who), who]) push(world, t, to, 'GhostEntityDespawn', { player_uuid: world.players[who].uuid, pokemon_uuid: ghost });
}

function update(world: World, t: Trace, session: Session) {
  for (const who of [session.initiator, session.recipient]) {
    push(world, t, who, 'TradeSessionUpdate', {
      session_uuid: session.uuid,
      own_offer: session.offers[who],
      partner_offer: session.offers[other(who)],
      own_ready: session.ready[who],
      partner_ready: session.ready[other(who)],
    });
  }
}

/** TradeService.completeLiveTrade: one transaction, everything re-read from the database, or nothing at all. */
function complete(world: World, t: Trace, session: Session) {
  const { initiator, recipient } = session;
  const offered = find(world, session.offers[initiator]);
  const requested = find(world, session.offers[recipient]);
  world.session = null;

  const reason = !check(t, 'exists', !!offered && !!requested) ? 'ERROR_POKEMON_NOT_FOUND'
    : !check(t, 'owner', offered!.owner === initiator && requested!.owner === recipient) ? 'ERROR_TRADE_OWNERSHIP_CHANGED'
    : !check(t, 'team', offered!.teamSlot !== null && requested!.teamSlot !== null) ? 'ERROR_TRADE_OFFER_NOT_IN_TEAM'
    : null;
  if (reason) {
    t.tx = 'rollback';
    for (const who of [initiator, recipient]) push(world, t, who, 'TradeSessionCancelled', { session_uuid: session.uuid, reason });
    return;
  }

  const [first, second] = [offered!, requested!];
  [first.owner, second.owner] = [second.owner, first.owner];
  [first.teamSlot, second.teamSlot] = [second.teamSlot, first.teamSlot];
  const trade: Trade = { uuid: world.id(), initiator, recipient, offered: first.uuid, requested: second.uuid, status: 'COMPLETED' };
  world.trades.push(trade);
  t.rows.push(first.uuid, second.uuid, trade.uuid);
  t.tx = 'commit';
  for (const who of [initiator, recipient]) {
    const [given, received] = who === initiator ? [first, second] : [second, first];
    push(world, t, who, 'TradeSessionCompleted', { session_uuid: session.uuid, trade_uuid: trade.uuid, given_pokemon: given.uuid, received_pokemon: received.uuid });
  }
  recall(world, t, initiator, (uuid) => uuid === first.uuid);
  recall(world, t, recipient, (uuid) => uuid === second.uuid);
}

/** Ends the live trade of `who`, telling the partner why. */
function cancel(world: World, t: Trace, who: Who, reason: 'PARTNER_LEFT' | 'PARTNER_DISCONNECTED') {
  const session = world.session;
  if (!session) return;
  world.session = null;
  push(world, t, other(who), 'TradeSessionCancelled', { session_uuid: session.uuid, reason });
}

/** One C2S WebSocket message, as PhantasmonWebSocketHandler and LiveTradeService treat it. */
export function send(world: World, who: Who, { type, data }: Message): Trace {
  const t = trace();
  if (world.players[who].link !== 'up') return t;
  const me = world.players[who];
  const session = world.session;

  switch (type) {
    case 'JoinServerGroup': {
      world.presence[who] = { ghost: null };
      me.lastBeat = world.now;
      for (const member of groupOf(world, who)) {
        const ghost = find(world, world.presence[member]!.ghost);
        if (ghost) push(world, t, who, 'GhostEntitySpawn', spawnData(world, member, ghost));
      }
      break;
    }
    case 'SendOutGhost': {
      const p = find(world, data.pokemon_uuid);
      const code = !check(t, 'exists', !!p) ? 'ERROR_POKEMON_NOT_FOUND'
        : !check(t, 'owner', p!.owner === who) ? 'ERROR_OWNERSHIP_MISMATCH'
        : !check(t, 'team', p!.teamSlot !== null) ? 'ERROR_POKEMON_NOT_IN_TEAM' : null;
      if (code) push(world, t, who, 'Error', { error_code: code, details: { uuid: data.pokemon_uuid } });
      else if (world.presence[who]) {
        world.presence[who].ghost = p!.uuid;
        for (const to of [...groupOf(world, who), who]) push(world, t, to, 'GhostEntitySpawn', spawnData(world, who, p!));
      }
      break;
    }
    case 'RecallGhost':
      recall(world, t, who);
      break;
    case 'TradeInvite': {
      const target = whoIs(world, data.target_uuid);
      const code = !check(t, 'self', target !== who) ? 'ERROR_TRADE_SELF'
        : !check(t, 'free', !session) ? 'ERROR_TRADE_ALREADY_IN_SESSION'
        : !check(t, 'connected', !!target && world.players[target].link !== 'closed') ? 'ERROR_TRADE_PARTNER_UNAVAILABLE' : null;
      if (code) {
        sessionError(world, t, who, code);
        break;
      }
      world.invites = world.invites.filter((i) => !(i.inviter === who && i.invitee === target));
      const invite: Invite = { uuid: world.id(), inviter: who, invitee: target!, at: world.now };
      world.invites.push(invite);
      push(world, t, target!, 'TradeInviteReceived', { invite_uuid: invite.uuid, from_uuid: me.uuid, from_name: me.name });
      push(world, t, who, 'TradeInviteSent', { invite_uuid: invite.uuid, to_uuid: data.target_uuid, to_name: world.players[target!].name });
      break;
    }
    case 'TradeInviteResponse': {
      const invite = world.invites.find((i) => i.uuid === data.invite_uuid && i.invitee === who);
      if (!check(t, 'invite', !!invite && world.now - invite.at <= INVITE_TTL)) {
        world.invites = world.invites.filter((i) => i !== invite);
        sessionError(world, t, who, 'ERROR_TRADE_INVITE_NOT_FOUND');
        break;
      }
      world.invites = world.invites.filter((i) => i !== invite);
      const { inviter, uuid } = invite!;
      if (!data.accept) {
        push(world, t, inviter, 'TradeInviteDeclined', { invite_uuid: uuid, by_uuid: me.uuid, by_name: me.name });
        break;
      }
      const code = !check(t, 'free', !session) ? 'ERROR_TRADE_ALREADY_IN_SESSION'
        : !check(t, 'connected', world.players[inviter].link !== 'closed') ? 'ERROR_TRADE_PARTNER_UNAVAILABLE' : null;
      if (code) {
        sessionError(world, t, who, code);
        break;
      }
      world.session = { uuid: world.id(), initiator: inviter, recipient: who, offers: { a: null, b: null }, ready: { a: false, b: false } };
      for (const to of [inviter, who]) {
        push(world, t, to, 'TradeSessionStarted', {
          session_uuid: world.session.uuid,
          partner_uuid: world.players[other(to)].uuid,
          partner_name: world.players[other(to)].name,
          own_team: team(world, to).map((p) => json(world, p)),
          partner_team: team(world, other(to)).map((p) => json(world, p)),
        });
      }
      break;
    }
    case 'TradeSelectOffer': {
      if (!check(t, 'session', !!session)) {
        sessionError(world, t, who, 'ERROR_TRADE_NOT_IN_SESSION');
        break;
      }
      const p = find(world, data.pokemon_uuid);
      const code = !check(t, 'exists', !!p) ? 'ERROR_POKEMON_NOT_FOUND'
        : !check(t, 'owner', p!.owner === who) ? 'ERROR_OWNERSHIP_MISMATCH'
        : !check(t, 'team', p!.teamSlot !== null) ? 'ERROR_TRADE_OFFER_NOT_IN_TEAM' : null;
      if (code) {
        sessionError(world, t, who, code);
        break;
      }
      session!.offers[who] = p!.uuid;
      // Any change of offer cancels both "ready" flags.
      session!.ready = { a: false, b: false };
      update(world, t, session!);
      break;
    }
    case 'TradeSetReady': {
      if (!check(t, 'session', !!session)) {
        sessionError(world, t, who, 'ERROR_TRADE_NOT_IN_SESSION');
        break;
      }
      const ready = data.ready === true;
      if (ready && !check(t, 'offers', !!session!.offers.a && !!session!.offers.b)) {
        sessionError(world, t, who, 'ERROR_TRADE_OFFERS_INCOMPLETE');
        break;
      }
      session!.ready[who] = ready;
      update(world, t, session!);
      if (session!.ready.a && session!.ready.b) complete(world, t, session!);
      break;
    }
    case 'TradeLeave':
      cancel(world, t, who, 'PARTNER_LEFT');
      break;
  }
  return t;
}

/** What a closed or expired connection leaves behind: nothing in memory, nothing changed in the database. */
function release(world: World, who: Who): Trace {
  const t = trace();
  world.players[who].link = 'closed';
  recall(world, t, who);
  delete world.presence[who];
  world.invites = world.invites.filter((i) => i.inviter !== who && i.invitee !== who);
  cancel(world, t, who, 'PARTNER_DISCONNECTED');
  return t;
}

export const disconnect = (world: World, who: Who) => (world.players[who].link === 'closed' ? trace() : release(world, who));

export function cut(world: World, who: Who) {
  if (world.players[who].link === 'up') world.players[who].link = 'cut';
}

/**
 * A new WebSocket. If the server still holds the old one, it is replaced and presence and trade carry on (SEC-8);
 * otherwise the player starts from nothing.
 */
export function connect(world: World, who: Who): 'replaced' | 'new' {
  const player = world.players[who];
  const replaced = player.link !== 'closed';
  player.link = 'up';
  player.lastBeat = world.now;
  return replaced ? 'replaced' : 'new';
}

/** Time passes: live clients send heartbeats, and the sweeper drops the presences silent for longer than the TTL. */
export function tick(world: World, ms: number): { who: Who; trace: Trace }[] {
  const expired: { who: Who; trace: Trace }[] = [];
  const end = world.now + ms;
  while (world.now < end) {
    const sweep = (Math.floor(world.now / SWEEP_EVERY) + 1) * SWEEP_EVERY;
    world.now = Math.min(end, sweep);
    for (const who of ['a', 'b'] as const) {
      const player = world.players[who];
      if (player.link === 'up') player.lastBeat = world.now;
      else if (world.now === sweep && player.link === 'cut' && world.now - player.lastBeat > PRESENCE_TTL) expired.push({ who, trace: release(world, who) });
    }
  }
  return expired;
}

/** Simulated seconds left before the sweeper notices a cut client. */
export function expiresIn(world: World, who: Who) {
  const deadline = world.players[who].lastBeat + PRESENCE_TTL;
  const sweep = (Math.floor(deadline / SWEEP_EVERY) + 1) * SWEEP_EVERY;
  return Math.max(0, Math.ceil((sweep - world.now) / 1000));
}
