# Metal Nature × Brunette Paris — POC du site

Premier prototype du site de la collaboration (chaises et sacs, métal et cuir, petites séries faites en France).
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
src/data/catalog.ts   Prix, éditions, coloris (source unique, aussi lue par le serveur de paiement)
src/data/pieces.ts    Éditorial des deux pièces (Aplomb, Fermoir) et points d'intérêt 3D
src/lib/              url.ts (u(), contactHref), format.ts, color.ts, checkout.ts
src/scripts/          env.ts, gsap.ts, reveal.ts, text.ts, fx.ts (effets), viewer.ts (three.js), glass*.ts (verre)
src/components/       Header, Footer, Blueprint, Band
src/pages/            Accueil, pièces, commande, artisans, contact, mentions, 404, r/ (QR codes)
```

## Ajouter un modèle 3D

Déposer le fichier compressé dans `public/models/` (l'original dans `assets/models-source/`) puis renseigner `model: u('/models/mon-fichier.glb')` sur la pièce dans `src/data/pieces.ts`.
Sans modèle, la pièce est générée en procédural (chaise ou sac) pour la démo.

## Ce qui reste fictif

Nom de marque (centralisé dans `src/data/site.ts`), cuirs et finitions du nuancier, photographies (rendus 3D dans `public/snaps/` en attendant), mentions légales.
