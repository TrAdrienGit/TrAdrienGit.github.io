---
tagline: Mettre en scène les combats de Cobblemon avec une caméra, des intros et des ambiances
short: >-
  Un mod Fabric pour Minecraft, installé côté client seulement : il filme les combats de Cobblemon, joue des intros, redessine
  les attaques et change le décor. Il fonctionne sur n'importe quel serveur Cobblemon.
---
## Le problème

Un combat Cobblemon se suit depuis les yeux du joueur, devant un écran de boutons. Battle Showtime le filme comme un match,
sans rien demander au serveur : les autres joueurs n'ont rien à installer et le combat avance à son rythme habituel.

## Comment ça marche

Le mod lit les paquets de combat de Cobblemon à l'aide de mixins. Il en déduit qui attaque qui, puis la caméra enchaîne les
plans : des plans d'attente autour du terrain, un plan derrière l'attaquant, une coupe sur la cible au moment du coup. Avant
de démarrer, un plan est échantillonné sur toute sa durée ; si un bloc cache le sujet, une variante est choisie. L'œil et le
point visé sont amortis par des ressorts.

Les ambiances, les stades, les intros et les attaques sont décrits par des données (JSON), qu'un pack de ressources peut
compléter. Une API publique permet à un autre mod de fournir sa propre scène.

## Choix techniques

- 884 attaques redessinées, dont 181 à la main. Les autres sont composées à partir des données de chaque attaque (type,
  catégorie, projectile, onde sonore), pour ne pas dépendre des ressources des jeux.
- Java 21, mixins Fabric et quatre effets d'écran en GLSL.
- Environ 44 000 lignes de Java. Les tests JUnit (90) couvrent la logique pure ; le rendu se vérifie en jeu.

## Dans la démo

La démo reprend le principe dans le navigateur, avec des créatures inventées.

- L'intro se joue à l'ouverture : regards, défi, puis les deux envois.
- La frise montre les plans à venir, avec leurs coupes et leurs fondus. Une attaque interrompt la suite prévue.
- Cinq ambiances reprennent les couleurs et les particules de leurs fichiers.
- La caméra libre se pilote à la souris, au doigt ou au clavier.
