# Portfolio

Site public qui présente un CV, un parcours et chaque projet GitHub avec une démo jouable. Statique, bilingue (français par
défaut, anglais), deux thèmes (clair par défaut, sombre). But : obtenir une alternance.

## Fiche du projet
| Sujet | Règle |
|---|---|
| Commit | après chaque lot terminé et vérifié |
| Push, publication | uniquement sur ordre explicite ; publier met le site en ligne |
| Release | aucune : le site publié est la dernière version de `main` |
| Langues | documentation en français ; code, commentaires et commits en anglais ; site en français et anglais |
| Licence | tous droits réservés |
| Commandes | `npm run dev`, `npm run build`, `npm run check`, `npm test`, `npm run test:e2e` |

## Où trouver quoi
- Ouvrir et fermer le site en ligne : `site.cmd` ou `npm run online`, voir `Documentation/development/deployment.md`. La
  fenêtre (`tools/site-button.ps1`) n'a pas de test automatique : l'essayer à la main après un changement
- Comprendre le code : `Documentation/architecture.md`
- Ajouter ou modifier un projet, écrire une démo : `Documentation/development/demos.md`
- Changer le CV, le contact, la disponibilité : `content/cv.yaml` et `content/profile.yaml`
- Choix durables : `Documentation/decisions.md`. Défauts connus : `Documentation/known-issues.md`

## Interdits propres au projet
- Ce dépôt est public. N'y écrire, documentation comprise, que le nom du CV : aucun autre nom, prénom ou pseudo, et aucune
  image où il en apparaît un. `npm run leaks` le contrôle.
- Aucun accord de genre dans les textes qui parlent de la personne présentée.
- Aucune donnée réelle, adresse de serveur ou élément de l'entreprise du stage dans une démo.
- Aucun visuel de jeu ou de marque dans les démos. Les captures réelles des mods vont dans la galerie, avec la mention
  « projet de fan ».
- Les interdits visuels de `Documentation/development/demos.md` valent pour tout le site.
- Aucun cookie, aucune mesure d'audience, aucun appel à un service extérieur.
