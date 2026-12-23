import { freeTeamSlot } from './rules';
import type { Creature } from './data';

/**
 * The live trade as the backend decides it. The client never changes this state by itself: it sends a message and
 * shows what comes back.
 */
export type Side = 'own' | 'partner';
export type Session = {
  offers: Record<Side, string | null>;
  ready: Record<Side, boolean>;
  phase: 'active' | 'completed' | 'cancelled';
};
export type Message = { type: 'TradeSelectOffer'; pokemon: string } | { type: 'TradeSetReady'; ready: boolean } | { type: 'TradeLeave' };
export type Reply = { session: Session; event: 'TradeSessionUpdate' | 'TradeSessionCompleted' | 'TradeSessionCancelled' | 'TradeSessionError'; error?: string };

export const openSession = (): Session => ({ offers: { own: null, partner: null }, ready: { own: false, partner: false }, phase: 'active' });

export function handle(session: Session, teams: Record<Side, readonly Creature[]>, from: Side, message: Message): Reply {
  const refuse = (error: string): Reply => ({ session, event: 'TradeSessionError', error });
  if (session.phase !== 'active') return refuse('ERROR_TRADE_NOT_IN_SESSION');
  if (message.type === 'TradeLeave') return { session: { ...session, phase: 'cancelled' }, event: 'TradeSessionCancelled' };
  if (message.type === 'TradeSelectOffer') {
    if (!teams[from].some((c) => c.uuid === message.pokemon && 'team' in c.place)) return refuse('ERROR_TRADE_OFFER_NOT_IN_TEAM');
    // Any change of offer, on either side, withdraws both agreements.
    return { session: { ...session, offers: { ...session.offers, [from]: message.pokemon }, ready: { own: false, partner: false } }, event: 'TradeSessionUpdate' };
  }
  if (!session.offers.own || !session.offers.partner) return refuse('ERROR_TRADE_OFFERS_INCOMPLETE');
  const ready = { ...session.ready, [from]: message.ready };
  const both = ready.own && ready.partner;
  return { session: { ...session, ready, phase: both ? 'completed' : 'active' }, event: both ? 'TradeSessionCompleted' : 'TradeSessionUpdate' };
}

/** Atomic swap: each received creature takes the team slot of the one given. */
export function exchange(own: readonly Creature[], partner: readonly Creature[], session: Session) {
  const given = own.find((c) => c.uuid === session.offers.own)!;
  const received = partner.find((c) => c.uuid === session.offers.partner)!;
  const place = given.place;
  return {
    own: own.map((c) => (c === given ? { ...received, place } : c)),
    partner: partner.map((c) => (c === received ? { ...given, place: received.place ?? freeTeamSlot(partner)! } : c)),
    given,
    received,
  };
}
