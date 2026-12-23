---
tagline: Retrouver les nombres d'une liste dont la somme donne un montant précis
short: >-
  Un court script Python qui reçoit une liste de nombres et une cible, puis affiche la première combinaison dont la somme
  tombe juste. La démo rend visible chaque essai.
---
## Le problème

On a un total et une liste de montants, et il faut savoir lesquels le composent. À la main, neuf montants donnent déjà
512 combinaisons possibles.

## Comment ça marche

Le script tient en quelques dizaines de lignes et n'utilise que la bibliothèque standard. `itertools.combinations` produit
toutes les combinaisons, de la plus petite à la plus grande. Chaque somme est arrondie à deux décimales avant d'être
comparée à la cible, pour que les restes du calcul en virgule flottante ne fassent pas manquer un résultat. La première
combinaison qui convient est affichée et le script s'arrête.

La méthode est la plus directe : tout construire, puis tout essayer. Le nombre de combinaisons double à chaque nombre
ajouté, ce qui convient à une petite liste et pas à une grande.

## Dans la démo

- La recherche démarre seule : les réglettes s'additionnent jusqu'à la cible.
- Changez un montant ou la cible, puis relancez.
- « Un essai » avance d'une combinaison à la fois.
- La carte montre la somme de chaque combinaison, dans l'ordre des essais. Un clic permet d'en revoir une.

## Bilan

Un petit outil. Pour de longues listes, il faudrait produire les combinaisons au fil de l'eau et écarter tôt les sommes qui
dépassent la cible.
