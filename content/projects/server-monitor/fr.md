---
tagline: Surveiller et piloter un serveur Linux personnel depuis une page web privée
short: >-
  Une page web qui montre l'état d'une machine (processeur, mémoire, températures, disques, journaux) et permet
  d'allumer ou de relancer ses services. Elle n'est joignable que par un réseau privé.
---
## Le problème

Un serveur sans écran ne dit rien quand il chauffe, quand un service tombe ou quand un disque se remplit. Cette page
réunit ces réponses et les quelques commandes utiles, sans ouvrir de terminal.

## Comment ça marche

Un seul programme Python, construit sur le serveur HTTP de la bibliothèque standard, avec psutil pour seule dépendance.
Il lit `/proc` et `/sys`, interroge `systemd`, `journalctl`, `smartctl` et Docker Compose, puis répond en JSON à une page
unique, sans étape de construction. La température et la batterie sont relevées chaque minute dans SQLite et gardées
trente jours. Un navigateur de fichiers, à la manière de WinDirStat, garde l'analyse du disque en mémoire et la dessine
en carte de rectangles.

## Les choix techniques

La page agit sur la machine, donc elle refuse par défaut. Elle n'écoute que sur le réseau privé Tailscale et rejette les
autres adresses. Seuls les services d'une liste blanche sont visibles, certains sont protégés. Chaque commande exige un
en-tête qu'un site tiers ne peut pas envoyer, et l'arrêt de la machine demande en plus une confirmation.

Un rallumage automatique complète l'ensemble : l'alarme de l'horloge matérielle est sans cesse repoussée. Si le serveur
s'arrête sans qu'on l'ait demandé, elle finit par sonner et le redémarre.

## Dans la démo

La machine, ses services et ses chiffres sont inventés.

- Un service est en erreur à l'ouverture : « Allumer » le relance.
- Allumez la transcription puis la génération d'images, et suivez les courbes, les alertes et le journal thermique.
- Éteignez le cloud, redémarrez ou éteignez le serveur.
- Parcourez le disque dans le navigateur.

## Ce que j'en retire

C'est un petit outil personnel, sans suite de tests dans son dépôt. L'essentiel du travail a porté sur ce que la page
n'a pas le droit de faire.
