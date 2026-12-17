# Cartes de relief (éclairage du cuir à la souris)

Source : photos de matière de Clément (`inputs/photos/texture`, JPG dans le dossier projet `inputs-jpg/texture/`).

```
python3 tools/textures/relief.py IMG_4851.jpg public/textures/grain-pleine-fleur --echelle 1.4
```

Sortie : `public/textures/<nom>-1024.webp` (ordinateur) et `-512.webp` (mobile), tuile raccordable.
Canaux : R,G = normale, B = détail de teinte. Le shader (`LEATHER` dans `src/scripts/fx.ts`) teinte avec `data-leather`.

Choisir une photo prise à plat, lumière régulière, sans reflet brillant : IMG_4851 marche très bien ;
IMG_4863 (lumière rasante + reflets) donne des taches, IMG_4862 est la doublure imprimée (motif, pas de relief).
Pour ajouter une matière : la générer, puis l'inscrire dans `RELIEF` (`fx.ts`) et la viser avec `data-relief="<nom>"`.
