const NB = '\u00a0';

export const TEXT = {
  fr: {
    server: 'serveur', serverOutput: 'Affichage du serveur', listening: `écoute sur le port 12800`, stopped: 'arrêté', restart: 'Relancer le serveur', restarted: 'Serveur relancé',
    wire: 'Sur le fil', polls: 'Montrer les demandes de carte', total: (n: number) => `${n.toLocaleString('fr-FR')} octets`, octets: 'o', fin: 'fermeture', finDetail: 'connexion fermée',
    open: 'Ouvrir un client', client: (n: number) => `client ${n}`, close: (n: number) => `× Fermer le client ${n}`, output: (n: number) => `Affichage du client ${n}`,
    message: (n: number) => `Message du client ${n}`, send: 'Envoyer',
    buffer: `Pas encore lu${NB}:`, empty: 'rien',
    waiting: `recv() attend la réponse.`,
    silent: `recv() attend${NB}: le serveur ne répond rien à un texte sans «${NB}/${NB}».`,
    stale: `recv() a rendu ce qui attendait déjà. La réponse à cette commande sera lue la fois suivante.`,
    left: 'Le programme est terminé.', crashed: 'Le client s’est arrêté sur une erreur.', cut: 'Le serveur a fermé la connexion.',
    listener: `Demande la carte toutes les 0,5 s et la dessine. Vert${NB}: Grass, noir${NB}: Void.`,
    frozen: 'Connexion perdue, la fenêtre reste sur la dernière carte.', again: 'Relancer la fenêtre',
    grid: (g: number, n: number) => `Carte : ${g} cases Grass sur ${n}`,
  },
  en: {
    server: 'server', serverOutput: 'Server output', listening: 'listening on port 12800', stopped: 'stopped', restart: 'Restart the server', restarted: 'Server restarted',
    wire: 'On the wire', polls: 'Show map requests', total: (n: number) => `${n.toLocaleString('en-GB')} bytes`, octets: 'B', fin: 'close', finDetail: 'connection closed',
    open: 'Open a client', client: (n: number) => `client ${n}`, close: (n: number) => `× Close client ${n}`, output: (n: number) => `Output of client ${n}`,
    message: (n: number) => `Message from client ${n}`, send: 'Send',
    buffer: 'Not read yet:', empty: 'nothing',
    waiting: 'recv() is waiting for the answer.',
    silent: 'recv() is waiting: the server answers nothing to a text without “/”.',
    stale: 'recv() returned what was already there. The answer to this command will be read next time.',
    left: 'The program has ended.', crashed: 'The client stopped on an error.', cut: 'The server closed the connection.',
    listener: 'Asks for the map every 0.5 s and draws it. Green: Grass, black: Void.',
    frozen: 'Connection lost, the window stays on the last map.', again: 'Run the window again',
    grid: (g: number, n: number) => `Map: ${g} Grass cells out of ${n}`,
  },
};
