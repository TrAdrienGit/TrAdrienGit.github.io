---
tagline: Un tissu simulé en C++, qui tombe, se plisse et s'attrape à la souris
short: >-
  Une simulation de tissu en temps réel écrite en C++ avec OpenGL : un maillage de points et de ressorts, déplacé par
  intégration de Verlet, qui tombe sur des objets, subit le vent et se pilote depuis une console de commandes.
---
## Le problème

Un tissu n'a pas de forme à lui : elle vient de la gravité, de ce qu'il touche et de la tension entre ses fibres. Le
projet reproduit ce comportement à partir d'une grille de points, et le calcule à chaque image.

## Comment ça marche

Chaque point est relié à ses quatre voisins par un ressort amorti. À chaque sous-pas, le programme additionne gravité,
tension, vent, collisions et saisie à la souris, puis avance les points par intégration de Verlet : la vitesse se déduit
de la position précédente. Sphère, boîte, cylindre, cône et disque ont chacun leur réponse de collision. L'auto-collision
range les points dans une table de hachage spatiale pour ne comparer que les voisins.

Une console, lue dans un thread à part, active ou coupe chaque force et chaque objet pendant que la simulation tourne.
Elle peut aussi écrire un fichier OBJ par image, à importer dans Blender.

## Les choix techniques

Les données des points sont rangées en structure de tableaux : positions, vitesses et normales dans des vecteurs séparés,
ce qui convient aux boucles parallélisées avec OpenMP. Les réglages (maillage, forces, caméra, lumière) se lisent dans un
fichier JSON, sans recompiler.

## Dans la démo

Le moteur a été porté en TypeScript et le rendu refait en WebGL2. Différences avec l'original : des ressorts en diagonale
et de flexion s'ajoutent aux quatre voisins, et ils sont résolus comme des contraintes (XPBD), stables quelle que soit la
raideur.

- Tirer le tissu, changer d'objet, fixer les coins, lever le vent.
- Afficher les points et les liens, colorés selon leur étirement, puis avancer image par image.
- Ouvrir la console : chaque réglage y écrit sa commande, ou sa clé de `config.json` s’il n’y en a pas. `help` donne la liste.
