---
tagline: Tracer une ligne case par case entre deux points d'une grille
short: >-
  Exercice d'apprentissage de 2020 en C++ et OpenGL : on saisit deux points, le programme calcule les cases à colorier
  entre les deux et les affiche dans une grille.
---
## L'exercice

Un écran est une grille de pixels : tracer un segment revient à choisir les cases à allumer. Le programme refait ce choix
à grande échelle, avec des cases de 10 pixels dans une fenêtre de 1276 sur 715.

## Comment ça marche

Les coordonnées saisies sont tronquées en entiers. Le nombre d'étapes est le plus grand des deux écarts, en abscisse ou en
ordonnée. À chaque étape, le programme prend un point entre les centres des deux cases extrêmes, puis garde la case qui le
contient. La droite calculée par OpenGL est dessinée par-dessus pour comparer.

## Dans la démo

- Glisser les points A et B, ou saisir leurs coordonnées.
- Suivre le calcul point par point, avec l'agrandissement et le tableau.
- Changer la taille des cases : la borne annoncée par le programme devient fausse pour la plupart des valeurs.

## Bilan

Un premier essai, dans un seul fichier. La grille est parcourue pixel par pixel au lieu de case par case : bien plus de carrés
sont dessinés que nécessaire.
