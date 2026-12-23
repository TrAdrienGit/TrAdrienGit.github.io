# Architecture

Site statique construit par Astro. Aucun serveur, aucun service extérieur, aucun cookie.

## Couches

| Dossier | Rôle | Dépend de |
|---|---|---|
| `src/pages/` | adresses du site ; chaque page appelle une vue | presentation, dal |
| `src/presentation/` | vues, composants, styles, scripts du navigateur | bll, dal (à la construction), bo, dto |
| `src/bll/` | règles : filtres, périodes, traductions, moteur de tissu | bo, dto |
| `src/dal/` | lecture et contrôle de `content/` (YAML, Markdown, images) | bo |
| `src/bo/`, `src/dto/` | types du domaine ; index envoyé au navigateur | rien |

`content/` contient tout ce qui s'écrit sans toucher au code. Un fichier incomplet arrête la construction avec un message
précis ; en développement, le projet concerné est seulement ignoré.

## Accueil

Le tissu est simulé par `src/bll/cloth/engine.ts` (contraintes de distance, vent, collisions, saisie) et dessiné en WebGL2 par
`src/presentation/scripts/cloth/`. Le nom est imprimé dans une texture, le mur est la page elle-même (canevas transparent).
Il s'arrête hors de l'écran. Sans WebGL, un aplat portant le nom le remplace. Avec « réduire les animations », il ne bouge que
quand on l'attrape.

## Démos

Une démo est une page à part, `/demo/<slug>/` et `/en/demo/<slug>/`, chargée au clic dans un cadre isolé (`sandbox`, sans
accès au site ni au stockage). Le thème lui est passé par l'adresse, puis par message. Sur téléphone, elle s'ouvre en plein
écran. Deux sortes :

- **reconstruite** : `demos/<slug>/main.ts`, code écrit pour le site ;
- **d'origine** : application du dépôt compilée pour le navigateur, voir `originals/README.md`.

## Filtres

La page des projets est complète sans JavaScript. Le script masque les lignes selon `src/bll/project-filter.ts` et tient
l'adresse à jour (`?langage=java&domaine=jeu-et-mod`), donc une liste filtrée se partage.

## CV

`tools/build-cv.mjs` fabrique les deux PDF depuis `content/cv.yaml` avec un navigateur. Il échoue si une page ne suffit pas.

## Sécurité

- Politique de contenu stricte sur chaque page : scripts du site seulement.
- `tools/check-leaks.mjs` cherche noms privés (gardés sous forme d'empreintes), adresses réseau, dossiers personnels et clés.
- Dépendances fixées, actions GitHub fixées par identifiant de commit, installation sans scripts.
