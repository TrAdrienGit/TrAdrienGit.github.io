---
tagline: Partager les bannissements entre chaînes Twitch qui ont choisi de faire réseau
short: >-
  Une application web et un bot Discord : les chaînes inscrites mettent leurs bannis en commun, et chacune choisit par des
  filtres ceux qui seront appliqués chez elle.
---
## Le problème

Une personne bannie d'une chaîne peut recommencer sur la voisine. Arias_bot met en commun le travail des équipes de
modération : ce qu'une chaîne a banni peut l'être chez les autres, sans lecture du tchat.

## Comment ça marche

Une chaîne s'inscrit sur un portail Flask avec un code à usage unique demandé au bot Discord, puis autorise l'application
via Twitch. Chaque jour, une tâche parcourt les chaînes en trois temps : lire les bannis, mettre à jour la liste commune
dans MySQL, puis bannir selon les filtres de chacune.

## Les choix techniques

- Les bans posés par le bot portent un commentaire unique : ils se reconnaissent et s'annulent.
- Chaque compte reçoit des étiquettes (durée, présence d'un commentaire, catégorie, chaîne affiliée) qui servent aux filtres.
- Une chaîne peut seulement donner (Give-Only) ou seulement recevoir (Receive-Only).
- La tâche quotidienne et le bot tournent dans deux processus séparés.

## Dans la démo

- Lancez `!update` et suivez les trois temps de la mise à jour.
- Essayez `!code`, lisez le message privé, puis inscrivez une chaîne depuis l'onglet « Portail ».
- Débannissez quelqu'un, relancez la mise à jour : le compte sort de la liste commune.
- `!log start` recopie le journal dans un second salon.
- Passez en rôle « Membre » : les commandes d'administration ne répondent plus.

## Bilan

Un projet court, qui combine une base de données, deux API et un bot. À reprendre aujourd'hui : des requêtes préparées, une
seule table de bannissements au lieu d'une par chaîne, et des tests.
