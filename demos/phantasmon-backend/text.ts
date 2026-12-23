import type { Rule, Link } from './server';

interface Text {
  intro: string;
  cases: string;
  caseDouble: string;
  caseCut: string;
  caseForbidden: string;
  caseMoved: string;
  reset: string;
  server: string;
  serverShort: string;
  client: string;
  link: Record<Link, string>;
  laneCut: string;
  laneClosed: string;
  lost: string;
  level: string;
  team: string;
  myGhost: string;
  theirGhost(name: string): string;
  sendOut: string;
  recall: string;
  invite: string;
  invited: string;
  invites(name: string): string;
  accept: string;
  decline: string;
  tradeWith(name: string): string;
  offer: string;
  offered: string;
  noOffer: string;
  isReady(name: string): string;
  notReady(name: string): string;
  ready: string;
  unready: string;
  leave: string;
  cut: string;
  restore: string;
  close: string;
  connect: string;
  noSession: string;
  notices: Record<string, string>;
  rules: string;
  noRule: string;
  rule: Record<Rule, string>;
  yes: string;
  no: string;
  memory: string;
  presence: string;
  here: string;
  gone: string;
  ghost: string;
  offerRow: string;
  readyRow: string;
  sessionOpen(id: string): string;
  noTrade: string;
  expiry(seconds: number, speed: number): string;
  commit(rows: number): string;
  rollback: string;
  noTx: string;
  tabs: { db: string; log: string; api: string };
  noRow: string;
  routes: string;
  as: string;
  foreign: string;
  send: string;
  request: string;
  response: string;
  waiting: string;
  apiNote(count: number): string;
  swapped: string;
  saidCut(name: string): string;
  saidReplaced(name: string): string;
  saidBack(name: string): string;
  saidClosed(name: string): string;
  saidExpired(name: string): string;
  saidDouble: string;
  saidDoubleDone: string;
  saidForbidden: string;
  saidMoved: string;
  saidMovedDone: string;
}

export const TEXT: Record<'fr' | 'en', Text> = {
  fr: {
    intro: 'Un échange est en cours et Brume est prêt. Cliquez «\u00a0Je suis prêt\u00a0» chez Aster et suivez les messages.',
    cases: 'Cas difficiles',
    caseDouble: 'Double validation',
    caseCut: 'Coupure réseau',
    caseForbidden: 'Action interdite',
    caseMoved: 'Équipe modifiée',
    reset: 'Recommencer',
    server: 'Backend Spring Boot', serverShort: 'serveur', client: 'Client de',
    link: { up: 'connecté', cut: 'réseau coupé', closed: 'déconnecté' },
    laneCut: 'liaison coupée', laneClosed: 'aucune connexion', lost: 'perdu',
    level: 'niveau', team: 'Équipe de Ghost', myGhost: 'Ghost sorti', theirGhost: (n) => `Ghost de ${n}`,
    sendOut: 'Sortir', recall: 'Rappeler', invite: 'Proposer un échange', invited: 'Invitation envoyée', invites: (n) => `${n} propose un échange`,
    accept: 'Accepter', decline: 'Refuser', tradeWith: (n) => `Échange avec ${n}`, offer: 'Offrir', offered: 'Offert', noOffer: 'Pas encore d’offre',
    isReady: (n) => `${n} est prêt`, notReady: (n) => `${n} n’est pas prêt`, ready: 'Je suis prêt', unready: 'Retirer mon accord', leave: 'Quitter',
    cut: 'Couper le réseau', restore: 'Rétablir le réseau', close: 'Se déconnecter', connect: 'Se connecter',
    noSession: 'Aucune session WebSocket. Le serveur ne garde rien en mémoire pour ce client.',
    notices: {
      COMPLETED: 'Échange terminé.', DECLINED: 'Invitation refusée.', PARTNER_LEFT: 'L’autre a quitté l’échange.', PARTNER_DISCONNECTED: 'L’autre s’est déconnecté.',
      ERROR_OWNERSHIP_MISMATCH: 'Cette créature appartient à un autre joueur.', ERROR_TRADE_OFFER_NOT_IN_TEAM: 'La créature offerte n’est plus dans l’équipe.',
      ERROR_TRADE_OFFERS_INCOMPLETE: 'Il manque une offre.', ERROR_TRADE_NOT_IN_SESSION: 'Aucun échange en cours.', ERROR_TRADE_PARTNER_UNAVAILABLE: 'L’autre joueur n’est pas connecté.',
      ERROR_TRADE_INVITE_NOT_FOUND: 'Invitation introuvable ou expirée.', ERROR_TRADE_ALREADY_IN_SESSION: 'Un échange est déjà en cours.',
      ERROR_TRADE_OWNERSHIP_CHANGED: 'Le propriétaire a changé entre-temps.', ERROR_POKEMON_NOT_FOUND: 'Créature introuvable.',
      TradeProposed: 'Proposition d’échange différé reçue.', TradeAccepted: 'Échange différé accepté.', TradeCancelled: 'Échange différé annulé.',
    },
    rules: 'Contrôles du dernier message', noRule: 'Aucune règle à vérifier.',
    rule: {
      connected: 'L’autre joueur est connecté', self: 'Pas avec soi-même', free: 'Aucun échange déjà ouvert', invite: 'Invitation valide (moins de 60 s)',
      session: 'Une session d’échange existe', exists: 'La ligne existe en base', owner: 'Elle appartient à l’auteur', team: 'Elle est dans l’équipe active',
      offers: 'Les deux offres sont faites', pending: 'L’échange est encore PENDING', recipient: 'Le bon destinataire', noPending: 'Pas engagée dans un échange',
      key: 'request_uuid rejoué par le même joueur', slot: 'Emplacement libre',
    },
    yes: 'oui', no: 'non', memory: 'En mémoire (perdu au redémarrage)', presence: 'Présence', here: 'oui', gone: '—', ghost: 'Ghost', offerRow: 'Offre', readyRow: 'Prêt',
    sessionOpen: (id) => `Session d’échange ${id}`, noTrade: 'Aucun échange en mémoire.',
    expiry: (n, speed) => `plus de heartbeat, expiration dans ${n} s (temps ×${speed})`,
    commit: (n) => `Transaction validée, ${n} ligne${n > 1 ? 's' : ''} écrite${n > 1 ? 's' : ''}`, rollback: 'Transaction annulée, rien n’est écrit', noTx: 'Aucune écriture en base',
    tabs: { db: 'Base de données', log: 'Messages', api: 'Explorateur d’API' },
    noRow: 'aucune ligne', routes: 'Routes REST', as: 'Envoyer en tant que', foreign: 'Viser les données de l’autre', send: 'Envoyer', request: 'Requête', response: 'Réponse',
    waiting: 'La réponse s’affiche ici.',
    apiNote: (n) => `${n} des routes du backend, simulées dans le navigateur. Rejouer un POST avec le même request_uuid renvoie la première réponse.`,
    swapped: 'Les deux offres ont changé de propriétaire dans une seule transaction.',
    saidCut: (n) => `Le réseau de ${n} est coupé et le serveur ne le sait pas encore. Jouez chez l’autre, rétablissez, ou attendez l’expiration.`,
    saidReplaced: (n) => `Nouvelle connexion de ${n} avant l’expiration : elle remplace l’ancienne, présence et échange continuent. Les messages perdus ne sont pas renvoyés.`,
    saidBack: (n) => `Nouvelle session pour ${n} : l’équipe est relue en base. L’échange en mémoire n’est pas repris.`,
    saidClosed: (n) => `${n} s’est déconnecté : présence retirée, échange annulé, base inchangée.`,
    saidExpired: (n) => `Plus de heartbeat de ${n} : le balayage retire sa présence et annule l’échange. La base reste telle quelle.`,
    saidDouble: 'Les deux joueurs valident au même instant, et Aster clique deux fois. Le serveur traite les messages un par un.',
    saidDoubleDone: 'Une seule transaction. Le clic en double ne trouve plus de session : ERROR_TRADE_NOT_IN_SESSION.',
    saidForbidden: 'Un client modifié offre la créature de Brume. Le serveur relit le propriétaire en base et refuse.',
    saidMoved: 'Aster range la créature offerte dans son PC par REST, puis valide.',
    saidMovedDone: 'La vérification finale relit la base : échange annulé, rien n’est écrit.',
  },
  en: {
    intro: 'A trade is in progress and Brume is ready. Click “I’m ready” on Aster’s side and follow the messages.',
    cases: 'Hard cases',
    caseDouble: 'Double confirmation',
    caseCut: 'Network cut',
    caseForbidden: 'Forbidden action',
    caseMoved: 'Team changed',
    reset: 'Start over',
    server: 'Spring Boot backend', serverShort: 'server', client: 'Client of',
    link: { up: 'connected', cut: 'network cut', closed: 'disconnected' },
    laneCut: 'link cut', laneClosed: 'no connection', lost: 'lost',
    level: 'level', team: 'Ghost team', myGhost: 'Ghost out', theirGhost: (n) => `${n}’s Ghost`,
    sendOut: 'Send out', recall: 'Recall', invite: 'Offer a trade', invited: 'Invitation sent', invites: (n) => `${n} offers a trade`,
    accept: 'Accept', decline: 'Decline', tradeWith: (n) => `Trade with ${n}`, offer: 'Offer', offered: 'Offered', noOffer: 'No offer yet',
    isReady: (n) => `${n} is ready`, notReady: (n) => `${n} is not ready`, ready: 'I’m ready', unready: 'Withdraw', leave: 'Leave',
    cut: 'Cut the network', restore: 'Restore the network', close: 'Disconnect', connect: 'Connect',
    noSession: 'No WebSocket session. The server keeps nothing in memory for this client.',
    notices: {
      COMPLETED: 'Trade completed.', DECLINED: 'Invitation declined.', PARTNER_LEFT: 'The other player left the trade.', PARTNER_DISCONNECTED: 'The other player disconnected.',
      ERROR_OWNERSHIP_MISMATCH: 'That creature belongs to another player.', ERROR_TRADE_OFFER_NOT_IN_TEAM: 'The offered creature is no longer in the team.',
      ERROR_TRADE_OFFERS_INCOMPLETE: 'An offer is missing.', ERROR_TRADE_NOT_IN_SESSION: 'No trade in progress.', ERROR_TRADE_PARTNER_UNAVAILABLE: 'The other player is not connected.',
      ERROR_TRADE_INVITE_NOT_FOUND: 'Invitation not found or expired.', ERROR_TRADE_ALREADY_IN_SESSION: 'A trade is already in progress.',
      ERROR_TRADE_OWNERSHIP_CHANGED: 'The owner changed in the meantime.', ERROR_POKEMON_NOT_FOUND: 'Creature not found.',
      TradeProposed: 'Deferred trade proposal received.', TradeAccepted: 'Deferred trade accepted.', TradeCancelled: 'Deferred trade cancelled.',
    },
    rules: 'Checks on the last message', noRule: 'No rule to check.',
    rule: {
      connected: 'The other player is connected', self: 'Not with oneself', free: 'No trade already open', invite: 'Invitation valid (under 60 s)',
      session: 'A trade session exists', exists: 'The row exists in the database', owner: 'It belongs to the sender', team: 'It is in the active team',
      offers: 'Both offers are made', pending: 'The trade is still PENDING', recipient: 'The right recipient', noPending: 'Not engaged in a trade',
      key: 'request_uuid replayed by the same player', slot: 'Free slot',
    },
    yes: 'yes', no: 'no', memory: 'In memory (lost on restart)', presence: 'Presence', here: 'yes', gone: '—', ghost: 'Ghost', offerRow: 'Offer', readyRow: 'Ready',
    sessionOpen: (id) => `Trade session ${id}`, noTrade: 'No trade in memory.',
    expiry: (n, speed) => `no heartbeat, expires in ${n} s (time ×${speed})`,
    commit: (n) => `Transaction committed, ${n} row${n > 1 ? 's' : ''} written`, rollback: 'Transaction rolled back, nothing written', noTx: 'No database write',
    tabs: { db: 'Database', log: 'Messages', api: 'API explorer' },
    noRow: 'no row', routes: 'REST routes', as: 'Send as', foreign: 'Aim at the other player’s data', send: 'Send', request: 'Request', response: 'Response',
    waiting: 'The response shows up here.',
    apiNote: (n) => `${n} of the backend’s routes, simulated in the browser. Replaying a POST with the same request_uuid returns the first response.`,
    swapped: 'Both offers changed owner in a single transaction.',
    saidCut: (n) => `${n}’s network is cut and the server does not know yet. Play on the other side, restore it, or wait for the expiry.`,
    saidReplaced: (n) => `${n} reconnected before the expiry: the new connection replaces the old one, presence and trade carry on. Lost messages are not sent again.`,
    saidBack: (n) => `New session for ${n}: the team is read again from the database. The in-memory trade is not resumed.`,
    saidClosed: (n) => `${n} disconnected: presence removed, trade cancelled, database unchanged.`,
    saidExpired: (n) => `No more heartbeat from ${n}: the sweeper removes the presence and cancels the trade. The database stays as it was.`,
    saidDouble: 'Both players confirm at the same instant, and Aster double-clicks. The server treats the messages one at a time.',
    saidDoubleDone: 'A single transaction. The double click finds no session any more: ERROR_TRADE_NOT_IN_SESSION.',
    saidForbidden: 'A modified client offers Brume’s creature. The server reads the owner from the database and refuses.',
    saidMoved: 'Aster puts the offered creature away in the PC over REST, then confirms.',
    saidMovedDone: 'The final check reads the database again: trade cancelled, nothing written.',
  },
};
