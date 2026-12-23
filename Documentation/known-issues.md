# Défauts connus

- **`npm audit` signale `css-what` et `domutils`** (par `svgo`, dans Astro). Utilisés seulement à la construction, sur des
  fichiers du projet : aucun effet sur le site publié. À revoir à chaque mise à jour d'Astro.
- **TypeScript reste en version 6** : `astro check` ne prend pas encore en charge la version 7.
- **UI Designer n'est pas pensé pour un téléphone** et son interface est en français seulement, comme l'application.
- **Pas encore essayé** : téléphone réel, Firefox, Safari, lecteur d'écran. Les contrôles automatiques passent par Edge,
  à trois largeurs.
