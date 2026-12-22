# Croquis de l'écran de chargement

`src/data/croquis.json` contient la chaise et le sac au trait, en coordonnées de la scène 3D (mm). L'accueil les
projette avec la caméra de l'ouverture : le dessin et le modèle se superposent exactement.

À refaire si un GLB change, ou si la vue `opening` (`src/scripts/home/chair-stage.ts`) change d'angle :

```
npm run dev
node tools/croquis/croquis.mjs            # ou suivi de l'adresse du site
```

Il faut Playwright et son Chromium (`npm i -g playwright && npx playwright install chromium`, avec `NODE_PATH=$(npm root -g)`).

- `trait.mjs` : arêtes visibles des modèles (bords, plis, contour), mises bout à bout et simplifiées.
- `tressage.mjs` : bords des lanières, relevés à la main sur un rendu ; à relever de nouveau si la chaise change.
