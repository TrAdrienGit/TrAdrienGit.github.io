---
tagline: La base d'un mod pour organiser des tournois sur un serveur Minecraft
short: >-
  Un début de mod Fabric : le modèle d'un tournoi et de ses joueurs, les états par lesquels il passe et un service qui
  les gère, avec ses premiers tests. Les matchs et les arbres ne sont pas encore écrits.
---
## Le projet

Un petit projet, resté à ses fondations. Il pose ce qu'un tournoi doit savoir avant qu'un match existe : un nom, un
identifiant, un état et une liste de joueurs.

## Comment c'est fait

- Un modèle en Java (`Tournament`, `TournamentPlayer`) et six états, de `CREATED` à `FINISHED` ou `CANCELLED`.
- Un service unique, `TournamentService`, qui crée, liste, inscrit et change l'état. Les tournois restent en mémoire.
- Deux tests JUnit et une construction automatique sur GitHub.

Il n'y a ni commande en jeu, ni interface, ni sauvegarde. L'inscription n'est acceptée que dans l'état `CREATED`, et un
changement d'état n'est pas contrôlé : ce sont les deux premiers points à reprendre.

## Dans la démo

La démo reprend le service tel quel, avec ses messages d'erreur.

- Inscrire des joueurs, puis passer en « Inscriptions ouvertes » et essayer encore.
- Inscrire deux fois la même personne et lire la réponse du service.
- Créer un autre tournoi et rejouer les deux tests du dépôt.
