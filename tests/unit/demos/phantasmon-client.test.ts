import { describe, expect, it } from 'vitest';
import { SHAPES } from '../../../demos/phantasmon-client/creatures';
import { abilities, moves, SPECIES, spread, storage } from '../../../demos/phantasmon-client/data';
import { at, freeBoxSlot, freeTeamSlot, hiddenPower, legality, matches, move, swapRow } from '../../../demos/phantasmon-client/rules';
import { exportTeam, parseTeam } from '../../../demos/phantasmon-client/showdown';
import { SAMPLE } from '../../../demos/phantasmon-client/import';
import { exchange, handle, openSession, type Message, type Side } from '../../../demos/phantasmon-client/trade';

const list = storage();
const one = list[0];

describe('Phantasmon-Client demo', () => {
  it('draws every species and only refers to known moves and abilities', () => {
    for (const s of SPECIES) {
      expect(SHAPES[s.id]).toBeDefined();
      expect(s.moves.every((m) => moves.has(m))).toBe(true);
      expect(s.abilities.every((a) => abilities.has(a))).toBe(true);
    }
  });

  it('starts with a full team, legal creatures and no shared slot', () => {
    expect(list.filter((c) => 'team' in c.place)).toHaveLength(6);
    expect(list.every((c) => legality(c) === null)).toBe(true);
    expect(new Set(list.map((c) => JSON.stringify(c.place))).size).toBe(list.length);
  });

  it('derives Hidden Power from the IVs', () => {
    expect(hiddenPower(spread(31))).toBe('dark');
    expect(hiddenPower(spread(0))).toBe('fighting');
  });

  it('refuses what the backend refuses', () => {
    const c = { nickname: '', ivs: spread(31), evs: { ...spread(0), atk: 252, spe: 252, hp: 6 } };
    expect(legality(c)).toBeNull();
    expect(legality({ ...c, evs: { ...c.evs, hp: 7 } })?.code).toBe('ERROR_LEGALITY_EV_TOTAL_EXCEEDED');
    expect(legality({ ...c, evs: { ...spread(0), atk: 253 } })?.code).toBe('ERROR_LEGALITY_EV_OUT_OF_RANGE');
    expect(legality({ ...c, ivs: spread(32) })?.code).toBe('ERROR_LEGALITY_IV_OUT_OF_RANGE');
    expect(legality({ ...c, nickname: 'x'.repeat(21) })?.code).toBe('ERROR_LEGALITY_NICKNAME_TOO_LONG');
  });

  it('moves to an empty slot and swaps with an occupant', () => {
    const empty = freeBoxSlot(list)!;
    expect(move(list, one.uuid, empty).find((c) => c.uuid === one.uuid)!.place).toEqual(empty);
    const other = at(list, { box: 0, slot: 0 })!;
    const swapped = move(list, one.uuid, other.place);
    expect(at(swapped, { box: 0, slot: 0 })!.uuid).toBe(one.uuid);
    expect(at(swapped, { team: 1 })!.uuid).toBe(other.uuid);
    expect(freeTeamSlot(list)).toBeNull();
  });

  it('swaps a row of a team box with the team, column by column', () => {
    const result = swapRow(list, 1, 1);
    for (let column = 0; column < 6; column++) {
      expect(at(result.list, { team: column + 1 })!.uuid).toBe(at(list, { box: 1, slot: 6 + column })!.uuid);
      expect(at(result.list, { box: 1, slot: 6 + column })!.uuid).toBe(at(list, { team: column + 1 })!.uuid);
    }
    expect(result.moves).toHaveLength(6);
    expect(swapRow(list, 1, 4).moves).toHaveLength(6);
  });

  it('searches every word, without accents or case', () => {
    const c = { ...one, species: 'zappet', nickname: 'Éclair', teraType: '' as const };
    expect(matches(c, 'eclair ELECTRIK')).toBe(true);
    expect(matches(c, 'voltiflet spectre')).toBe(false);
  });

  it('reads Showdown text and writes it back', () => {
    const { drafts, errors } = parseTeam(SAMPLE);
    expect(errors).toEqual([]);
    expect(drafts.map((d) => d.species)).toEqual(['wispet', 'sporling']);
    expect(parseTeam(exportTeam(drafts)).drafts).toEqual(drafts);
  });

  it('reports what it cannot import', () => {
    expect(parseTeam('Nobody').errors[0].reason).toBe('species');
    expect(parseTeam('Wispet\nAbility: Kindle\n- Arc Jolt').errors.map((e) => e.reason)).toEqual(['ability', 'move']);
    expect(parseTeam('Wispet\nEVs: 252 HP / 252 Atk / 252 Def').errors[0].reason).toBe('legality');
  });

  it('withdraws both agreements when an offer changes, and swaps atomically when both are ready', () => {
    const teams = { own: list.filter((c) => 'team' in c.place), partner: [{ ...one, uuid: 'p1', place: { team: 1 } }, { ...one, uuid: 'p2', place: { team: 2 } }] };
    let session = openSession();
    const send = (from: Side, message: Message) => {
      const reply = handle(session, teams, from, message);
      session = reply.session;
      return reply;
    };
    expect(send('own', { type: 'TradeSetReady', ready: true }).error).toBe('ERROR_TRADE_OFFERS_INCOMPLETE');
    expect(send('own', { type: 'TradeSelectOffer', pokemon: 'p1' }).error).toBe('ERROR_TRADE_OFFER_NOT_IN_TEAM');
    send('own', { type: 'TradeSelectOffer', pokemon: teams.own[2].uuid });
    send('partner', { type: 'TradeSelectOffer', pokemon: 'p1' });
    send('own', { type: 'TradeSetReady', ready: true });
    send('partner', { type: 'TradeSelectOffer', pokemon: 'p2' });
    expect(session.ready).toEqual({ own: false, partner: false });
    send('partner', { type: 'TradeSetReady', ready: true });
    expect(send('own', { type: 'TradeSetReady', ready: true }).event).toBe('TradeSessionCompleted');
    const result = exchange(teams.own, teams.partner, session);
    expect(result.own.find((c) => c.uuid === 'p2')!.place).toEqual({ team: 3 });
    expect(result.partner.find((c) => c.uuid === teams.own[2].uuid)!.place).toEqual({ team: 2 });
  });
});
