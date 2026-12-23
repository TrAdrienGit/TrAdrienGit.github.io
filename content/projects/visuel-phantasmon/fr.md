---
tagline: Fabriquer des clips à partir d'un fichier qui décrit les scènes
short: >-
  Une chaîne qui part d'un fichier de scène et produit un clip : voix de synthèse, musique, bruitages, images générées puis
  montage par un moteur maison en TypeScript. Le projet en est aux premiers essais.
---
## Le problème

Annoncer ou raconter les événements d'un serveur de jeu demande des clips. Le projet évite la 3D : des images en calques,
animées par la caméra, la parallaxe, la lumière et les particules.

## Comment ça marche

Chaque clip est décrit dans un fichier `scene.yaml` : des plans, leurs répliques, leur décor, leurs éléments détourés, leur
caméra et leurs effets. Un script Python génère les voix, la musique, les bruitages et les images, puis écrit une ligne de
temps. La durée d'un plan suit la durée de ses répliques.

Le moteur de rendu dessine sur un canvas l'image exacte d'un instant donné : le même instant donne toujours la même image.
L'aperçu et l'export partagent donc le même code. L'export dessine chaque image dans un navigateur sans fenêtre et l'envoie
à FFmpeg.

## Les choix techniques

Chaque fichier généré porte une empreinte de ce qui l'a produit. Relancer la construction ne refait que ce qui a changé,
ce qui compte quand une image coûte des dizaines de secondes de calcul. Les modèles tournent sur mes machines.

## Dans la démo

- Ajoutez la pluie ou changez la caméra : l'image et le YAML suivent aussitôt, sans rien à regénérer.
- Réécrivez une réplique ou changez la graine du décor : la chaîne signale ce qui est à refaire.
- Avancez image par image, puis lancez l'export.

Les scènes de la démo sont inventées, les images sont dessinées par le programme à la place de la génération et il n'y a pas
de son. La démo présente un format vertical ; les premiers essais du projet sont en paysage, le moteur acceptant les deux.

## Où en est le projet

Trois premiers jets de clips existent. Le choix des voix n'est pas arrêté.
