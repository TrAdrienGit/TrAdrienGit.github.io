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

Sous Windows, un double-clic sur `site.cmd` ouvre une fenêtre avec un seul bouton : il ouvre le site dans le navigateur,
puis le ferme. Fermer la fenêtre ferme aussi le site, et plus rien ne tourne depuis le dossier du projet.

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
| `npm run sync` | écarts entre les dépôts GitHub et les fiches |

La documentation commence dans `Documentation/README.md`.

© Tous droits réservés.
