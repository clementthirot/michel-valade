# Guide de développement

Bonnes pratiques pour faire évoluer le site Istel (Metal Nature × Brunette Paris) sans casser ce qui existe.
À lire avant toute nouvelle page, tout nouvel effet ou tout branchement (paiement, CMS, photos).

## 1. Le périmètre, en une phrase

Un site statique Astro, **thème clair uniquement** (blanc-gris), **deux pièces** (la chaise Aplomb, le sac Fermoir), une page **Les artisans**, un **parcours de commande** prêt pour Stripe, et des effets matière (métal, cuir) en WebGL.

Les pièces retirées (galerie, entreprises, Halte, Lame) et l'ancienne page atelier ne survivent que sous forme de redirections dans `astro.config.mjs`. Ne pas les réintroduire sans décision explicite.

## 2. Où est quoi

```
src/
  pages/            Une page = un fichier .astro (markup + style). Son script ne fait qu'appeler scripts/<page>/.
  components/       Header, Footer, PageTransition, Photo, FicheScene (galerie ou 3D de la fiche), Plan, ContactCard.
  layouts/          Base.astro : <head>, SEO, et démarrage des scripts communs à toutes les pages.
  textes/           Tous les textes (*.json), éditables sur /admin.
  data/
    catalog.ts        Source unique des PRIX, COLORIS, délais, mode (commande / précommande). Aussi lu par le serveur.
    pieces.ts         Les deux pièces : photos, galerie, modèle 3D, points d'intérêt. Lit textes/ et catalog.ts.
    photos.ts         Liste des photos et leurs textes alternatifs.
    plan-drawings.ts  Dessins du plan de l'accueil, en centimètres.
    swatches.ts       Nuancier de la page des artisans.
    site.ts, typo.ts  Nom de marque et maisons ; polices du site.
  lib/              Fonctions sans affichage : url.ts (u, contactHref, orderHref), format.ts, texte.ts (riche),
                    checkout.ts (paiement), color.ts, math.ts, typo/ (polices).
  scripts/
    env.ts            reduce, mobile, coarse, fontsReady, params, debug : lus une fois.
    gsap.ts, dom.ts   GSAP et ses plugins ; query() et queryAll().
    reveal.ts         Défilement doux (Lenis), .reveal et data-r1.
    effects/          Effets déclarés par des attributs data-* (§6) : text, sections, leather, veil.
    home/             Ouverture épinglée de l'accueil (index.ts décrit l'enchaînement, scroll-timeline.ts le détaille).
    plan/             Section « Le plan » de l'accueil : grille, planche, tracé, zoom sur les portraits.
    piece/            Fiche produit : onglets photos / 3D, coloris, descriptif collant, modèle.
    order/            Formulaire de commande et page de remerciement.
    scene3d/          Scène three.js (§7) : viewer, caméra, lumières, chargement, sac, bandoulière, points d'intérêt.
    scroll-follow.ts  Animation qui suit le scroll sans aller plus vite que sa durée.
    stitching.ts      Relief des coutures, commun au sac 3D et au cuir en WebGL.
    pointer-light.ts  Reflet qui suit la souris (nuancier).
    typo-lab/         Panneau d'essai des polices (?typo), jamais chargé par un visiteur.
  styles/global.css   Couleurs, polices, classes communes.
functions/          Exemple de fonction serveur Stripe (hors build, non branchée).
public/             models/ (GLB), draco/, photos/, textures/, fonts/, admin/ (éditeur de textes), partage/ (images d'aperçu des liens), icones/, favicon.svg.
assets/models-source/  GLB d'origine, non compressés (archive ; ne pas servir).
shoot-blender/, tools/  Scènes Blender des photos et des modèles, traitement des images.
docs/               Ce guide, paiement, photos, textes, typographies, anciennes captures.
```

Par où commencer pour changer…

| Je veux changer | Fichier |
|---|---|
| un texte | `/admin`, ou `src/textes/*.json` |
| l'image d'aperçu d'un lien, la favicon | `tools/partage/` (mode d'emploi dans son README) |
| un prix, un coloris, un délai | `src/data/catalog.ts` |
| les photos ou l'ordre de la galerie | `src/data/pieces.ts` |
| une couleur, un espacement commun | `src/styles/global.css` |
| le rythme de l'ouverture de l'accueil | `src/scripts/home/scroll-timeline.ts` |
| l'inclinaison du tube et le masque des images | `src/scripts/home/ribbon-mask.ts` |
| la longueur de scroll de l'ouverture (ordinateur, mobile) | `SCROLL` dans `src/scripts/home/hook-pin.ts` |
| les angles de caméra de l'accueil | `VIEWS` dans `src/scripts/home/chair-stage.ts` |
| les angles de caméra d'une fiche | `src/scripts/piece/model-view.ts` |
| l'écran de chargement de l'accueil | `src/components/Sketch.astro` (tracé), `src/scripts/home/sketch.ts` (chaise, sortie) |
| la taille du cadre d'ouverture | `.sketch-frame` dans `src/components/Sketch.astro` |
| la lumière de la 3D | `src/scripts/scene3d/studio.ts` |
| la souplesse de la bandoulière | `src/scripts/scene3d/strap.ts` |

## 3. Règles d'or

1. **Ne pas changer le rendu par accident.** Toute refonte « technique » se vérifie par captures avant/après (§9).
2. **Une donnée, un seul endroit.** Un prix, une taille d'édition, un coloris, un nom de marque ne s'écrivent qu'une fois (`catalog.ts`, `site.ts`). Les pages les lisent.
3. **Tout chemin interne passe par `u()`** : liens, images, GLB, Draco, service worker. Sinon le site casse sur GitHub Pages (base `/michel-valade`). Pour le contact, utiliser `contactHref('rendez-vous' | 'devis' | 'question', slug?)`.
4. **Le mouvement réduit est un mode de premier rang**, pas un cas d'erreur : chaque effet a un état final fixe et lisible (`if (reduce) return;` ou état final appliqué tout de suite).
5. **Le site fonctionne sans JavaScript** : contenu lisible, liens et formulaires utilisables. Les effets s'ajoutent par-dessus (classe `.js` posée par `Base.astro`).
6. **Pas de nouvelle dépendance** sans raison forte. La stack est Astro, three.js, GSAP, Lenis : elle suffit.

## 4. Styles et thème

- **Thème clair uniquement.** Les noms de tokens sont historiques : `--ink` est le **fond** clair, `--bone` est l'**encre** du texte. Ne pas les « corriger » à la main : un renommage se fait en une passe, partout, avec captures.
- Tokens dans `src/styles/global.css` : `--ink`, `--ink-2`, `--bone`, `--bone-dim`, `--line`, `--ivoire`, `--encre`, `--pierre`, `--filet`, `--cognac`, `--sable`, polices `--serif` / `--sans` / `--mono`, `--gutter`, `--ease`. **Pas de couleur en dur** dans une page si un token existe.
- Ambiances de section : `.light` (blanc-gris, objets 3D), `.warm` (ivoire, texte plus chaud). Ces classes redéfinissent les tokens ; une section n'en porte qu'une.
- Classes communes dans `global.css` : `.display`, `.h2`, `.lead`, `.eyebrow`, `.mono`, `.muted`, `.wrap`, `.section`, `.btn`, `.btn.solid`, `.link-line`, `.reveal`. Les réutiliser plutôt que recopier leurs déclarations dans un `<style>` de page.
- Styles de page dans le `<style>` scoped de la page. Pour viser une classe posée par le layout ou en JS (`.js`, `.intro`, `.menu-open`), écrire `:global(.js) .ma-classe` : sinon Astro ajoute l'attribut de scope et la règle ne s'applique jamais.
- **Point de rupture unique : 900 px** (`BP_MOBILE` dans `env.ts`, `@media (max-width: 900px)` en CSS). Les autres valeurs (640, 380 dans le header) sont des ajustements locaux.
- **Téléphones** : `:hover` toujours dans `@media (hover: hover)` (sinon l'état reste collé après un toucher). Sur l'accueil, les fonds épinglés font `100lvh` et les textes restent dans `100svh` (`--bar` : la barre d'adresse). Mesurer un élément épinglé après une rotation : `onSizeChange` (`scripts/layout-change.ts`), pas `resize`. Vérifier à 390 × 664 (iPhone, barre visible), 320 × 568 et 844 × 390.

## 5. Données produit

- Ajouter ou modifier un **prix, une édition, un coloris** : `src/data/catalog.ts` uniquement (`unitAmount` en centimes). `pieces.ts`, les fiches, la commande et la fonction serveur suivent.
- Modifier un **texte** : `src/textes/*.json` (ou `/admin`). Un **point d'intérêt, un modèle, une photo** : `src/data/pieces.ts`. Les coordonnées des points d'intérêt se calent avec `?debug=hs` (clic sur la pièce, coordonnées locales dans la console).
- Le premier coloris du sac est celui de la texture du GLB (pas de teinte) ; les suivants teintent le shader.
- Statuts : `commande` (réalisée à la commande), `avenir` (précommande). Le sac n'est **jamais** « Disponible » tant qu'il n'est pas prêt.
- Textes encore provisoires (à ne pas présenter comme définitifs) : cuirs et finitions du nuancier, délais B2B. Pas de citation d'artisan inventée.

## 6. Scripts et animations

- Importer GSAP **depuis `src/scripts/gsap.ts`**, jamais depuis `gsap/...` (les plugins sont enregistrés une seule fois). En CSS, la courbe commune est `var(--ease)`.
- Importer `reduce`, `mobile`, `coarse`, `fontsReady`, `params`, `debug` **depuis `src/scripts/env.ts`**. Seul un `<script is:inline>` (exécuté avant le bundle) relit `matchMedia` lui-même.
- **Effets déclaratifs d'abord.** Un effet réutilisable se déclare dans le markup et se branche dans `initEffects()` (`scripts/effects/index.ts`) :

| Attribut / classe | Effet | Où le brancher |
|---|---|---|
| `.reveal` | apparition douce au scroll | `reveal.ts` |
| `data-r1` | lignes qui montent dans un masque | `reveal.ts` |
| `data-chars` | lettres qui sortent du flou | `effects/text.ts` |
| `data-blur` (ou `data-blur="el"` pour un bloc entier ; `data-blur-delay` en s) | flou + translation, ligne par ligne | `effects/text.ts` |
| `data-words` | paragraphe qui se remplit mot à mot | `effects/text.ts` |
| `data-curtain` | la section monte par-dessus la précédente | `effects/sections.ts` |
| `data-parallax` (sur le cadre de l'image, dimensions fixes) | l'image, agrandie de 12 %, glisse dans son cadre | `effects/sections.ts` + `global.css` |
| `canvas[data-leather="#hex"]` (+ `data-tile`, `data-bump`, `data-sheen`, `data-flat`, `data-stitch`, `data-light-x/y`, hôte `data-leather-host`) | cuir photographié éclairé à la souris (carte de relief `public/textures/`, générée par `tools/textures/relief.py`) ; tactile : la lumière glisse au scroll ; mouvement réduit : image fixe | `effects/leather.ts` |

- **Images** : toujours dans un cadre rectangulaire net, avec au choix `data-parallax`, `data-blur="el"` et, sur un lien, un zoom discret au survol (`transform: scale(1.03)` : le parallaxe utilise `scale` / `translate`, les deux se cumulent sans conflit).
- **Boutons** : un seul effet au survol, le changement de couleur de `.btn` (`--btn-on`, `--btn-on-txt` dans `global.css`), identique pour `.btn.solid`. Ne pas en ajouter un second dans une page.
- Changer la teinte d'un cuir depuis une page : `leatherOf(canvas)?.setColor(hex)` (import depuis `scripts/effects`).
- Un nouvel effet WebGL doit : couper son rendu hors écran (`IntersectionObserver`) et quand l'onglet est caché, plafonner sa résolution (`devicePixelRatio` ≤ 1,5–2), avoir un état fixe en mouvement réduit, et ne rien casser si WebGL est absent (`createShaderCanvas` ne renvoie rien).
- Ordre de démarrage : les scripts de page s'exécutent d'abord (le pin de la home doit exister), puis `Base.astro` lance `initEffects()` au `load`, puis `ScrollTrigger.refresh()`.
- Pas de code « au cas où » : un attribut `data-*` géré en JS mais absent du markup est du code mort. Le supprimer avec l'élément qui l'utilisait.

## 7. 3D (three.js)

- Un seul `WebGLRenderer` par page, créé par `Viewer`. Ne pas créer de second contexte pour la même scène.
- Modèles : `public/models/*.glb`, compressés (Draco + WebP). Garder l'original dans `assets/models-source/`. Le chargement passe par `ModelLoader` (`scene3d/models.ts` : échelle, pose au sol, plan de coupe, ombres) ; seule la matière change d'une pièce à l'autre.
- Les replis procéduraux (`scene3d/fallback-models.ts`) ne servent que si le GLB ne charge pas. Ne pas les faire évoluer : remplacer le GLB.
- Les deux modèles sont **modélisés dans Blender par script**, d'après les photos de Clément : `assets/models-source/chair-blender.py` et `bag-blender.py` (textures : `bag-textures.py`). Pour les reconstruire : `pip install bpy==4.2.0` (Python 3.11), exécuter le script puis exporter en GLB, et compresser avec `gltf-transform webp` puis `gltf-transform draco`.
- **Le sac servi sur le site** vient maintenant de `shoot-blender/scripts/sac_web.py` (même construction que les photos, `sac.py`, aux cotes réelles) : `blender -b --python shoot-blender/scripts/sac_web.py` réécrit `public/models/bag.glb`, déjà compressé. `assets/models-source/bag-ancien.glb` fournit les textures du cuir : ne pas le supprimer. Si le contour ou les cotes changent, reporter les constantes dans `scene3d/bag-shape.ts` (collisions de la sangle).
- Matières nommées, lues par `scene3d/models.ts` : `metal` (acier), `cuir` (le coloris du sac change sa couleur), `tranche`, `doublure`, `patin`. Ne pas les renommer sans mettre à jour ce fichier.
- Le couvercle du sac est le nœud `couvercle`, pivot sur la charnière : `Viewer.setBagOpen(true|false)` l'anime (bouton « Ouvrir le sac » de la fiche).
- Les rendus 3D fixes (`public/snaps/`) ont été remplacés par les photos (§7 bis). Les images d'aperçu des liens et les icônes se refont avec `tools/partage/`. Pour refaire un rendu studio des GLB source : `assets/models-source/snaps-cycles.py` (Cycles, fond transparent).

### Écran de chargement de l'accueil

- Au premier chargement de la visite, l'ouverture se dessine en plan technique, puis le vrai cadre monte et remplace le dessin. Aux visites suivantes de l'accueil (même onglet), l'ouverture habituelle se joue. Pour le revoir : `?croquis` à la fin de l'adresse.
- La chaise au trait est calculée depuis les GLB, dans l'angle de la vue `opening` : si un GLB ou cet angle change, relancer `tools/croquis/` (voir son README), sinon le dessin et la pièce ne se superposent plus.

## 7 bis. Photos

- Les photos sont dans `public/photos/<nom>-<largeur>.<avif|webp>` (largeurs 640, 1080, 1600, format 4:5). Liste et textes alternatifs : `src/data/photos.ts` (source unique).
- Toujours passer par le composant `<Photo name="…" sizes="…" />` : il sert l'AVIF puis le WebP avec `srcset`. Indiquer un `sizes` juste (la largeur réelle à l'écran) pour que le navigateur prenne la bonne taille.
- Le `<picture>` est en `display: contents` : dans un `<style>` de page, viser l'image avec `:global(img)` (ex. `.tile :global(img)`), car elle appartient au composant.
- Dans un cadre `data-parallax`, l'image remplit le cadre (`width: 100%; height: 100%; object-fit: cover`).
- Photo principale et galerie d'une pièce : champs `photo` et `gallery` dans `pieces.ts`. La galerie est une suite de blocs (une ou deux colonnes d'images, formats, cadrages) : voir les types `Bloc` et `Shot`.
- Pour ajouter une photo : partir d'un master 2400 × 3000 (détourage, fond béton, ombre), exporter les 3 largeurs dans les 2 formats, ajouter une entrée dans `photos.ts`. La chaîne de traitement est décrite dans `docs/photos.md`.

## 8. Commande et paiement

- Le parcours `/commande/<slug>` est **prêt pour Stripe** mais tourne en mode démo tant que `PUBLIC_CHECKOUT_PROVIDER` ne vaut pas `stripe`. Détails : `docs/stripe-checkout.md`.
- **Jamais de prix envoyé par le navigateur** : le client n'envoie que `{ slug, quantity, variant }`, le serveur relit `catalog.ts`.
- Une nouvelle pièce vendable = une entrée dans `catalog.ts` (avec ses `stripePriceId`), puis son éditorial dans `pieces.ts`. Les pages de commande se génèrent seules.

## 9. Vérifier avant de pousser

1. `npm run check` (types, variables et imports inutilisés) et `npm run build` sans erreur ; `npm run format` met le code en forme.
2. Captures avant/après, au même commit de départ, en deux tailles (1440 × 900 et 390 × 844), avec et sans `prefers-reduced-motion`. En mouvement réduit le rendu est déterministe : une refonte technique doit donner **0 pixel de différence**. Astuces : avec `?debug`, `__home.setProgress(0.5)` et `__plan.setProgress(0.5)` figent les deux sections épinglées de l'accueil ; swiftshader est lent, garder `deviceScaleFactor: 1`.
3. Parcours clavier (menu, points d'intérêt, coloris, formulaire) et lecture sans JavaScript.
4. Console sans erreur sur toutes les pages.
5. Test sous base path : `BASE_PATH=/michel-valade npm run build` puis vérifier qu'aucun lien ne pointe à la racine.

## 10. Git et revues

- On travaille directement sur `main`. Chaque push sur `main` met le site en ligne (GitHub Pages) : ne pousser que ce qui est prêt.
- Message de commit en français, qui dit ce qui change pour le site.
- Les captures vont dans `docs/captures-vN/` en WebP (pas de PNG de plusieurs Mo dans le dépôt).

## 11. Écrire du code ici

- **Une fonction fait une chose, et son nom la dit.** Le fichier `index.ts` d'un dossier se lit comme un sommaire ; le détail est dans les fichiers voisins.
- Noms de fonctions et de variables en anglais, sauf les typographies (`lib/typo`, `typo-lab`) et les clés de données, en français.
- Un commentaire explique **pourquoi**, jamais ce que la ligne dit déjà. Une valeur réglée à l'œil porte un nom plutôt qu'un commentaire.
- Les éléments de page sont recherchés à un seul endroit : `elements.ts` dans `home/`, `plan/` et `piece/`.
- `instrumenter` et `amorcerLabo` (`lib/typo`) sont recopiées telles quelles dans la page : elles ne peuvent rien importer.

Pistes, à traiter à part : la section matière de la fiche et la carte de contact déclarent des cuirs proches ; les promesses de service (livraison, réparation, réponse sous 48 h) sont répétées sur plusieurs pages.

## Textes et typographies

- Les textes sont dans `src/textes/*.json`, éditables en ligne sur `/admin` (Sveltia CMS) : `docs/editer-les-textes.md`. Les afficher avec `riche()` (`src/lib/texte.ts`), qui gère l'italique, les liens et les espaces insécables.
- Les polices se règlent dans `src/data/typo.ts`. Pour en essayer : `?typo` dans l'adresse, `docs/typographies.md`.
- Chaise 3D : exportée de la scène Blender par `shoot-blender/scripts/chaise_web.py`. Après un export, augmenter `?v=` dans `pieces.ts`.
