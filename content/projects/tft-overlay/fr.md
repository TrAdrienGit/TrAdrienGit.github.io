---
tagline: Une aide par-dessus un jeu de stratégie, restée à l'état de fondations
short: >-
  Un essai en C++ de surimpression pour Teamfight Tactics : récupérer des compositions depuis un site de guides, découper
  une capture d'écran et dessiner une fenêtre transparente sur le jeu. Projet arrêté avant d'afficher un conseil.
---
## Le problème

Suivre une composition en partie oblige à passer du jeu à un guide dans le navigateur. L'idée était de réunir les deux :
les conseils par-dessus le jeu, choisis d'après ce que montre l'écran.

## Comment ça marche

Au lancement, le programme compare la liste des guides demandés à celles gardées sur le disque. Il ne télécharge les pages
avec libcurl que si la liste a changé, puis en extrait les compositions vers un fichier JSON : unités par phase, placement,
objets, synergies.

OpenCV ouvre ensuite une capture d'écran enregistrée et délimite les zones de l'or, du niveau, de la boutique et des
synergies. Enfin, GLFW ouvre une fenêtre plein écran, sans bordure, transparente et au premier plan, avec une interface
Dear ImGui. La touche Inser laisse passer la souris vers le jeu.

## Les choix techniques

L'extraction lit le HTML caractère par caractère et repère les noms de classes du site. C'est direct à écrire et fragile :
un changement de la page la casse.

## Dans la démo

- Cliquez sur une carte de la boutique, puis appuyez sur Inser : la surimpression prend ou rend la souris.
- Affichez les zones découpées aux coordonnées écrites dans le code.
- Modifiez la liste des guides et relancez : la console dit ce qui est retéléchargé ou recalculé.

Le jeu de la démo est inventé. Ses coordonnées d'interface reprennent celles du programme.

## Où en est le projet

Arrêté au stade des fondations : la récupération des guides, le découpage de l'écran et la fenêtre transparente sont écrits,
chacun de leur côté. La lecture du contenu des zones, qui devait les relier, n'est pas écrite.
