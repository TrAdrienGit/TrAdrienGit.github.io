# Mise en ligne

Uniquement sur ordre explicite. Hébergement : GitHub Pages, dépôt public `TrAdrienGit.github.io`, adresse
`https://tradriengit.github.io/`.

## Première fois

1. Vérifier le site (skill `verifier-site`) et relire `git log` : tout l'historique devient public.
2. Créer le dépôt sans l'envoyer : `gh repo create TrAdrienGit/TrAdrienGit.github.io --public`.
3. Choisir la source de publication : `gh api -X POST repos/TrAdrienGit/TrAdrienGit.github.io/pages -f build_type=workflow`.
4. Envoyer : `git remote add origin https://github.com/TrAdrienGit/TrAdrienGit.github.io.git`, puis `git push -u origin main`.
5. Suivre la construction : `gh run watch`. Ouvrir l'adresse, tester le CV, une démo, les deux langues.

## Ensuite

`git push` sur `main` construit, teste et publie (`.github/workflows/site.yml`). Un test en échec bloque la publication.
Quand le site est fermé, la version est testée mais pas publiée : elle le sera à l'ouverture.

## Ouvrir et fermer

`site.cmd` (fenêtre avec un bouton) ou `npm run online -- open`, `closed`, `status`. Il faut `gh`, connecté au compte du
dépôt. Sans ce PC : onglet Actions du dépôt sur GitHub, « switch », « Run workflow ».

- `.github/workflows/switch.yml` fait le changement. Ouvrir publie la dernière version qui a passé les tests, sans les
  relancer.
- Fermé, chaque adresse affiche `closed/index.html`. Le dépôt, lui, reste public, coordonnées comprises.
- L'état n'est écrit nulle part : c'est la page en ligne qui fait foi, par sa balise `<meta name="site">`.
- Un navigateur garde une page dix minutes : une personne déjà venue peut voir l'ancien état pendant ce temps.

## Revenir en arrière

`git revert <commit>` puis `git push`.
