# Guide de développement

Bonnes pratiques pour faire évoluer le site Metal Nature × Brunette Paris sans casser ce qui existe.
À lire avant toute nouvelle page, tout nouvel effet ou tout branchement (paiement, CMS, photos).

## 1. Le périmètre, en une phrase

Un site statique Astro, **thème clair uniquement** (blanc-gris), **deux pièces** (la chaise Aplomb, le sac Fermoir), une page **Les artisans**, un **parcours de commande** prêt pour Stripe, et des effets matière (verre, métal, cuir) en WebGL.

Les pièces retirées (galerie, entreprises, Halte, Lame) et l'ancienne page atelier ne survivent que sous forme de redirections dans `astro.config.mjs`. Ne pas les réintroduire sans décision explicite.

## 2. Où est quoi

```
src/
  data/
    catalog.ts      Source unique des PRIX, ÉDITIONS, COLORIS, délais, mode (commande / précommande).
                    Pur TypeScript : aussi importé par la fonction serveur de paiement.
    pieces.ts       Éditorial des pièces (textes, points d'intérêt 3D, entretien, modèle GLB).
                    Lit prix, édition et coloris dans catalog.ts : ne jamais les recopier.
    site.ts         Nom de marque (provisoire) et libellé de collection.
  lib/
    url.ts          u(path) : préfixe le base path (GitHub Pages). contactHref(motif, piece?).
    format.ts       pad(n) → « 03 », formatAmount(centimes) → « 250 € ». Pur (serveur OK).
    color.ts        hexToRgb(hex) pour les uniforms WebGL.
    checkout.ts     Démarrage du paiement côté navigateur (démo ou Stripe).
  scripts/
    env.ts          reduce, mobile, coarse, fontsReady, params, debug : lus une fois.
    gsap.ts         gsap, ScrollTrigger, SplitText (plugins enregistrés une seule fois), EASE.
    reveal.ts       Lenis + apparitions .reveal ; lance les recettes de texte.
    text.ts         Recettes de texte R1–R4 (lignes masquées, compteur, bande, mot qui change).
    fx.ts           Effets déclaratifs (data-*) : voile, cuir procédural, arche, rideau, plan, image en verre.
    viewer.ts       Viewer three.js (chaise + sac, rig caméra, points d'intérêt, plan de coupe).
    glass.ts        Mur de verre cannelé du header (passe post sur le viewer).
    glass-glsl.ts   GLSL du verre, partagé par glass.ts et l'image en verre de fx.ts.
  components/       Header, Footer, Blueprint (plan SVG de la chaise), Band (bande de texte).
  layouts/Base.astro  <head>, SEO, JSON-LD, et démarrage des scripts globaux.
  pages/            Accueil, pieces/[slug], commande/[slug], commande/merci, artisans, contact,
                    mentions-legales, 404, r/[code] (QR codes), sw.js.
functions/          Exemple de fonction serveur Stripe (hors build, non branchée).
public/             models/ (GLB), draco/, photos/ (catalogue photo AVIF + WebP), snaps/og.jpg, llms.txt.
assets/models-source/  GLB d'origine, non compressés (archive ; ne pas servir).
docs/               Ce guide, stripe-checkout.md, v4-creative-coding.md, rapport et captures.
```

## 3. Règles d'or

1. **Ne pas changer le rendu par accident.** Toute refonte « technique » se vérifie par captures avant/après (§9).
2. **Une donnée, un seul endroit.** Un prix, une taille d'édition, un coloris, un nom de marque ne s'écrivent qu'une fois (`catalog.ts`, `site.ts`). Les pages les lisent.
3. **Tout chemin interne passe par `u()`** : liens, images, GLB, Draco, service worker. Sinon le site casse sur GitHub Pages (base `/michel-valade`). Pour le contact, utiliser `contactHref('rendez-vous' | 'devis' | 'question', slug?)`.
4. **Le mouvement réduit est un mode de premier rang**, pas un cas d'erreur : chaque effet a un état final fixe et lisible (`if (reduce) return;` ou état final appliqué tout de suite).
5. **Le site fonctionne sans JavaScript** : contenu lisible, liens et formulaires utilisables. Les effets s'ajoutent par-dessus (classe `.js` posée par `Base.astro`).
6. **Pas de nouvelle dépendance** sans raison forte. La stack est Astro, three.js, GSAP, Lenis : elle suffit.

## 4. Styles et thème

- **Thème clair uniquement.** Les noms de tokens sont historiques : `--ink` est le **fond** clair, `--bone` est l'**encre** du texte. Ne pas les « corriger » à la main : un renommage se fait en une passe, partout, avec captures.
- Tokens dans `src/styles/global.css` : `--ink`, `--ink-2`, `--bone`, `--bone-dim`, `--line`, `--ivoire`, `--encre`, `--pierre`, `--filet`, `--cognac`, `--laiton`, polices `--serif` / `--sans` / `--mono`, `--gutter`, `--ease`. **Pas de couleur en dur** dans une page si un token existe.
- Ambiances de section : `.light` (blanc-gris, objets 3D), `.warm` (ivoire, texte plus chaud). Ces classes redéfinissent les tokens ; une section n'en porte qu'une.
- Classes communes dans `global.css` : `.display`, `.h2`, `.lead`, `.eyebrow`, `.mono`, `.muted`, `.wrap`, `.section`, `.btn`, `.btn.solid`, `.link-line`, `.reveal`. Les réutiliser plutôt que recopier leurs déclarations dans un `<style>` de page.
- Styles de page dans le `<style>` scoped de la page. Pour viser une classe posée par le layout ou en JS (`.js`, `.intro`, `.menu-open`), écrire `:global(.js) .ma-classe` : sinon Astro ajoute l'attribut de scope et la règle ne s'applique jamais.
- **Point de rupture unique : 900 px** (`BP_MOBILE` dans `env.ts`, `@media (max-width: 900px)` en CSS). Les autres valeurs (640, 380 dans le header) sont des ajustements locaux.

## 5. Données produit

- Ajouter ou modifier un **prix, une édition, un coloris** : `src/data/catalog.ts` uniquement (`unitAmount` en centimes). `pieces.ts`, les fiches, le comparatif, la commande et la fonction serveur suivent.
- Ajouter un **texte, un point d'intérêt, un modèle** : `src/data/pieces.ts`. Les coordonnées des points d'intérêt se calent avec `?debug=hs` (clic sur la pièce, coordonnées locales dans la console).
- Le premier coloris du sac est celui de la texture du GLB (pas de teinte) ; les suivants teintent le shader.
- Statuts : `commande` (réalisée à la commande), `avenir` (précommande). Le sac n'est **jamais** « Disponible » tant qu'il n'est pas prêt.
- Textes encore provisoires (à ne pas présenter comme définitifs) : nom de marque, cuirs et finitions du nuancier, délais B2B. Pas de citation d'artisan inventée.

## 6. Scripts et animations

- Importer GSAP **depuis `src/scripts/gsap.ts`**, jamais depuis `gsap/...` (les plugins sont enregistrés une seule fois). Courbes : `EASE.out` (`expo.out`), `EASE.inOut`, `EASE.soft`, ou `var(--ease)` en CSS.
- Importer `reduce`, `mobile`, `coarse`, `fontsReady`, `params`, `debug` **depuis `src/scripts/env.ts`**. Seul un `<script is:inline>` (exécuté avant le bundle) relit `matchMedia` lui-même.
- **Effets déclaratifs d'abord.** Un effet réutilisable se déclare dans le markup et se branche dans `initFx()` (`fx.ts`) ou `autoText()` (`text.ts`) :

| Attribut / classe | Effet | Où le brancher |
|---|---|---|
| `.reveal` | apparition douce au scroll | `reveal.ts` |
| `data-r1` | lignes qui montent dans un masque | `text.ts` |
| `.ctr[data-auto]` | compteur mécanique | `text.ts` |
| `.band` (composant `Band`) | bande de texte horizontale | `text.ts` |
| `data-chars` | lettres qui sortent du flou | `fx.ts` |
| `data-words` | paragraphe qui se remplit mot à mot | `fx.ts` |
| `data-arch` | la section s'ouvre comme une baie cintrée | `fx.ts` |
| `data-curtain` | la section monte par-dessus la précédente | `fx.ts` |
| `svg[data-blueprint]` | plan d'architecte qui se dessine | `fx.ts` |
| `data-glass` | image vue à travers le verre cannelé, en arche | `fx.ts` |
| `canvas[data-leather="#hex"]` (+ `data-tile`, `data-bump`, `data-sheen`, `data-flat`, `data-emboss`, `data-stitch`, `data-light-x/y`, hôte `data-leather-host`) | cuir photographié éclairé à la souris (carte de relief `public/textures/`, générée par `tools/textures/relief.py`) ; tactile : la lumière glisse au scroll ; mouvement réduit : image fixe | `fx.ts` |

- Changer la teinte d'un cuir depuis une page : `leatherOf(canvas)?.setColor(hex)` (import depuis `scripts/fx`). `window.__leather` n'existe que pour l'inspection.
- Un nouvel effet ajouté à `fx.ts` doit : couper son rendu hors écran (`IntersectionObserver`) et quand l'onglet est caché, plafonner sa résolution (`devicePixelRatio` ≤ 1,5–2), avoir un état fixe en mouvement réduit, et ne rien casser si WebGL est absent (`makeGl` renvoie `null`).
- Ordre de démarrage : les scripts de page s'exécutent d'abord (le pin de la home doit exister), puis `Base.astro` lance `initFx()` au `load`, puis `ScrollTrigger.refresh()`.
- Pas de code « au cas où » : un attribut `data-*` géré en JS mais absent du markup est du code mort. Le supprimer avec l'élément qui l'utilisait.

## 7. 3D (three.js)

- Un seul `WebGLRenderer` par page, créé par `Viewer`. Le verre du header le réutilise (`v.post`) : ne pas créer de second contexte pour la même scène.
- Modèles : `public/models/*.glb`, compressés (Draco + WebP). Garder l'original dans `assets/models-source/`. Le chargement passe par `Viewer.loadNormalized()` (échelle, pose au sol, plan de coupe, ombres) ; seule la matière change d'une pièce à l'autre.
- Les replis procéduraux (`buildChair`, `buildBag`) ne servent que si le GLB ne charge pas. Ne pas les faire évoluer : remplacer le GLB.
- Les deux modèles sont **modélisés dans Blender par script**, d'après les photos de Clément : `assets/models-source/chair-blender.py` et `bag-blender.py` (textures : `bag-textures.py`). Pour les reconstruire : `pip install bpy==4.2.0` (Python 3.11), exécuter le script puis exporter en GLB, et compresser avec `gltf-transform webp` puis `gltf-transform draco`.
- **Le sac servi sur le site** vient maintenant de `shoot-blender/scripts/sac_web.py` (même construction que les photos, `sac.py`, aux cotes réelles) : `blender -b --python shoot-blender/scripts/sac_web.py` réécrit `public/models/bag.glb`, déjà compressé. `assets/models-source/bag-ancien.glb` fournit les textures du cuir : ne pas le supprimer. Si le contour ou les cotes changent, reporter les constantes en tête de `strap.ts` (collisions de la sangle).
- Matières nommées, lues par `viewer.ts` : `metal` (acier, rugosité réglée dans `loadChair`), `cuir` (le coloris du sac change sa couleur), `tranche`, `doublure`, `patin`. Ne pas les renommer sans mettre à jour le viewer.
- Le couvercle du sac est le nœud `couvercle`, pivot sur la charnière : `Viewer.setBagOpen(true|false)` l'anime (bouton « Ouvrir le sac » de la fiche).
- Les rendus 3D fixes (`public/snaps/`) ont été remplacés par les photos (§7 bis). Ne reste que `og.jpg`. Pour refaire un rendu studio des GLB source : `assets/models-source/snaps-cycles.py` (Cycles, fond transparent).

## 7 bis. Photos

- Les photos sont dans `public/photos/<nom>-<largeur>.<avif|webp>` (largeurs 640, 1080, 1600, format 4:5). Liste et textes alternatifs : `src/data/photos.ts` (source unique).
- Toujours passer par le composant `<Photo name="…" sizes="…" />` : il sert l'AVIF puis le WebP avec `srcset`. Indiquer un `sizes` juste (la largeur réelle à l'écran) pour que le navigateur prenne la bonne taille.
- Le `<picture>` est en `display: contents` : dans un `<style>` de page, viser l'image avec `:global(img)` (ex. `.tile :global(img)`), car elle appartient au composant.
- Compatible `data-glass` : l'effet enveloppe le `<picture>` entier.
- Photo principale et galerie d'une pièce : champs `photo` et `gallery` dans `pieces.ts`.
- Pour ajouter une photo : partir d'un master 2400 × 3000 (détourage, fond béton, ombre), exporter les 3 largeurs dans les 2 formats, ajouter une entrée dans `photos.ts`. La chaîne de traitement est décrite dans `docs/photos.md`.

## 8. Commande et paiement

- Le parcours `/commande/<slug>` est **prêt pour Stripe** mais tourne en mode démo tant que `PUBLIC_CHECKOUT_PROVIDER` ne vaut pas `stripe`. Détails : `docs/stripe-checkout.md`.
- **Jamais de prix envoyé par le navigateur** : le client n'envoie que `{ slug, quantity, variant }`, le serveur relit `catalog.ts`.
- Une nouvelle pièce vendable = une entrée dans `catalog.ts` (avec ses `stripePriceId`), puis son éditorial dans `pieces.ts`. Les pages de commande se génèrent seules.

## 9. Vérifier avant de pousser

1. `npm run build` sans erreur.
2. Captures avant/après, au même commit de départ, en deux tailles (1440 × 900 et 390 × 844), avec et sans `prefers-reduced-motion`. En mouvement réduit le rendu est déterministe : une refonte technique doit donner **0 pixel de différence**. Astuces : `?introAt=<s>` fige l'ouverture de la home ; swiftshader est lent, garder `deviceScaleFactor: 1`.
3. Parcours clavier (menu, points d'intérêt, coloris, formulaire) et lecture sans JavaScript.
4. Console sans erreur sur toutes les pages.
5. Test sous base path : `BASE_PATH=/michel-valade npm run build` puis vérifier qu'aucun lien ne pointe à la racine.

## 10. Git et revues

- Une branche par sujet, une PR par sujet ; empiler sur la PR précédente quand elle n'est pas encore fusionnée, et le dire dans la description.
- Message de commit en français, qui dit ce qui change pour le site.
- Les captures vont dans `docs/captures-vN/` en WebP (pas de PNG de plusieurs Mo dans le dépôt).

## 11. Dette connue (à traiter dans des PR séparées)

Ces points changent légèrement le rendu ou le comportement. (Corrigés depuis : compteur de la visite mobile du sac, animation d'entrée de la commande, `color-scheme` du formulaire de contact.)

- **Cartes des pièces de la page Les artisans** : prix et éditions écrits en dur. À brancher sur `pieces.ts` (attention au libellé « en précommande » contre « À venir »).
- **Briques à extraire ensuite** : `LeatherSection` (section matière de la home et de la fiche, quasi identiques), `GlassImage` (images `data-glass`, 7 occurrences), `SectionHead` (eyebrow + titre), `ServicePromises` (livraison, réparation, certificat, réponse sous 48 h, répétés sur 5 pages), boucle de rendu commune aux effets WebGL de `fx.ts`.
