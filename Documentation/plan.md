# Plan du portfolio

État : validé le 2026-12-23. Paliers 1 à 6 codés et testés automatiquement. Lancement des démos validé en local dans
Firefox le 2026-12-23 ; textes, CV et contenu de chaque démo encore à valider. Palier 7 : en ligne depuis le 2026-12-24
sur https://tradriengit.github.io/, avec un bouton pour fermer et ouvrir le site, testé et à valider.

## But

Un site public qui donne envie de recruter : on y essaie les projets au lieu de lire leur description. Cible : une
alternance de 2 ans en architecture logicielle, données et IA, autour d'Amiens et Compiègne ou à distance.

## Décisions prises

| Sujet | Choix |
|---|---|
| Nom affiché | celui du CV V7 ; textes tournés sans marque de genre |
| Contact | e-mail, téléphone, LinkedIn, GitHub ; pas de formulaire |
| Disponibilité | « Disponible immédiatement » |
| Langues | français (par défaut) et anglais, démos comprises |
| Thèmes | clair par défaut et sombre, bouton visible, choix mémorisé |
| CV | page web et PDF français et anglais au style du site, téléchargés en un clic |
| Stage Belive | texte du CV développé et démo inventée de zéro ; rien ne vient de l'entreprise |
| Hébergement | GitHub Pages, dépôt public `TrAdrienGit.github.io`, adresse `https://tradriengit.github.io/` |
| Licence | tous droits réservés |
| Dossier | `W:\GitHub\Apps\Portfolio` |

## Direction visuelle

**L'idée : un studio photo.** Fond blanc, lumière nette, un seul objet au centre. En thème sombre, c'est le même studio,
lumières éteintes, avec un éclairage rasant.

- **Accueil** : un grand tissu bleu outremer, avec le nom imprimé dessus. Il bouge avec le vent et s'attrape à la souris
  ou au doigt. C'est le moteur C++ de Drap_Physique (intégration de Verlet, ressorts) porté dans le navigateur : la
  première image du site est déjà une preuve de travail.
- **Projets phares** : une scène pleine largeur chacun, avec ses propres couleurs et sa propre composition.
- **Typographie** : une seule famille variable, Archivo, très large et grasse pour les titres, normale pour le texte.
  Fichier hébergé sur le site. À confirmer sur le premier rendu réel.
- **Mouvement** : le tissu, puis une transition continue entre la liste et la fiche d'un projet. Rien d'autre ne bouge
  tout seul. Image fixe si le visiteur a désactivé les animations.
- **Finitions** : image de partage par projet, page 404 soignée, impression propre, navigation au clavier visible.

**Interdits, contrôlés à chaque relecture** : barre ou ombre colorée sur le côté d'une carte, grille de cartes toutes
identiques, dégradé violet, effet verre dépoli, mot coloré dans un titre, petites majuscules espacées au-dessus des
titres, numéros 01 / 02 / 03, pastille « • Disponible », bandeau de chiffres, emoji en guise d'icône, apparition en fondu
de chaque bloc au défilement, slogans.

## Pages

| Page | Contenu |
|---|---|
| Accueil | tissu, métier et disponibilité, bouton « Télécharger le CV », projets phares, parcours en bref, contact |
| Projets | recherche et filtres, liste typographique avec aperçu vivant du projet survolé |
| Fiche projet | description courte, démo jouable (et plein écran), description longue, architecture, images et boucles animées, lien GitHub si le dépôt est public |
| Parcours | CV complet en page web, bouton de téléchargement direct |
| Mentions légales | éditeur, hébergeur, absence de cookies et de suivi |

**Filtres** : langage, framework, domaine (front-end, back-end, jeu et mod, 3D, données, outil, script) et recherche libre,
avec le nombre de résultats par choix. Le filtre est dans l'adresse : `/projets?langage=java` se partage tel quel.

**Animations des fiches** : boucles vidéo courtes et muettes plutôt que des GIF, bien plus légères à qualité égale. Elles
sont filmées automatiquement dans les démos, donc refaites sans effort après un changement.

## Les démos

23 dépôts ont du contenu et ont chacun leur fiche et leur démo. `Documents-Stages` et `Boss-Run` sont vides, donc exclus.
Chaque démo annonce ce qu'elle est : **application d'origine** ou **reconstitution**, toujours avec des données fictives.

### Projets phares

| Projet | Technique | Ce que le recruteur peut faire |
|---|---|---|
| Level.Up | PHP, MySQL, JavaScript | chercher un joueur, mettre à jour ses parties, filtrer par file et champion, lire les graphiques, exporter |
| Phantasmon-Client | Java, Fabric | ranger ses créatures par glisser-déposer, en modifier une avec les règles de légalité, faire un échange |
| Phantasmon-Backend | Java, Spring Boot, PostgreSQL | piloter deux clients simulés, suivre les requêtes REST et WebSocket, voir un échange atomique ou refusé |
| Phantasmon-Events | Java | créer un tournoi, faire le check-in, jouer les rondes suisses puis l'arbre à double élimination |
| Cobblemon-Battle-Showtime | Java, GLSL | mettre en scène un combat en 3D : ambiance, caméra, effets |
| Drap_Physique | C++, OpenGL | la simulation complète : vent, objets, points fixés, et la console de commandes du projet |
| UI-Designer | TypeScript, Electron | **application d'origine** compilée pour le navigateur, avec un projet déjà ouvert |
| server-monitor | Python | **page d'origine** branchée sur un faux serveur : charges en direct, services, carte du disque |

### Autres projets

| Projet | Technique | Démo |
|---|---|---|
| Arias_bot | Python, Flask, MySQL | portail de modération : connexion fictive, filtres, partage des bannissements entre chaînes |
| Vitrine | Angular | **application d'origine** compilée avec ses données d'exemple |
| Vitrine_API-REST | Express, MongoDB | explorateur de l'API : requêtes, réponses, erreurs |
| YT-Downloader | JavaScript, Python | page vidéo fictive avec la fenêtre de l'extension, choix du format, progression |
| Visuel-Phantasmon | Python, TypeScript | scène en calques : caméra, parallaxe, lumière, lien avec le fichier de scène |
| TFT_Overlay | C++, OpenCV, ImGui | surcouche sur un plateau dessiné, compositions proposées |
| TFT_Tactic_Tools… | C# | console de collecte, puis tableau triable et export CSV |
| OptiFrame | C++, Python | choix des mods, calcul des dégâts, courbe et meilleure combinaison |
| UnityScriptDump | C# | génération d'un étage de donjon, étape par étape, avec graine |
| Roblox_Game_Dump | Lua | terrain voxel et propagation des biomes |
| PerlinNoise | Python | courbe de bruit et octaves réglables |
| Grille-Ligne | C++, OpenGL | tracé d'une ligne sur une grille, comparé à la ligne idéale |
| Training-server-client-python | Python | un serveur et deux clients qui partagent une carte |
| sum_combination_finder | Python | l'outil lui-même, avec ses propres nombres |
| LeagueWay-Tournament | Java, Fabric | cycle de vie d'un tournoi ; présenté comme une ébauche, car le dépôt en est une |

S'y ajoute le **banc de mesure inventé** pour illustrer le stage : images dessinées, modèles et scores fictifs.

**Images de marques** : les démos utilisent des créatures et des emblèmes inventés, rien de Pokémon ni de Riot. Les vraies
captures des mods restent dans les galeries, avec la mention « projet de fan non affilié ».

## Architecture

Site statique : Astro 7, TypeScript, CSS natif, sans framework d'interface. Three.js seulement dans les démos 3D qui en
ont besoin. Pas de serveur ni de base de données.

```text
Portfolio/
├── content/                 tout ce qui se met à jour
│   ├── profile.yaml         contact, disponibilité, liens
│   ├── cv.yaml              une source pour la page Parcours et les deux PDF
│   └── projects/<slug>/     project.yaml, fr.md, en.md, médias
├── demos/<slug>/            une mini-application isolée par projet
├── src/
│   ├── pages/               routes, imposées par Astro
│   ├── presentation/        mises en page et composants
│   ├── bll/                 filtres, recherche, tri, CV
│   ├── dal/                 lecture et contrôle de content/
│   ├── bo/  dto/
├── tools/                   synchronisation GitHub, captures, PDF, contrôles
├── tests/                   unit/, integration/
└── Documentation/
```

- Chaque démo tourne dans un cadre isolé (`iframe` avec `sandbox`), chargé au clic : une démo cassée ne casse pas le site
  et n'alourdit pas l'accueil.
- UI-Designer et Vitrine sont compilés depuis leur dépôt public, à une version fixée.
- **Écart avec les règles habituelles** : pas de `config.ini`. Aucun réglage n'est secret ni local, tout est public et
  commité dans `content/`.

## Mise à jour par un agent

Trois procédures écrites comme skills du projet, à lancer avec une phrase :

| Demande | Ce que fait l'agent |
|---|---|
| « Ajoute mes nouveaux projets » | compare GitHub au contenu, lit le nouveau dépôt, écrit la fiche dans les deux langues, crée la démo et les captures |
| « Mets mon CV à jour » | modifie `cv.yaml` ; la page et les deux PDF suivent |
| « Vérifie le site » | tests, liens, accessibilité, fuites de données |

Un contenu incomplet (traduction, filtre ou démo manquants) fait échouer la construction avec un message clair.

## Sécurité et vie privée

- Aucun cookie, suivi, police ou script venant d'un autre site. Politique de contenu stricte (CSP) dans chaque page.
- GitHub Pages ne permet pas de régler les en-têtes HTTP : c'est la seule limite de ce choix, acceptable sans compte ni
  formulaire.
- Aucun code des dépôts privés n'est recopié, sauf la page de server-monitor, relue et nettoyée.
- Un contrôle automatique bloque la publication s'il trouve une adresse IP, un jeton, un chemin local ou un e-mail inattendu.
- Dépendances verrouillées et surveillées par Dependabot.

## Qualité attendue

- Lighthouse : 95 ou plus dans les quatre catégories, sur mobile et ordinateur.
- Lisible de 360 px à un très grand écran, dans les deux thèmes et les deux langues.
- Tests unitaires sur les filtres, le contenu, le CV et chaque algorithme porté.
- Tests dans un vrai navigateur : toutes les pages, un scénario par démo, aucune erreur en console, accessibilité,
  téléchargement du CV en un clic.

## Paliers

Réalisation d'une traite, du palier 1 au palier 6. Opus garde la direction visuelle, l'intégration et les relectures ;
des agents Sonnet réalisent les démos en parallèle, chacun dans son dossier.

| Palier | Contenu | Validé quand |
|---|---|---|
| 1. Base | dépôt local, structure, format du contenu, tests, intégration continue | construction et tests passent |
| 2. Direction visuelle | tissu, accueil, deux thèmes, et Level.Up complet comme modèle des autres | relu à trois largeurs, dans les deux thèmes |
| 3. Pages | projets et filtres, fiche, parcours, PDF | filtres testés, CV téléchargé en un clic |
| 4. Démos phares | les sept autres | un scénario de test par démo, relecture visuelle une par une |
| 5. Autres démos | les quinze autres et le banc de mesure | idem |
| 6. Finition | captures et boucles, relecture des textes FR et EN, performance, documentation, revue de code | toute la suite de tests passe |
| 7. Publication | création du dépôt public et mise en ligne | **sur ordre explicite**, après visite du site en local |

Textes LinkedIn (titre, résumé, expériences, bannière) préparés au palier 6, hors du dépôt.

## Points à connaître

1. **Noms.** Le dépôt est public : seul le nom du CV y figure, documentation comprise. Les captures où un pseudo apparaît
   sont recadrées.
2. **Arias_bot.** La fiche renvoie vers le dépôt propre créé le 2026-12-23, sans l'ancien historique.
3. **Téléphone.** Il est dans le PDF, donc lisible par des robots.
4. **LinkedIn.** Profil à mettre à jour avant de publier le site.
5. **Limite d'usage.** Le chantier peut dépasser une fenêtre de 5 heures : pause propre entre deux paliers, puis reprise.

## Hors de la première version

Projets sans dépôt GitHub (ma-cuisine, mon-dressing, NoTurningBack…), nom de domaine, statistiques de visite, blog,
nettoyage des README des anciens dépôts.
