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

`git push` sur `main` construit, teste et publie. Un test en échec bloque la publication.

## Revenir en arrière

`git revert <commit>` puis `git push`.
