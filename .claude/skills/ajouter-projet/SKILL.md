---
name: ajouter-projet
description: Ajouter au portfolio un nouveau projet GitHub, ou mettre à jour la fiche et la démo d'un projet qui a changé. À utiliser quand un dépôt est créé ou modifié, ou pour vérifier que le site est à jour.
---

# Ajouter ou mettre à jour un projet

1. `npm run sync` : dépôts sans fiche (`NEW`), fiches dépassées (`CHANGED`), visibilité changée (`VISIBILITY`).
2. Lire `Documentation/development/demos.md` en entier. C'est la règle pour la fiche, la démo, les droits et l'apparence.
3. Avant de rendre un dépôt lisible depuis le site (`linked: true`), chercher les secrets dans **tout son historique**, pas
   seulement dans sa dernière version. En cas de doute, `linked: false` et le signaler.
4. Lire le code du dépôt dans un clone temporaire, hors de ce projet. Ne citer que ce qui a été vérifié.
5. Écrire `content/projects/<slug>/` et `demos/<slug>/`, puis `npm run capture -- <slug>`.
   Pour une simple mise à jour : relire le lien `compare` donné par `sync`, corriger ce qui a changé, puis mettre le nouveau
   commit dans `syncedCommit`.
6. Suivre le skill `verifier-site`, puis commiter.

`rank: featured` met un projet en avant. Les grandes scènes de l'accueil sont choisies dans
`src/presentation/views/Home.astro` ; un projet absent de cette liste apparaît dans l'index typographique.
