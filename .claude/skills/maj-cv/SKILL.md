---
name: maj-cv
description: Mettre à jour le CV, le parcours, les compétences, le contact ou la disponibilité affichés par le portfolio. À utiliser à chaque nouvelle expérience, formation, compétence ou coordonnée.
---

# Mettre à jour le CV

Une seule source : `content/cv.yaml` (parcours, compétences, projets du PDF) et `content/profile.yaml` (contact,
disponibilité). La page « Parcours », l'accueil et les deux PDF en sont tirés.

1. Modifier le YAML, toujours en français et en anglais, sans accord de genre. `**nom**` marque une compétence forte.
   N'ajouter aucune information qui ne vient pas de la personne concernée.
2. `npm run cv -- --image` : refait les PDF et une image de contrôle dans `.cache/`. La commande échoue si le CV dépasse
   une page : raccourcir le texte plutôt que réduire la police.
3. Regarder les deux images, puis `npm test`.
4. Suivre le skill `verifier-site`, puis commiter.
