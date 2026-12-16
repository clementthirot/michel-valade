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
