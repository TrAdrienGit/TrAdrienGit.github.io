# Portfolio

Site statique bilingue : CV, parcours et projets, chacun avec une démo jouable dans le navigateur.

## Installer et lancer

Prérequis : Node 22.23.4 ou plus récent. Sous Windows, Microsoft Edge sert aux captures et au PDF du CV.

```bash
npm install
npm run cv
npm run dev
```

Le site s'ouvre sur `http://localhost:4321`.

## Ouvrir et fermer le site en ligne

Sous Windows, un double-clic sur `site.cmd` affiche l'état du site en ligne et un seul bouton pour le fermer ou l'ouvrir.
Fermé, il laisse place à une page d'attente. Détails : `Documentation/development/deployment.md`.

## Commandes

| Commande | Effet |
|---|---|
| `npm run dev` | site en local, mis à jour à chaque modification |
| `npm run build` | site complet dans `dist/`, avec les CV et le contrôle des fuites |
| `npm run check` | types |
| `npm test` | tests unitaires |
| `npm run test:e2e` | parcours, démos et accessibilité dans un navigateur |
| `npm run capture -- <projet>` | images d'un projet, prises dans sa démo |
| `npm run check:demo -- <projet>` | erreurs, débordements et accessibilité d'une démo |
| `npm run check:firefox` | ouvre chaque démo depuis sa fiche, dans le Firefox installé |
| `npm run online -- status` | état du site en ligne ; `open` l'ouvre, `closed` le ferme |
| `npm run sync` | écarts entre les dépôts GitHub et les fiches |

La documentation commence dans `Documentation/README.md`.

© Tous droits réservés.
