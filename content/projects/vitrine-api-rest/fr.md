---
tagline: Une API REST pour créer, lire, modifier et supprimer des membres et leurs projets
short: >-
  Un projet d'apprentissage : le serveur Express de la vitrine d'équipe, avec deux schémas Mongoose et les opérations de
  base sur les membres et les projets.
---
## Le problème

La vitrine écrite en Angular lit ses données dans des fichiers. Cette API en est le serveur : elle garde les membres et
les projets dans MongoDB et permet de les modifier.

## Comment ça marche

Un seul fichier déclare onze routes : cinq pour les membres, cinq pour les projets et une route de diagnostic qui liste
les collections. Les deux schémas Mongoose décrivent les champs obligatoires, les valeurs par défaut, l'unicité de
l'identifiant et les cinq types de blocs d'un projet.

La modification passe par `findOneAndUpdate` avec les validateurs activés. Un champ absent du corps n'est pas touché, un
champ obligatoire vidé est refusé.

## Dans la démo

Un client d'API sur les vraies routes, avec une base inventée qui tourne dans la page.

- Envoyez un corps incomplet : le message d'erreur est celui que Mongoose produit avec ces schémas.
- Supprimez un membre : ses projets restent, sans propriétaire.
- Changez un seul champ avec PUT et regardez la fiche dans la base.

## Bilan

Une première API, petite. Restent à faire : répondre 400 et non 500 à une erreur de validation, traiter les liens entre
collections lors d'une suppression, ajouter l'authentification et les tests.
