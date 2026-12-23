---
name: verifier-site
description: Vérifier le portfolio avant un commit ou une mise en ligne (types, tests, construction, fuites, navigateur, relecture visuelle). À utiliser après toute modification du site.
---

# Vérifier le site

1. `npm run check` puis `npm test`.
2. `npm run build` : construit le site et cherche les fuites (noms privés, adresses, clés) dans les sources et le résultat.
3. `npm run check:demo -- <slug>` pour une seule démo, `npm run test:e2e` : chaque page et chaque démo, à trois largeurs, avec accessibilité, console et liens.
   `npm run check:firefox` (site lancé) : chaque démo s'ouvre depuis sa fiche dans Firefox, qui refuse des choses qu'Edge accepte.
4. Regarder ce qui a changé : `npm run dev`, puis `node tools/shot.mjs .cache/shots <chemin> <nom> [--dark] [--mobile]
   [--full]`. Clair, sombre, ordinateur, téléphone. Les interdits visuels sont dans `Documentation/development/demos.md`.
5. Mettre en ligne seulement sur ordre explicite : `git push` déclenche la publication.
