---
tagline: Fabriquer un relief à partir d'une liste d'entiers et d'arcs de sinus
short: >-
  Un court script Python qui génère un bruit cohérent et le trace avec Matplotlib. Il a été écrit pour un autre besoin,
  avec une suite de départ qui boucle et avance d'un cran à la fois.
---
## Ce que fait le script

PerlinNoise est un petit script : un seul fichier, moins de deux cents lignes. Malgré son nom, il ne reprend pas
l'algorithme à gradients de Ken Perlin. C'est un bruit de valeurs : une liste d'entiers placée sur une grille, et des arcs
de sinus entre les points voisins.

## Comment ça marche

La suite de départ compte environ 2 000 entiers entre −5 et 5. Chacun diffère du précédent d'exactement 1, et la
génération continue tant que la fin ne rejoint pas le début, pour que la liste puisse boucler sans marche.

Un profil à une dimension relie ces valeurs tous les 20 pas. Chaque octave supplémentaire resserre la grille (10, 5, puis
20/6) et les octaves sont moyennées à parts égales. La hauteur d'un point est la moyenne d'un profil le long de x et d'un
profil le long de y, lu 4 213 pas plus loin dans la même liste.

## Dans la démo

- Passez de la carte grise au relief, puis faites-le tourner.
- Cliquez un point : les deux profils montrent la grille, les valeurs, les arcs et la moyenne.
- Changez la graine, l'amplitude, la découpe, les octaves ou l'étendue.
- Avec la graine 1000, l'amplitude 5 et une octave, les nombres sont ceux du script.

## Bilan

Un script court. La hauteur additionne deux profils indépendants, ce qui laisse des alignements visibles
dans le relief. À reprendre : une amplitude divisée par deux à chaque octave et un vrai calcul à deux dimensions.
