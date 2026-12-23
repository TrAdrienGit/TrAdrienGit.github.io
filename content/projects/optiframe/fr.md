---
tagline: Comparer deux équipements d'arme de Warframe avant de les essayer en jeu
short: >-
  Un programme C++ récupère et range les données publiques du jeu Warframe, et un script Python calcule les dégâts par
  seconde d'un équipement, étape par étape, pour en comparer deux.
---
## Le problème

Dans Warframe, les dégâts d'une arme dépendent de nombreux multiplicateurs : modifications, coups critiques, faiblesses de
l'ennemi, bonus temporaires, altérations. Choisir entre deux équipements au jugé est peu fiable.

## Comment ça marche

La partie C++ télécharge l'index de l'export public du jeu, le décompresse (LZMA), récupère quatre manifestes JSON avec
`cpr`, les nettoie, puis écrit un fichier par arme, warframe, amélioration et arcane, rangé par catégorie. Des classes
relisent ensuite ces fichiers.

La partie Python fait le calcul. Elle répartit les dégâts en seizièmes de la base, comme le jeu, puis applique les
multiplicateurs un à un, ajoute les dégâts sur la durée et en tire les dégâts par seconde, avec ou sans rechargement. Les
deux parties ne sont pas encore reliées : le script lit des valeurs saisies à la main.

## Dans la démo

- Changez les chiffres de l'équipement A ou B : les dégâts par seconde et chaque étape suivent.
- Changez de cible, de bonus ou de méthode de calcul des critiques.
- Regardez la découpe en seizièmes de chaque type de dégâts.
- L'onglet « Tri des données » rejoue le rangement fait par le programme C++.

Le calcul est porté du script et comparé à ses résultats. Les armes, les cibles et les noms des bonus sont inventés.

## Bilan

Un projet inachevé, repris par périodes. La suite : corriger la formule d'armure et le poids des altérations, écrire des
tests, puis brancher le calcul sur les données téléchargées.
