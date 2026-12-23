# Applications d'origine

Certaines démos ne sont pas des reconstitutions : c'est l'application du dépôt public, compilée pour le navigateur.
`npm run originals -- <projet>` récupère le commit fixé dans `originals.json`, compile l'application et place le résultat
dans `public/originals/<projet>/`, qui est commité. Le site se construit donc sans dépendre d'un autre dépôt.

- `<projet>/overlay/` : fichiers ajoutés au résultat (données d'exemple, remplacement de ce que le navigateur n'a pas).
- `replace` dans `originals.json` : remplacements de texte dans le résultat, chacun obligatoire.

Pour suivre une nouvelle version : changer `commit`, relancer la commande, tester la démo, commiter.

UI Designer : son aperçu s'exécute dans un cadre `blob:`, qui hérite de la politique de sécurité de la page. Les scripts en
ligne y sont donc permis ; le cadre lui-même reste isolé (`sandbox` sans `allow-same-origin`).
