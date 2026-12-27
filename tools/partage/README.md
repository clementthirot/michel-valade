# Images de partage et icônes

Ce que l'on voit quand on envoie un lien du site (WhatsApp, iMessage, LinkedIn…), dans l'onglet du navigateur et sur
l'écran d'accueil du téléphone.

```
node tools/partage/images.mjs   # public/partage/*.jpg (1200 × 630)
node tools/partage/icones.mjs   # favicon.ico et public/icones/*.png, depuis public/favicon.svg
```

`images.mjs` demande Playwright et son Chromium (`npm i -g playwright && npx playwright install chromium`, avec
`NODE_PATH=$(npm root -g)`). Photo, cadrage et phrase de chaque image se règlent en haut du fichier.

- Les noms des pièces ne sont pas écrits dans les images : ils sont encore provisoires.
- Rester sous 300 Ko par image, sinon certaines messageries ne l'affichent pas.
- Les messageries gardent l'ancien aperçu en mémoire : après un changement, renommer le fichier
  (`src/data/partage.ts` donne le nom et le texte alternatif) pour qu'il soit repris tout de suite.
