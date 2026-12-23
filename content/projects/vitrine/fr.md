---
tagline: Une vitrine d'équipe dont chaque page de projet est construite à partir de ses données
short: >-
  Un projet d'apprentissage d'Angular : une application qui présente les membres d'une équipe et leurs projets, chaque
  page de projet étant assemblée à partir d'une liste de blocs.
---
## Le problème

Présenter plusieurs personnes et leurs projets sans écrire une page par projet. L'application, Project Hub, a servi à
apprendre Angular module par module : composants, services, routage, RxJS.

## Comment ça marche

Quatre pages : l'accueil, le profil d'un membre, un projet et le contact. L'adresse porte le nom du membre puis celui du
projet, et le service retrouve la fiche à partir de ce texte.

Un projet est une liste de blocs de cinq types : titre, texte, image, gif et vidéo. Le composant de contenu choisit le
rendu selon le type, et le sommaire se déduit des blocs. Ajouter une page revient à ajouter des données.

## Les choix techniques

Les services renvoient des `Observable`, consommés par le tube `async` dans les gabarits. Les données sont lues dans des
fichiers JSON avec `HttpClient` : passer à une vraie API ne demande de changer que l'adresse et les services. Tailwind
habille les composants.

## Dans la démo

L'équipe et les projets sont inventés, les illustrations dessinées pour la démo, et l'habillage est nouveau.

- Parcourez les membres et leurs projets avec la flèche de retour et le menu.
- Ouvrez « Modèle » sur une page de projet, puis survolez un bloc ou la ligne qui le décrit.
- Saisissez une adresse inconnue : la page reste sur son chargement, comme dans l'application.

## Bilan

Un exercice, avec ses limites : le formulaire de contact n'envoie encore rien, et une fiche introuvable n'affiche pas de
message d'erreur.
