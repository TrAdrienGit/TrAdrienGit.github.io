/** What one client knows: only what the messages it received told it. It can be stale, the database cannot. */
import { send, team, type Message, type Who, type World } from './server';

export interface TradeScreen {
  ownOffer: string | null;
  partnerOffer: string | null;
  ownReady: boolean;
  partnerReady: boolean;
  partnerTeam: string[];
}
export interface View {
  team: string[];
  trade: TradeScreen | null;
  invite: { uuid: string } | null;
  invited: boolean;
  ghosts: { own: string | null; partner: string | null };
  /** Last refusal or ending the client was told about. */
  notice: string | null;
}

export const newView = (world: World, who: Who): View => ({
  team: team(world, who).map((p) => p.uuid),
  trade: null,
  invite: null,
  invited: false,
  ghosts: { own: null, partner: null },
  notice: null,
});

const uuids = (list: unknown) => (list as { uuid: string }[]).map((p) => p.uuid);

export function receive(view: View, world: World, who: Who, { type, data }: Message) {
  const mine = data.player_uuid === world.players[who].uuid;
  switch (type) {
    case 'TradeInviteReceived':
      view.invite = { uuid: String(data.invite_uuid) };
      view.notice = null;
      break;
    case 'TradeInviteSent':
      view.invited = true;
      view.notice = null;
      break;
    case 'TradeInviteDeclined':
      view.invited = false;
      view.notice = 'DECLINED';
      break;
    case 'TradeSessionStarted':
      view.team = uuids(data.own_team);
      view.trade = { ownOffer: null, partnerOffer: null, ownReady: false, partnerReady: false, partnerTeam: uuids(data.partner_team) };
      view.invite = null;
      view.invited = false;
      view.notice = null;
      break;
    case 'TradeSessionUpdate':
      if (view.trade) {
        view.trade.ownOffer = data.own_offer as string | null;
        view.trade.partnerOffer = data.partner_offer as string | null;
        view.trade.ownReady = data.own_ready === true;
        view.trade.partnerReady = data.partner_ready === true;
        view.notice = null;
      }
      break;
    case 'TradeSessionCompleted':
      view.team = view.team.map((uuid) => (uuid === data.given_pokemon ? String(data.received_pokemon) : uuid));
      view.trade = null;
      view.notice = 'COMPLETED';
      break;
    case 'TradeSessionCancelled':
      view.trade = null;
      view.notice = String(data.reason);
      break;
    case 'TradeSessionError':
    case 'Error':
      view.notice = String(data.error_code);
      break;
    case 'TradeProposed':
    case 'TradeAccepted':
    case 'TradeCancelled':
      view.notice = type;
      break;
    case 'GhostEntitySpawn':
      view.ghosts[mine ? 'own' : 'partner'] = String(data.pokemon_uuid);
      break;
    case 'GhostEntityDespawn':
      view.ghosts[mine ? 'own' : 'partner'] = null;
      break;
  }
}

/**
 * The scene at opening: a live trade in progress, both offers made, one player already ready. It is reached by
 * playing the real messages, so the first click of the visitor completes the swap.
 */
export function openingScene(world: World) {
  const views = { a: newView(world, 'a'), b: newView(world, 'b') };
  const log: { from: Who; message: Message }[] = [];
  const play = (who: Who, type: string, data: Record<string, unknown>) => {
    const { out } = send(world, who, { type, data });
    log.push({ from: who, message: { type, data } });
    for (const d of out) receive(views[d.to], world, d.to, d.message);
    return out;
  };
  play('a', 'SendOutGhost', { pokemon_uuid: views.a.team[1] });
  play('b', 'TradeInvite', { target_uuid: world.players.a.uuid });
  play('a', 'TradeInviteResponse', { invite_uuid: views.a.invite!.uuid, accept: true });
  play('a', 'TradeSelectOffer', { pokemon_uuid: views.a.team[0] });
  play('b', 'TradeSelectOffer', { pokemon_uuid: views.b.team[2] });
  const last = play('b', 'TradeSetReady', { ready: true });
  return { views, log, last };
}
