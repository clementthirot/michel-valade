# Metal Nature × Brunette Paris — POC du site

Premier prototype du site de la collaboration (chaises et sacs, métal et cuir, petites séries faites en France).
Stack : **Astro** (génération statique) · **three.js** (pièces 3D) · **GSAP** (animations).

## Lancer le POC

```bash
npm install && npm run dev
```

Puis ouvrir http://localhost:4321. Build statique : `npm run build` (sortie dans `dist/`).

## Organisation

```
src/
  data/pieces.ts        Modèle « pièce » (calqué sur le futur schéma Keystatic) + pièces d'exemple
  scripts/viewer.ts     Viewer three.js : charge un GLB (Draco) ou génère la pièce en procédural
  scripts/reveal.ts     Apparitions au scroll (GSAP ScrollTrigger)
  styles/global.css     Tokens de la direction artistique (graphite / ivoire, Instrument Serif, Geist)
  layouts/Base.astro    Layout, SEO de base, JSON-LD, noindex tant que le domaine est provisoire
  components/           Header (menu presque caché), Footer
  pages/                Accueil, galerie, fiche pièce, atelier, entreprises, contact, mentions, 404
public/                 llms.txt, robots.txt, manifest PWA, models/ (GLB)
```

## Ajouter un modèle 3D

Déposer le fichier dans `public/models/` puis renseigner `model: '/models/mon-fichier.glb'` sur la pièce dans `src/data/pieces.ts`.
Sans modèle, la pièce est générée en procédural (chaise ou sac) pour la démo.

## Ce qui reste fictif

Noms des pièces, prix, citations des artisans (marquées « provisoires »), portraits et photos macro (textures CSS en attendant les vraies prises de vue), nom de marque et mentions légales.
