---
tagline: Suivre ses progrès dans League of Legends, partie après partie
short: >-
  Un tableau de bord qui récupère les parties d'un joueur auprès de l'API de Riot Games, les garde en base et montre ce
  qui progresse vraiment : participation, sbires, vision, morts.
---
## Le problème

Le jeu affiche les chiffres d'une partie, puis les oublie. Difficile de savoir si l'on joue mieux qu'il y a un mois.
Level.Up garde toutes les parties et trace l'évolution de quatre indicateurs, avec une droite de tendance.

## Comment ça marche

On saisit un nom et une région. Le serveur PHP interroge l'API de Riot Games, puis enregistre le joueur et ses parties dans
MySQL. Une mise à jour demande la liste des dix dernières parties et n'appelle le détail que de celles qui manquent :
l'API est limitée en nombre d'appels, donc rien n'est demandé deux fois.

Les moyennes sont recalculées à chaque filtre (parties classées, champion), et l'historique complet s'exporte en CSV.

## Dans la démo

- Tapez n'importe quel nom : un historique inventé apparaît, toujours le même pour un même nom.
- « Mettre à jour » rejoue la séquence d'appels réelle, visible sous la courbe.
- Survolez la courbe ou la liste : les deux se répondent. Les flèches du clavier marchent aussi.
- « Exporter » télécharge un vrai fichier CSV.

## Ce que j'en retire

C'est mon projet le plus ancien encore en ligne, repris entre 2020 et 2023. J'y ai appris à travailler avec une API qui a ses
propres règles, et à séparer l'appel externe, la base et le calcul. Aujourd'hui, j'utiliserais des requêtes préparées et une seule
table de parties au lieu d'une table par joueur.
