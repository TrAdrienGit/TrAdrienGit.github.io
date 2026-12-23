---
tagline: Organiser des soirées de jeu sur un serveur Minecraft où aucun mod serveur n'est permis
short: >-
  Un add-on client et son module backend pour des événements communautaires : copies de zones en direct, tournois,
  dresseurs à défier et un jeu de trahison à neuf joueurs. Toute la logique vit côté backend, Minecraft ne fait
  qu'afficher.
---
## Le problème

Le serveur de la communauté n'accepte aucun mod. Impossible d'y ajouter une porte, un chronomètre ou un vote. Events
s'en passe : le mod de chaque joueur dessine ce que le jeu ajoute (faux blocs, objets cliquables, écrans), et un
serveur à part garde l'état et applique les règles.

## Ce qu'il fait

- Des hubs miroirs : une zone du serveur recopiée en direct dans le monde solo de l'organisateur.
- Des tournois en ronde suisse ou en double élimination.
- Des dresseurs non joueurs avec leur niveau d'IA, leur format et leur ambiance.
- Un jeu de trahison : des salles d'énigmes résolues à trois, puis un vote secret, s'allier ou trahir.

## Les choix techniques

- Le backend décide, le client affiche. Un vote, un rôle ou la solution d'une énigme ne part que vers les joueurs qui ont
  le droit de le voir.
- Les règles sont des fonctions pures, à part du reste. Chaque tirage part d'une graine : la même graine redonne la même
  partie, ce qui rend les tests possibles.
- Le module serveur se branche sur le backend de Phantasmon sans le modifier.

Le dépôt compte environ 87 000 lignes de Java et 576 méthodes de test. Les tournois et les hubs ont été validés en jeu.
Le jeu de trahison est écrit et déployé, mais n'a pas encore été joué avec de vraies personnes.

## Dans la démo

- Une partie de trahison complète, avec huit joueurs factices : trois manches, puis la porte finale.
- Trois des vingt mécanismes de salle : câblage, tuiles à pivoter, décodeur.
- Le point de vue « Maître du jeu », pour voir les rôles, les solutions et les votes que les joueurs ne reçoivent pas.
