/** Simulated REST routes: same paths, status codes, error codes and writes as the real controllers. */
import { check, find, firstFreeSlot, json, other, push, trace, type Creature, type Trace, type Trade, type Who, type World } from './server';

export type RouteId =
  | 'health' | 'version' | 'list' | 'pc' | 'create' | 'patch' | 'clone' | 'delete'
  | 'propose' | 'accept' | 'cancel' | 'trade' | 'history' | 'formats';

export interface Route {
  id: RouteId;
  method: 'GET' | 'POST' | 'PATCH' | 'DELETE';
  path: string;
}

export const ROUTES: Route[] = [
  { id: 'health', method: 'GET', path: '/health' },
  { id: 'version', method: 'GET', path: '/version' },
  { id: 'list', method: 'GET', path: '/players/{uuid}/pokemon' },
  { id: 'pc', method: 'GET', path: '/players/{uuid}/pc?box=1' },
  { id: 'create', method: 'POST', path: '/pokemon' },
  { id: 'patch', method: 'PATCH', path: '/pokemon/{uuid}' },
  { id: 'clone', method: 'POST', path: '/pokemon/{uuid}/clone' },
  { id: 'delete', method: 'DELETE', path: '/pokemon/{uuid}' },
  { id: 'propose', method: 'POST', path: '/trades' },
  { id: 'accept', method: 'POST', path: '/trades/{uuid}/accept' },
  { id: 'cancel', method: 'POST', path: '/trades/{uuid}/cancel' },
  { id: 'trade', method: 'GET', path: '/trades/{uuid}' },
  { id: 'history', method: 'GET', path: '/players/{uuid}/trades' },
  { id: 'formats', method: 'GET', path: '/battles/formats' },
];

export interface Request {
  method: Route['method'];
  path: string;
  body?: Record<string, unknown>;
}
export interface Response {
  status: number;
  body: unknown;
  trace: Trace;
}

const tradeJson = (world: World, t: Trade) => ({
  uuid: t.uuid,
  initiator_uuid: world.players[t.initiator].uuid,
  recipient_uuid: world.players[t.recipient].uuid,
  offered_pokemon: t.offered,
  requested_pokemon: t.requested,
  status: t.status,
});

/**
 * A filled request for a route, as the chosen player would send it against the current data.
 * `foreign` aims at the other player's data, to see the ownership rule refuse it.
 */
export function prepare(world: World, who: Who, id: RouteId, foreign = false): Request {
  const owner = foreign ? other(who) : who;
  const mine = world.pokemon.filter((p) => p.owner === owner);
  const inTeam = mine.find((p) => p.teamSlot !== null);
  const inPc = mine.find((p) => p.boxId !== null);
  const trade = [...world.trades].reverse().find((t) => t.status === 'PENDING') ?? world.trades.at(-1);
  const route = ROUTES.find((r) => r.id === id)!;
  const uuid = id === 'list' || id === 'pc' || id === 'history' ? world.players[owner].uuid
    : id === 'accept' || id === 'cancel' || id === 'trade' ? trade?.uuid ?? '00000000-0000-4000-9000-000000000000'
    : (id === 'delete' ? inPc ?? inTeam : inTeam ?? inPc)?.uuid ?? '00000000-0000-4000-9000-000000000000';
  const request: Request = { method: route.method, path: route.path.replace('{uuid}', uuid) };

  if (id === 'create') {
    // The same request_uuid until a new one is asked for: replaying must not create a second row.
    const previous = world.keys.filter((k) => k.player === who && k.endpoint === 'POST /pokemon').at(-1);
    request.body = { request_uuid: previous?.requestUuid ?? `c0ffee00-0000-4000-9000-${who === 'a' ? 'a' : 'b'}00000000001`, species: 'galetin', level: 5, nature: 'calm', ability: 'sturdy', cobblemon_data_version: '1.8.1', data: {} };
  }
  if (id === 'patch') {
    const slot = firstFreeSlot(world, owner)!;
    request.body = inTeam ? { box_id: slot.boxId, box_slot: slot.boxSlot } : { team_slot: 1 };
  }
  if (id === 'propose') {
    const wanted = world.pokemon.find((p) => p.owner === other(who) && p.teamSlot !== null);
    request.body = {
      request_uuid: `cafe0000-0000-4000-9000-${String(world.trades.length + 1).padStart(12, '0')}`,
      recipient_uuid: world.players[other(who)].uuid,
      offered_pokemon_uuid: (foreign ? wanted : inTeam ?? inPc)?.uuid,
      requested_pokemon_uuid: wanted?.uuid,
    };
  }
  return request;
}

export function rest(world: World, who: Who, id: RouteId, request: Request): Response {
  const t = trace();
  const uuid = /\/(?:players|pokemon|trades)\/([^/?]+)/.exec(request.path)?.[1];
  const body = request.body ?? {};
  const reply = (status: number, value: unknown): Response => ({ status, body: value, trace: t });
  const fail = (status: number, code: string, details: Record<string, unknown> = {}) => {
    if (request.method !== 'GET') t.tx = 'rollback';
    return reply(status, { error_code: code, details });
  };
  if (world.players[who].link !== 'up') return reply(0, null);

  const owned = (): Creature | Response => {
    const p = find(world, uuid);
    if (!check(t, 'exists', !!p)) return fail(404, 'ERROR_POKEMON_NOT_FOUND', { uuid });
    if (!check(t, 'owner', p!.owner === who)) return fail(403, 'ERROR_OWNERSHIP_MISMATCH', { uuid });
    return p!;
  };
  const written = (rowId: string) => {
    t.rows.push(rowId);
    t.tx = 'commit';
  };
  const addCreature = (source: Pick<Creature, 'species' | 'level'>) => {
    const p: Creature = { uuid: world.id(), owner: who, species: source.species, level: source.level, teamSlot: null, ...firstFreeSlot(world, who)! };
    world.pokemon.push(p);
    written(p.uuid);
    return p;
  };

  /** IdempotencyService: the first call runs, every replay of the same key gets the stored response back. */
  const once = (endpoint: string, action: () => Response): Response => {
    const requestUuid = String(body.request_uuid);
    const known = world.keys.find((k) => k.requestUuid === requestUuid);
    if (known) {
      check(t, 'key', known.player === who && known.endpoint === endpoint);
      if (known.player !== who || known.endpoint !== endpoint) return fail(409, 'ERROR_IDEMPOTENCY_KEY_REUSED', { request_uuid: requestUuid });
      return reply(201, known.response);
    }
    const response = action();
    if (response.status < 300) {
      world.keys.push({ requestUuid, player: who, endpoint, response: response.body });
      t.rows.push(requestUuid);
    }
    return response;
  };

  const ofPlayer = () => check(t, 'owner', uuid === world.players[who].uuid);
  const refused = () => fail(403, 'ERROR_OWNERSHIP_MISMATCH', { uuid });

  switch (id) {
    case 'health':
      return reply(200, { status: 'UP', database: 'UP' });
    case 'version':
      return reply(200, { current_version: '0.3.1', min_supported_version: '0.1.0', addons: {} });
    case 'formats':
      return reply(200, [{ id: 'free' }, { id: 'gen9nationaldex' }, { id: 'gen9ou' }]);
    case 'list':
    case 'pc': {
      if (!ofPlayer()) return refused();
      return reply(200, world.pokemon.filter((p) => p.owner === who && (id === 'list' || p.boxId === 1)).map((p) => json(world, p)));
    }
    case 'history': {
      if (!ofPlayer()) return refused();
      return reply(200, world.trades.map((trade) => tradeJson(world, trade)));
    }
    case 'create':
      return once('POST /pokemon', () => reply(201, json(world, addCreature({ species: String(body.species), level: Number(body.level) }))));
    case 'clone': {
      const p = owned();
      return 'status' in p ? p : reply(201, json(world, addCreature(p)));
    }
    case 'patch': {
      const p = owned();
      if ('status' in p) return p;
      const toTeam = typeof body.team_slot === 'number';
      const target = { teamSlot: toTeam ? (body.team_slot as number) : null, boxId: toTeam ? null : (body.box_id as number), boxSlot: toTeam ? null : (body.box_slot as number) };
      // An occupied destination swaps the two places.
      const occupant = world.pokemon.find((o) => o !== p && o.owner === who
        && (toTeam ? o.teamSlot === target.teamSlot : o.boxId === target.boxId && o.boxSlot === target.boxSlot));
      if (occupant) {
        Object.assign(occupant, { teamSlot: p.teamSlot, boxId: p.boxId, boxSlot: p.boxSlot });
        t.rows.push(occupant.uuid);
      }
      Object.assign(p, target);
      written(p.uuid);
      return reply(200, json(world, p));
    }
    case 'delete': {
      const p = owned();
      if ('status' in p) return p;
      const engaged = world.trades.some((trade) => trade.status === 'PENDING' && (trade.offered === p.uuid || trade.requested === p.uuid));
      if (!check(t, 'noPending', !engaged)) return fail(409, 'ERROR_POKEMON_IN_PENDING_TRADE', { uuid });
      world.pokemon.splice(world.pokemon.indexOf(p), 1);
      written(p.uuid);
      return reply(204, null);
    }
    case 'propose':
      return once('POST /trades', () => {
        const offered = find(world, body.offered_pokemon_uuid);
        const requested = find(world, body.requested_pokemon_uuid);
        if (!check(t, 'exists', !!offered && !!requested)) return fail(404, 'ERROR_POKEMON_NOT_FOUND');
        if (!check(t, 'owner', offered!.owner === who)) return fail(403, 'ERROR_OWNERSHIP_MISMATCH', { uuid: offered!.uuid });
        if (!check(t, 'recipient', requested!.owner === other(who))) return fail(409, 'ERROR_TRADE_INVALID_RECIPIENT_POKEMON', { uuid: requested!.uuid });
        const trade: Trade = { uuid: world.id(), initiator: who, recipient: other(who), offered: offered!.uuid, requested: requested!.uuid, status: 'PENDING' };
        world.trades.push(trade);
        written(trade.uuid);
        push(world, t, trade.recipient, 'TradeProposed', { trade_uuid: trade.uuid, initiator_uuid: world.players[who].uuid, offered_pokemon: trade.offered, requested_pokemon: trade.requested });
        return reply(201, tradeJson(world, trade));
      });
    case 'trade':
    case 'accept':
    case 'cancel': {
      const trade = world.trades.find((x) => x.uuid === uuid);
      if (!check(t, 'exists', !!trade)) return fail(404, 'ERROR_TRADE_NOT_FOUND', { uuid });
      if (id === 'trade') return reply(200, tradeJson(world, trade!));
      if (id === 'accept' && !check(t, 'recipient', trade!.recipient === who)) return refused();
      if (!check(t, 'pending', trade!.status === 'PENDING')) return fail(409, 'ERROR_TRADE_INVALID_STATE', { uuid, status: trade!.status });
      if (id === 'accept') {
        const offered = find(world, trade!.offered);
        const requested = find(world, trade!.requested);
        if (!check(t, 'owner', offered?.owner === trade!.initiator && requested?.owner === trade!.recipient)) {
          // The cancellation is committed even though the call fails (noRollbackFor).
          trade!.status = 'CANCELLED';
          written(trade!.uuid);
          return reply(409, { error_code: 'ERROR_TRADE_OWNERSHIP_CHANGED', details: { uuid } });
        }
        for (const [p, to] of [[offered!, trade!.recipient], [requested!, trade!.initiator]] as const) {
          const slot = firstFreeSlot(world, to)!;
          Object.assign(p, { owner: to, teamSlot: null, ...slot });
          t.rows.push(p.uuid);
        }
      }
      trade!.status = id === 'accept' ? 'COMPLETED' : 'CANCELLED';
      written(trade!.uuid);
      for (const to of [trade!.initiator, trade!.recipient]) push(world, t, to, id === 'accept' ? 'TradeAccepted' : 'TradeCancelled', { trade_uuid: trade!.uuid });
      return reply(200, tradeJson(world, trade!));
    }
  }
}
