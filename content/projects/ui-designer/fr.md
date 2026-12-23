---
tagline: Dessiner une interface à la souris, obtenir un seul fichier HTML
short: >-
  Un logiciel de bureau pour tracer des pages web et des interfaces de jeu comme dans un éditeur d'images. Il génère en
  direct un fichier HTML autonome, lisible par une personne comme par une IA.
---
## Pourquoi

Décrire une interface à une IA avec des mots est lent et imprécis. La dessiner prend deux minutes. UI Designer transforme ce
dessin en un fichier HTML unique, avec un en-tête qui explique la mise en page et l'arbre des éléments.

## Comment c'est construit

L'application est en TypeScript, sans framework d'interface, et découpée en couches :

- **le domaine** : un document est un arbre d'éléments immuable, donc annuler revient à reprendre l'arbre précédent ;
- **l'application** : l'éditeur, l'historique de 200 étapes, l'enregistrement ;
- **l'infrastructure** : Electron, les fichiers, l'export HTML, les journaux ;
- **la présentation** : le canevas, les panneaux, les outils de dessin.

L'interface ne connaît le système que par un contrat typé. C'est ce qui permet de la faire tourner ici.

## Dans la démo

C'est l'application elle-même, pas une imitation : seule la partie Electron est remplacée par ce que propose un navigateur.

- Cliquez sur un élément, déplacez-le, redimensionnez-le ; il s'aimante à la grille.
- Prenez un outil à gauche et tracez une boîte, un bouton ou une liste.
- Ouvrez « Aperçu » pour essayer la page, puis « Code » pour lire le HTML généré.
- Annulez avec Ctrl + Z, exportez avec l'icône en forme de flèche.

L'interface est en français et se prend en main sur un grand écran.

## Ce que j'en retire

Séparer le domaine de l'affichage dès le début a payé deux fois : les règles de géométrie et d'export se testent sans
fenêtre, et la version navigateur de cette page n'a demandé qu'un fichier.
