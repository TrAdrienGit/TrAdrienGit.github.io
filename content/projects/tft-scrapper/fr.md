---
tagline: Savoir quelles augmentations de TFT mènent les meilleurs joueurs en tête
short: >-
  Un petit programme en C# qui parcourt le classement d'un site de statistiques de Teamfight Tactics, lit les dernières
  parties des meilleurs joueurs et écrit dans un CSV le placement moyen de chaque augmentation.
---
## Le problème

Dans Teamfight Tactics, on choisit des augmentations pendant la partie. Pour voir lesquelles finissent le mieux chez les
meilleurs joueurs, il fallait ouvrir les profils un par un sur tactics.tools.

## Comment ça marche

Le programme demande une région, un nombre de joueurs (500 au plus) et un nombre de parties par joueur (50 au plus). Il ne
lit pas le tableau affiché : chaque page embarque ses données en JSON dans une balise `__NEXT_DATA__`. Le programme découpe
la page autour de cette balise, parcourt le JSON avec `System.Text.Json`, garde l'identifiant, le patch, le placement et
les augmentations de chaque partie, puis calcule la moyenne par augmentation et écrit un fichier séparé par des
points-virgules, à ouvrir dans un tableur.

Une partie incomplète est écartée sans arrêter le reste. En revanche, la lecture dépend de la forme exacte de la page : si
le site la change, le programme ne lit plus rien.

## Dans la démo

- Lancez la lecture, ou avancez élément par élément : ce qui est lu s'allume dans la page.
- Affichez le code source de la page pour voir ce que le programme lit vraiment.
- Modifiez la page et relancez : chaque changement reproduit un échec différent du code.
- Triez le résultat et téléchargez le CSV.

La page et les joueurs sont inventés : la démo ne contacte aucun site.

## Bilan

Un court script, fait en août 2023. Extraire les données d'une page marche vite, mais repose sur un format qui peut changer
sans prévenir. Premiers ajouts utiles : des messages d'erreur plus précis et des tests sur des pages enregistrées.
