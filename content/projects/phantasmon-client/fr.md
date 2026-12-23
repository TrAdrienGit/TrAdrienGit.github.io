---
tagline: Créer, ranger et échanger des créatures sur un serveur Minecraft sans toucher à ce serveur
short: >-
  Un mod client pour Minecraft et Cobblemon : PC de 16 boîtes, éditeur, échanges et combats en direct. Les données vivent
  dans un backend séparé, et seuls les joueurs qui ont le mod voient les créatures.
---
## Le problème

Sur un serveur Cobblemon, on ne choisit pas librement les Pokémon de son équipe, et installer un mod côté serveur n'est
pas à la portée d'un joueur. Phantasmon ajoute des Pokémon « fantômes », entièrement personnalisés, sans rien modifier
sur le serveur : le mod parle uniquement à un backend dédié, en REST pour les données et par un WebSocket pour la
présence, les échanges et les combats.

## Comment ça marche

Le backend fait foi. Déplacer une créature revient à envoyer sa destination : le serveur décide s'il s'agit d'un
déplacement ou d'un échange de places. Pendant un échange en direct, l'écran n'est que le reflet des messages reçus, et
tout changement d'offre retire l'accord des deux joueurs. Les IV et les EV sont revérifiés côté serveur.

## Les choix techniques

Les écrans sont dessinés sur une toile de 1600 × 900 mise à l'échelle, avec leurs propres champs, listes et boutons : les
composants du jeu s'affichaient mal à cette échelle. La logique sans Minecraft (lecture du format Showdown, natures,
Puissance Cachée, état d'un échange) est séparée de l'affichage et couverte par JUnit. Le rendu et le monde se vérifient à
la main, en jeu.

Le dépôt compte environ 36 000 lignes de Java dans 214 fichiers, dont 26 fichiers de tests, et 224 commits.

## Dans la démo

- Glissez une créature d'une case à l'autre, au doigt ou au clavier : la requête envoyée s'affiche sous la fenêtre.
- Cherchez un type, une attaque ou une nature ; les autres créatures s'estompent.
- Dans l'éditeur, dépassez 510 EV puis enregistrez : le serveur refuse.
- Dans l'échange, validez votre côté et regardez ce que fait l'autre joueur.

Les créatures, attaques et joueurs de la démo sont inventés.
