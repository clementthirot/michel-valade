# Catalogue photo

Photos de référence de Clément (iPhone, HEIC, intérieur et extérieur), retraitées en packshots :
objet détouré, posé devant un béton lisse, ombre portée et ombre de contact, lumière douce venant
du haut à gauche. Aucune génération d'objet par IA : la pièce est la vraie, seul le décor change.

## Chaîne (`tools/photos/`)

| Étape | Script | Notes |
|---|---|---|
| HEIC → JPG | `heic.py <dossier HEIC> <sortie>` | `pillow-heif`, orientation EXIF corrigée |
| Détourage | `cut.py birefnet-general <sortie> <img…>` | `rembg` + BiRefNet (≈ 1 Go, ≈ 18 s/image en CPU). Une image par processus : au-delà la mémoire explose |
| Fond béton | `concrete.py <sortie> <graine> [L H]` | procédural : marbrures, sable, bullage, joint de banche, lumière |
| Composition | `compose.py <img> <masque> <fond> <sortie> [options]` | balance des blancs légère, décontamination des bords, ombres, grain |
| Lot | `batch.sh` lit `shots.txt` (`nom|source|options`) | |
| Export web | `export.py <masters> public/photos` | 640/1080/1600 px, AVIF q58 + WebP q80 |

Options utiles de `compose.py` : `--hang` (sac suspendu, la bandoulière sort du cadre),
`--cut-top 0.05` (retire une main en haut), `--erase x0,y0,x1,y1` (rectangle à effacer, en fractions),
`--fill` / `--fillw` (taille de l'objet), `--ground` (hauteur du sol).

Masters 2400 × 3000 et aperçus : dossier projet `catalogue/` (hors dépôt). Détourages PNG pour la 3D :
dossier projet `inputs-jpg/<produit>/detoure/`.

## Scène 3D (`shoot-blender/`)

Toutes les photos du sac (`sac-*`, `scene-sac`) et la galerie d'Aplomb (`scene-*`) sont des images de synthèse.
Le sac est construit par `scripts/sac.py` (28 × 11,5 × 17 cm), ses poses et cadrages sont dans `scripts/shoot_sac.py` :

```
blender -b shoot-blender/shoot_aplomb.blend --python shoot-blender/scripts/shoot_sac.py -- [noms…] [--brouillon]
node tools/photos/scene.mjs [noms…]
```
