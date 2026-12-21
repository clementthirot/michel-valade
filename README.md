# Istel — POC du site

Premier prototype du site d'Istel, la marque née de la collaboration Metal Nature × Brunette Paris (chaises et sacs, métal et cuir, pièces faites à la commande en France).
Stack : **Astro** (génération statique) · **three.js** (pièces 3D) · **GSAP** + **Lenis** (animations, défilement).

## Lancer le POC

```bash
npm install && npm run dev
```

Puis ouvrir http://localhost:4321. Build statique : `npm run build` (sortie dans `dist/`).

## Organisation et bonnes pratiques

Voir **[docs/guide-dev.md](docs/guide-dev.md)** : arborescence, règles (données uniques, `u()` pour les chemins, mouvement réduit), effets déclaratifs `data-*`, 3D, commande, et vérification par captures avant/après.

En bref :

```
src/pages/        Les pages
src/components/   Les blocs partagés (en-tête, pied de page, photo, plan…)
src/textes/       Les textes, éditables aussi sur /admin
src/data/         Prix et coloris (catalog.ts), pièces et galeries (pieces.ts), photos, polices
src/scripts/      Les animations et la 3D, un dossier par sujet (home, plan, piece, order, scene3d, effects)
src/lib/          Les petites fonctions partagées (liens, formats, paiement)
```

Avant de publier : `npm run check` (types et code inutilisé) puis `npm run build`. `npm run format` met le code en forme.

## Ajouter un modèle 3D

Déposer le fichier compressé dans `public/models/` (l'original dans `assets/models-source/`) puis renseigner `model: u('/models/mon-fichier.glb')` sur la pièce dans `src/data/pieces.ts`.
Sans modèle, la pièce est générée en procédural (chaise ou sac) pour la démo.

## Ce qui reste fictif

Cuirs et finitions du nuancier, mentions légales.
