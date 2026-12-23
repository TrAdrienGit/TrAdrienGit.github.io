---
tagline: Générer le plan d'une maison, salle par salle, puis vérifier que tout est accessible
short: >-
  Des scripts Unity rassemblés dans un dépôt : un générateur de niveau qui pose des salles sur une grille, les fusionne,
  place murs et portes, puis parcourt le plan depuis l'entrée. Ici, « Dump » désigne ce dépôt de scripts.
---
## Ce que contient le dépôt

Trois fichiers C# : un générateur, la fiche d'une case et la description d'une salle. Il n'y a ni projet Unity complet ni
prefabs. « Dump » veut dire que des scripts ont été rassemblés là, rien n'est extrait d'un jeu.

## Comment ça marche

La méthode `Start()` enchaîne une quinzaine d'étapes. La grille est découpée en blocs carrés, chaque bloc reçoit un type,
quelques blocs du bord sont détruits, puis les voisins de même type fusionnent. Les murs sont d'abord notés comme des
drapeaux sur chaque case, et les portes les remplacent.

Un parcours part ensuite de la porte d'entrée et marque les cases atteignables. S'il en manque, une porte est créée et le
parcours recommence.

## Dans la démo

- Suivez la génération, revenez en arrière ou sautez à une étape de `Start()`.
- Changez la graine et la taille de la grille.
- Ouvrez les cas préparés : accès réparé, génération sans fin, plantage.
- Les graines ne redonnent pas les mêmes plans que Unity.

## Bilan

Un prototype. La vérification ouvre une porte quand des cases restent isolées ; la démo montre aussi les cas qui lui échappent. À
reprendre : traiter l'absence de porte d'entrée et les plans non carrés, puis donner une apparence aux salles.
