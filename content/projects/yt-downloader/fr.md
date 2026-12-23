---
tagline: Un bouton « Télécharger » sous la vidéo, avec le format et la qualité au choix
short: >-
  Une extension Firefox qui ajoute un bouton sur les pages vidéo de YouTube et confie le travail à un programme local en
  Python, qui pilote yt-dlp et FFmpeg. Pour ses propres vidéos et les contenus libres.
---
## Le problème

La façon dont YouTube sert ses vidéos change souvent. Une extension qui téléchargerait elle-même casserait vite.

## Comment ça marche

L'extension ne fait que l'interface. Elle parle en messages JSON à un hôte natif Python, qui lance yt-dlp puis FFmpeg.
Tout se passe sur l'ordinateur : pas de serveur tiers, pas de compte.

## Les choix techniques

- La liste des qualités vient de la vidéo elle-même, et l'ordre des codecs dépend du conteneur choisi.
- Le sélecteur de formats a des replis : un codec absent ne fait pas échouer le téléchargement.
- L'adresse est reconstruite à partir de l'identifiant à onze caractères, les formats sont vérifiés contre une liste.
- yt-dlp se met à jour chaque semaine, en arrière-plan.
- Le seul point lié à la mise en page du site est la liste des emplacements du bouton.

Le dépôt contient 29 tests sans réseau, en Python et en JavaScript, lancés par GitHub Actions.

## Dans la démo

- Choisissez un format puis une qualité, et suivez les messages échangés à droite.
- Ouvrez d'autres onglets : chaque téléchargement a son propre processus.
- Fermez un onglet en cours : le travail continue et une notification arrive.
- Une des vidéos d'exemple échoue au premier essai : relancez-la.

Le site et les vidéos de la démo sont inventés, rien n'est téléchargé.
