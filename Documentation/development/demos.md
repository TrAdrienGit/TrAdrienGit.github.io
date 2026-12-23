# Ajouter un projet et sa démo

Contexte complet pour créer la fiche et la démo d'un projet. Exemple à suivre : `demos/level-up/` et
`content/projects/level-up/`. Lire ces fichiers avant de commencer.

## Fichiers d'un projet

| Fichier | Rôle |
|---|---|
| `content/projects/<slug>/project.yaml` | données de la fiche ; le schéma est dans `src/dal/schema.ts` |
| `content/projects/<slug>/fr.md`, `en.md` | accroche, texte court, texte long |
| `demos/<slug>/main.ts` | la démo ; exporte `default function mount(ctx: DemoContext)` |
| `demos/<slug>/*.ts` | son code |
| `demos/<slug>/style.css` | son apparence, chargée par le site : ne pas l'importer dans `main.ts` |
| `demos/<slug>/capture.mjs` | met la démo en scène pour les images (facultatif) |
| `public/media/<slug>/` | `cover.webp` (1600 × 1000) et images de la galerie |
| `tests/unit/demos/<slug>.test.ts` | tests de la logique |

Outils partagés dans `demos/_kit/` : `dom.ts` (`h`, `s`, `announce`), `emblem.ts` (blasons inventés, `hash`), `time.ts`
(`loop`, `wait`), `random.ts` (hasard reproductible), `types.ts`. Ne pas les modifier dans un lot : signaler le besoin.

## Ce qu'une démo doit être

1. **Vraie.** Elle reprend les écrans, les règles et le vocabulaire du projet, lus dans son code. Pas de maquette : chaque
   bouton visible fait quelque chose. Ce que le projet ne fait pas n'est pas inventé.
2. **Comprise en cinq secondes.** À l'ouverture, on voit déjà un état intéressant, avec des données, et l'action principale
   est évidente. Pas d'écran vide, pas d'écran d'accueil, pas de mode d'emploi à lire.
3. **Vivante.** Quelque chose réagit au premier clic ou au survol. Les changements d'état sont animés brièvement (150 à
   500 ms), avec une intention : montrer d'où vient et où va l'information.
4. **Montre la technique.** Là où le projet a un mécanisme intéressant (synchronisation, calcul, protocole, cache), la démo
   le rend visible, sobrement, dans l'interface.
5. **Autonome.** Aucun appel réseau, aucune bibliothèque en dehors de `three` quand elle est demandée. Aucun stockage
   (le cadre l'interdit). Les données fictives sont générées par `random(seed)`.

## Apparence

Le niveau attendu est celui d'un produit fini par un studio. Chaque démo a sa propre identité, prise au projet
d'origine (couleurs, formes), et non un style commun.

- Police : `var(--font)` (Archivo variable, graisse 100 à 900, `font-stretch` 62 % à 125 %). Pas d'autre police.
- Peu de tailles de texte, très contrastées entre elles. Texte courant à 15 px au moins, jamais sous 12,5 px.
- Alignements nets sur une grille, espaces généreux, coins de 3 à 8 px.
- Deux thèmes : variables propres à la démo, redéfinies sous `[data-theme='dark']`. Un projet dont l'identité est
  sombre (jeu, scène 3D) peut garder sa scène sombre dans les deux thèmes ; ses panneaux suivent.
- Contraste AA partout. Une information n'est jamais portée par la couleur seule.

**Interdits, sans exception** : barre ou ombre colorée sur le côté d'un bloc ; grille de cartes toutes identiques ; dégradé
violet ou bleu-violet ; effet de verre ou flou d'arrière-plan ; ombre portée colorée ou lueur ; petites capitales
espacées au-dessus d'un titre ; numéros décoratifs 01/02/03 ; pastille « ● en ligne » décorative ; rangée de gros
chiffres qui ne servent à rien ; emoji en guise d'icônes ; apparition en fondu au défilement ; blocs en pointillés ;
bordure sur tout ; slogans. Une icône se dessine en SVG, d'un trait régulier.

## Contraintes

- La démo remplit `ctx.root` (hauteur du cadre : environ 820 px sur ordinateur, plein écran sur téléphone). Elle marche
  de 340 à 1900 px de large, sans défilement horizontal de la page.
- Clavier et lecteur d'écran : vrais `button`, `input`, `select` avec un nom ; focus visible ; `announce()` pour un
  résultat important. Zones tactiles de 44 px sur téléphone.
- `ctx.root` est déjà le `<main>` de la page : pas de second `main`. Un nom de bouton (`aria-label`) contient le texte
  visible, dans le même ordre. Une zone qui défile a `tabindex: 0` et un nom. Une case d'en-tête vide est un `td`.
- Un panneau qui s'ouvre au bouton prend le clavier s'il contient un champ. Un élément décoratif posé sur la zone de jeu a
  `pointer-events: none`.
- Le visiteur comprend en cinq secondes quoi faire, et sa première action produit un effet visible.
- `ctx.reducedMotion` : aucune animation d'ambiance ; l'état final s'affiche directement.
- Boucle d'animation : toujours `loop()` du kit, qui s'arrête hors de l'écran, et `return false` quand rien ne bouge.
- Textes FR et EN dans un objet `TEXT`, français d'abord. En français : tutoiement interdit, phrases simples, pas de jargon
  inutile, espace insécable avant « : », « ; », « ? », « ! » si le texte peut passer à la ligne.
- Images importées avec `?url` : `import logo from './assets/logo.webp?url'`. Tout le JavaScript d'une démo tient en 60 Ko
  compressés (hors `three`), ses images en 400 Ko.
- Code et commentaires en anglais, TypeScript strict, sans `any`. Logique (calcul, règles) séparée de l'affichage et
  testée. Aucun `innerHTML` avec du texte variable.

## Données et droits

- Tout est inventé : noms, adresses, chiffres. Aucune donnée réelle, aucun pseudo, aucune adresse de serveur, aucun chemin
  personnel trouvé dans les dépôts (`npm run leaks` le contrôle). Seul nom de personne permis : celui du CV.
- Aucun visuel, nom de créature, personnage ou logo de Pokémon, Minecraft, League of Legends ou d'une autre marque
  dans une démo. Des créatures inventées et `emblem()` les remplacent. Le texte peut nommer le jeu concerné.
- Les textes du site ne marquent pas le genre de la personne qui présente ses projets : « J'ai conçu » convient,
  « je suis passionné(e) » non.

## Écrire la fiche

- `tagline` : ce que le projet permet, 110 caractères au plus. `short` : deux ou trois phrases, 40 à 420 caractères.
- Texte long, environ 200 à 350 mots, avec trois ou quatre titres `##` parmi : le problème, comment ça marche, les choix
  techniques, dans la démo (liste de ce qu'il faut essayer), bilan. Pas de première personne ni de souvenir prêté : « le projet », « à reprendre ». Adapter au projet, ne pas tout remplir.
- Écrit pour un recruteur technique : des faits vérifiables lus dans le dépôt (architecture, nombre de tests, volumes),
  des décisions et leurs raisons. Ni superlatif, ni promesse, ni fait inventé. Un petit projet se présente comme tel.
- Phrases directes. Pas de « non seulement… mais aussi », pas de tiret long, pas de liste de trois adjectifs.
- L'anglais est une vraie version anglaise, pas un mot à mot.
- `field` : aplat de couleur de la fiche. Franc, propre au projet, avec une encre d'un contraste d'au moins 4,5.
- `frameworks` : noms courts et réutilisés d'un projet à l'autre (« Spring Boot », « MySQL », « NumPy », « OpenCV »…).

## Vérifier

Le serveur tourne déjà sur `http://localhost:4321` (ne pas en lancer un autre).

```bash
node tools/shot.mjs <dossier de sortie> demo/<slug>/ <nom> [--dark] [--mobile] [--full] [--wait=2000]
npm run capture -- <slug>
npx vitest run tests/unit/demos/<slug>.test.ts
npm run check:demo -- <slug>
npx astro check
```

1. Regarder chaque capture (ordinateur et téléphone, clair et sombre) et corriger jusqu'à ce que rien ne dépasse, ne se
   chevauche ni ne paraisse vide. Au moins deux passes.
2. Écrire un petit script Playwright temporaire (dans le scratchpad, avec `tools/browser.mjs`) qui clique sur chaque
   commande de la démo, et vérifier qu'il n'y a aucune erreur dans la console.
3. `npm run check:demo` ne signale rien. Un autre lot peut recharger la page pendant une capture : recommencer.
4. La couverture montre la démo dans son meilleur état, sans curseur ni infobulle qui cache l'essentiel.
