---
tagline: Mesurer et comparer des modèles de vision par ordinateur pour la grande distribution
short: >-
  Projet de stage : un banc de mesure avec des jeux d'images de référence, une API de tests et un tableau de bord. La démo
  est entièrement inventée pour illustrer le sujet : aucun code, image, chiffre ni écran ne vient de l'entreprise.
---
## Le stage

Stage chez Belive (groupe Vusion), à Amiens, du 31 août au 23 octobre 2026. Le sujet : un banc de mesure pour des modèles de vision par
ordinateur destinés à la grande distribution, avec des jeux d'images de référence, une API de tests et un tableau de bord.

Outils : Python (Flask, FastAPI), JavaScript, MySQL, Snowflake et Azure Blob Storage. Le travail comprenait les tests
unitaires, la documentation et la préparation du déploiement.

## La méthode

Le stage s'est fait à 100 % en développement agentique : écrire les règles et le contexte du projet, relire et tester le
code produit, assumer les décisions d'architecture.

## Dans la démo

La démo est **entièrement inventée**. Les rayons sont dessinés, les trois modèles (Linotte, Milan, Hibou) n'existent pas
et leurs chiffres ne disent rien de l'entreprise, de son code ni de son interface. Les mesures, elles, sont calculées à
partir des boîtes : recouvrement (IoU), appariement, courbe précision-rappel, mAP.

- Lancer le banc et suivre les mesures image après image.
- Déplacer le seuil de confiance : les boîtes, le tableau et les courbes changent ensemble.
- Choisir une erreur pour voir la boîte attendue, la boîte trouvée et leur partie commune.
- Ne mesurer que les produits, les ruptures ou les étiquettes.
