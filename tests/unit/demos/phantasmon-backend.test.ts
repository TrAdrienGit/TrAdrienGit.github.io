import { describe, expect, it } from 'vitest';
import { prepare, rest, ROUTES, type RouteId } from '../../../demos/phantasmon-backend/api';
import { openingScene } from '../../../demos/phantasmon-backend/client';
import { connect, createWorld, cut, disconnect, expiresIn, find, send, team, tick, INVITE_TTL, type Trace, type Who, type World } from '../../../demos/phantasmon-backend/server';

const scene = () => {
  const world = createWorld();
  return { world, ...openingScene(world) };
};
const ready = (world: World, who: Who) => send(world, who, { type: 'TradeSetReady', data: { ready: true } });
const offer = (world: World, who: Who, uuid: string) => send(world, who, { type: 'TradeSelectOffer', data: { pokemon_uuid: uuid } });
const types = (t: Trace, to: Who) => t.out.filter((d) => d.to === to).map((d) => d.message.type);
const errorOf = (t: Trace) => t.out.find((d) => d.message.data.error_code)?.message.data.error_code;
const call = (world: World, who: Who, id: RouteId, foreign = false) => rest(world, who, id, prepare(world, who, id, foreign));
const code = (body: unknown) => (body as { error_code: string }).error_code;

describe('Phantasmon-Backend demo, live trade', () => {
  it('opens on a trade that one click completes', () => {
    const { world, views } = scene();
    expect(world.session!.ready).toEqual({ a: false, b: true });
    expect(views.a.trade).toMatchObject({ partnerReady: true, ownReady: false });
    expect(views.b.ghosts.partner).not.toBeNull();
  });

  it('swaps owners and exact team slots in one transaction', () => {
    const { world } = scene();
    const offered = find(world, world.session!.offers.a)!;
    const requested = find(world, world.session!.offers.b)!;
    const slots = [offered.teamSlot, requested.teamSlot];
    const t = ready(world, 'a');
    expect(t.tx).toBe('commit');
    expect([offered.owner, requested.owner]).toEqual(['b', 'a']);
    expect([requested.teamSlot, offered.teamSlot]).toEqual(slots);
    expect(world.trades).toMatchObject([{ status: 'COMPLETED' }]);
    expect(types(t, 'a')).toContain('TradeSessionCompleted');
    expect(world.session).toBeNull();
  });

  it('completes only once when both confirm together and one double-clicks', () => {
    const { world } = scene();
    world.session!.ready.b = false;
    const results = (['a', 'b', 'a'] as Who[]).map((who) => ready(world, who));
    expect(results.map((r) => r.tx)).toEqual([null, 'commit', null]);
    expect(errorOf(results[2])).toBe('ERROR_TRADE_NOT_IN_SESSION');
    expect(world.trades).toHaveLength(1);
  });

  it('cancels both ready flags when an offer changes', () => {
    const { world } = scene();
    offer(world, 'a', team(world, 'a')[1].uuid);
    expect(world.session!.ready).toEqual({ a: false, b: false });
  });

  it('refuses the partner’s creature, a boxed one, and a ready without both offers', () => {
    const { world } = scene();
    expect(errorOf(offer(world, 'a', team(world, 'b')[0].uuid))).toBe('ERROR_OWNERSHIP_MISMATCH');
    const boxed = world.pokemon.find((p) => p.owner === 'a' && p.boxId !== null)!;
    expect(errorOf(offer(world, 'a', boxed.uuid))).toBe('ERROR_TRADE_OFFER_NOT_IN_TEAM');
    world.session!.offers.a = null;
    expect(errorOf(ready(world, 'a'))).toBe('ERROR_TRADE_OFFERS_INCOMPLETE');
    expect(world.trades).toHaveLength(0);
  });

  it('writes nothing when the offered creature left the team meanwhile', () => {
    const { world } = scene();
    const request = prepare(world, 'a', 'patch');
    request.path = `/pokemon/${world.session!.offers.a}`;
    expect(rest(world, 'a', 'patch', request).status).toBe(200);
    const before = structuredClone(world.pokemon);
    const t = ready(world, 'a');
    expect(t.tx).toBe('rollback');
    expect(t.out.find((d) => d.message.type === 'TradeSessionCancelled')!.message.data.reason).toBe('ERROR_TRADE_OFFER_NOT_IN_TEAM');
    expect(world.pokemon).toEqual(before);
    expect(world.trades).toHaveLength(0);
  });

  it('expires an invitation after 60 seconds', () => {
    const world = createWorld();
    send(world, 'a', { type: 'TradeInvite', data: { target_uuid: world.players.b.uuid } });
    tick(world, INVITE_TTL + 1000);
    const t = send(world, 'b', { type: 'TradeInviteResponse', data: { invite_uuid: world.invites[0].uuid, accept: true } });
    expect(errorOf(t)).toBe('ERROR_TRADE_INVITE_NOT_FOUND');
  });

  it('recalls a Ghost that was traded away', () => {
    const { world } = scene();
    offer(world, 'a', world.presence.a!.ghost!);
    ready(world, 'b');
    const t = ready(world, 'a');
    expect(types(t, 'b')).toContain('GhostEntityDespawn');
    expect(world.presence.a!.ghost).toBeNull();
  });
});

describe('Phantasmon-Backend demo, connections', () => {
  it('keeps presence and trade when a new connection replaces the old one, without resending lost messages', () => {
    const { world, views } = scene();
    cut(world, 'b');
    const t = ready(world, 'a');
    expect(t.out.filter((d) => d.to === 'b').every((d) => d.lost)).toBe(true);
    expect(t.tx).toBe('commit');
    expect(views.b.trade).not.toBeNull();
    expect(connect(world, 'b')).toBe('replaced');
  });

  it('carries an unfinished trade over an early reconnection', () => {
    const { world } = scene();
    cut(world, 'b');
    tick(world, 10_000);
    expect(connect(world, 'b')).toBe('replaced');
    expect(ready(world, 'a').tx).toBe('commit');
  });

  it('drops a silent player at the first sweep after 30 seconds, and does not resume the trade', () => {
    const { world } = scene();
    cut(world, 'b');
    expect(expiresIn(world, 'b')).toBe(40);
    expect(tick(world, 30_000)).toHaveLength(0);
    const [expired] = tick(world, 10_000);
    expect(expired.who).toBe('b');
    expect(expired.trace.out.find((d) => d.to === 'a' && d.message.type === 'TradeSessionCancelled')!.message.data.reason).toBe('PARTNER_DISCONNECTED');
    expect(world.presence.b).toBeUndefined();
    expect(connect(world, 'b')).toBe('new');
    expect(world.session).toBeNull();
    expect(errorOf(ready(world, 'b'))).toBe('ERROR_TRADE_NOT_IN_SESSION');
  });

  it('cleans up on a clean disconnection and catches the Ghosts up on the way back', () => {
    const { world } = scene();
    disconnect(world, 'b');
    expect(world.session).toBeNull();
    connect(world, 'b');
    const t = send(world, 'b', { type: 'JoinServerGroup', data: {} });
    expect(types(t, 'b')).toEqual(['GhostEntitySpawn']);
  });
});

describe('Phantasmon-Backend demo, REST', () => {
  it('answers every listed route', () => {
    const { world } = scene();
    for (const route of ROUTES) expect(call(world, 'a', route.id).status, route.id).toBeGreaterThanOrEqual(200);
  });

  it('refuses another player’s data', () => {
    const { world } = scene();
    for (const id of ['list', 'pc', 'history', 'patch', 'clone', 'delete'] as RouteId[]) {
      expect(call(world, 'a', id, true).status, id).toBe(403);
    }
  });

  it('creates once for a replayed request_uuid', () => {
    const { world } = scene();
    const count = world.pokemon.length;
    const first = call(world, 'a', 'create');
    const again = call(world, 'a', 'create');
    expect(again.body).toEqual(first.body);
    expect(world.pokemon).toHaveLength(count + 1);
    expect(rest(world, 'b', 'create', prepare(world, 'a', 'create')).status).toBe(409);
  });

  it('protects a creature engaged in a pending trade and lets only the recipient accept', () => {
    const { world } = scene();
    const proposed = call(world, 'a', 'propose');
    expect(proposed.status).toBe(201);
    const engaged = world.trades[0].offered;
    const removal = prepare(world, 'a', 'delete');
    removal.path = `/pokemon/${engaged}`;
    expect(code(rest(world, 'a', 'delete', removal).body)).toBe('ERROR_POKEMON_IN_PENDING_TRADE');
    expect(call(world, 'a', 'accept').status).toBe(403);
    expect(call(world, 'b', 'accept').status).toBe(200);
    expect(find(world, engaged)).toMatchObject({ owner: 'b', teamSlot: null, boxId: 1 });
    expect(code(call(world, 'b', 'accept').body)).toBe('ERROR_TRADE_INVALID_STATE');
  });
});
