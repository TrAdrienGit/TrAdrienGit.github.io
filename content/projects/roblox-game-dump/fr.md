---
tagline: Générer un terrain par chunks autour des joueurs, avec des biomes et des cubes empilés
short: >-
  Deux scripts Luau rassemblés dans un dépôt : la génération d'un terrain par blocs de 20 sur 20 autour des joueurs, et
  une propagation de biomes mise de côté. Ici, « Dump » désigne ce dépôt de scripts.
---
## Ce que contient le dépôt

Deux fichiers, sans le reste du jeu : ni client, ni modèles, ni interface. « Dump » veut dire que des scripts ont été
rassemblés là, rien n'est extrait d'un jeu.

## Comment ça marche

Toutes les 121 images, le serveur regarde la position de chaque joueur et crée les chunks manquants dans un rayon de six,
à l'intérieur d'une bordure de 100. Chaque colonne reçoit un biome, tiré de trois sinus par axe et d'un bruit de Perlin
recopié dans le fichier, puis une pile de cubes dont la hauteur suit d'autres sinus multipliés par ce bruit.

## Dans la démo

- Déplacez le joueur : les chunks arrivent au passage suivant, et le chunk courant se voit en blocs.
- Allez à la bordure du monde.
- Passez à la propagation mise de côté et lancez la boucle : des colonnes restent vierges.
- La graine 0 est celle du script, mais les nombres tirés ne sont pas ceux de Roblox.

## Bilan

Un prototype : la génération par chunks est complète, la propagation des biomes est restée à l'essai et la démo la montre telle
quelle. À reprendre : terminer cette propagation ou la retirer, et passer les réglages dans un fichier à part.
