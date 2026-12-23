---
tagline: Le serveur qui garde vraies les créatures partagées entre joueurs
short: >-
  Un backend Spring Boot et PostgreSQL pour un mod Minecraft : créatures, présence, échanges et combats en direct par REST
  et WebSocket. Chaque règle sensible est revérifiée côté serveur, jamais confiée au client.
---
## Le problème

Phantasmon ajoute au mod Cobblemon des créatures « Ghost » que les joueurs créent, montrent et s'échangent, sur n'importe
quel serveur. Le client est un mod, donc modifiable : il ne peut pas être la source de vérité. Le backend l'est, et ne
dépend ni de Minecraft ni d'un serveur de jeu.

## Comment ça marche

Le joueur prouve sa session Mojang à partir d'un défi à usage unique, puis reçoit un JWT et un jeton de renouvellement. Le
REST gère les créatures, le PC et l'historique. Une connexion WebSocket par joueur porte la présence, les Ghost, les
échanges et les combats.

Un échange en direct vit en mémoire tant qu'il se négocie. Quand les deux joueurs sont prêts, une seule transaction relit
les propriétaires et les équipes en base, échange les deux créatures et enregistre la ligne. Au moindre écart, rien n'est
écrit.

## Les choix techniques

- Un verrou unique protège les sessions d'échange : il y en a peu à la fois, la simplicité l'emporte.
- Les POST sensibles sont idempotents : la clé est réservée en base avant l'action, dans la même transaction.
- Une présence sans heartbeat depuis 30 secondes est retirée ; une nouvelle connexion remplace l'ancienne sans rompre
  l'échange.
- PostgreSQL avec des colonnes typées et du JSONB, 23 migrations Flyway, tests sur une vraie base avec Testcontainers.

Le dépôt compte environ 18 000 lignes de Java, près de 60 routes REST et 260 tests.

## Dans la démo

- Cliquez « Je suis prêt » chez Aster : les messages vont au serveur, la base change, les deux clients sont prévenus.
- Essayez les cas difficiles : double validation, coupure réseau, offre d'une créature qui n'est pas la sienne.
- Coupez un client, puis rétablissez avant ou après l'expiration.
- Ouvrez la base, le journal des messages et l'explorateur d'API.

La démo rejoue les règles dans le navigateur. Les joueurs et les créatures sont inventés.

## Ce que j'en retire

La difficulté est moins dans les routes que dans les moments intermédiaires : un client qui disparaît, deux messages
arrivés ensemble, une équipe modifiée pendant une négociation. Relire la base au dernier moment règle la plupart de ces cas.
