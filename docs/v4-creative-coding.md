# v4 — Expérience creative coding

> Document d'archive (v4). Les effets actuels sont décrits dans `guide-dev.md`, §6.

Benchmark : `/mnt/project-files/benchmark/benchmark-creative-coding-v4.md` (projet).

## Effets (src/scripts/fx.ts, WebGL brut, sans three.js)
| Effet | Où | Déclaration | Mouvement réduit |
|---|---|---|---|
| Voile de bruit fractal (fBm à domaine déformé + grain filmique 12 i/s) | toutes les pages | automatique (`#fx-veil`, soft-light, demi-résolution, ~30 i/s, coupé onglet caché) | une image fixe |
| Cuir procédural : drapé fBm, grain pleine fleur Voronoï fin, reflet satiné qui suit le pointeur, balayage de lumière au scroll, couture sellier optionnelle | home « Matière », fiches | `<canvas data-leather="#hex" data-scale="6" data-stitch>` ; rendu seulement à l’écran et quand la lumière bouge | image fixe |
| Teinte du cuir animée | home (pastilles), fiche Fermoir (suit le coloris) | `leatherOf(canvas)?.setColor(hex)` (import depuis `scripts/fx`) | changement direct |
| Grain de cuir sur le sac 3D | viewer.ts `tintFromBaked` | bruit sur les UV qui perturbe la normale | — |
| Lettres qui sortent du flou | titres « Matière » | `data-chars` | texte affiché |
| Paragraphe qui se remplit mot à mot | textes Matière, Plan | `data-words` | texte affiché |
| Arche : la section s’ouvre comme une baie cintrée | comparatif | `data-arch` | aucune |
| Rideau : la section monte sur la précédente | Matière | `data-curtain` | aucune |
| Plan d’architecte qui se dessine (cotes réelles H 82, L 52, P 56, assise 45) | home, fiche Aplomb | `components/Blueprint.astro` (`svg[data-blueprint]`, `[data-draw]`, `[data-cote]`) | plan complet |
| Transition de page en trois colonnes sable (remplace l’arche, 2026-12-18) | components/PageTransition.astro | automatique sur les liens internes (`data-no-transition` pour l’exclure) | coupée |

`initFx()` est lancé après le `load` (les déclencheurs placés sous le pin de la home doivent être créés après lui), puis `ScrollTrigger.refresh()`.

## Commande
Fiches → `/commande/<slug>` (`?coloris=` pour le sac, mis à jour quand on change de coloris).
Chaise : « Commander » → paiement. Sac : « Rejoindre la précommande » (aucun débit, jamais « Disponible »).
Architecture Stripe : `src/data/catalog.ts`, `src/lib/checkout.ts`, `docs/stripe-checkout.md`, `functions/create-checkout-session.ts`.
Mode démo par défaut (`PUBLIC_CHECKOUT_PROVIDER=demo`).

## v5 — Mur de verre cannelé, blanc et gris
- `src/scripts/glass-glsl.ts` : verre cannelé partagé (réfraction par colonne, dépoli, dispersion prismatique, reflet qui suit le pointeur, filet d'acier), arche en SDF.
- `src/scripts/glass.ts` : passe plein écran three.js sur la scène du header (rendu dans une texture HalfFloat MSAA, puis composition sur le dégradé de fond). Branchée via `viewer.post`.
- Home : à l'ouverture la chaise tournoie, puis le mur (2/3 de la largeur) monte colonne par colonne ; le titre occupe le tiers gauche. Les 16 premiers % du pin (`OPEN_END`) ouvrent une porte en arc dans le mur, puis le mur disparaît et la visite reprend. Mouvement réduit : porte ouverte, statique.
- `data-glass` (fx.ts) : une image vue à travers le même verre, découpée en arche, qui s'éclaircit au scroll (Deux ateliers, L'autre pièce, page de commande).
- Thème `.light` (blanc grisé #E9E8E5, ivoire passé à #F3F2EF) sur le header, le plan, les ateliers et les fiches ; reflet d'acier sur les boutons.
- `?introAt=1.9` fige l'ouverture (captures).

## v6 · thème clair uniquement, page artisans

- Tokens globaux passés en clair (`--ink` = fond blanc grisé `#EDECE9`, `--bone` = encre `#141414`). Menu, hotspots, manifest et `theme-color` suivent. Les bandes de cuir restent des moments matière.
- Rendus 3D (`public/snaps/`) refaits sur fond clair depuis le viewer des fiches (`?debug=1`, rig figé).
- Nouvelle page `/artisans` (Michel · Metal Nature, Armonie · Brunette Paris) : portraits matière sous verre cannelé, bande de cuir procédural, gestes, leurs pièces avec prix et statut, service. `/atelier` redirige vers `/artisans`.
- Une page par produit : `/pieces/aplomb` (Commander → `/commande/aplomb`) et `/pieces/fermoir` (Rejoindre la précommande → `/commande/fermoir?coloris=…`). Le tunnel `/commande/<slug>` reste branché sur `src/lib/checkout.ts` : `PUBLIC_CHECKOUT_PROVIDER=stripe` + `PUBLIC_CHECKOUT_ENDPOINT` suffisent pour passer de la démo à Stripe ; un autre prestataire = un nouveau `CheckoutProvider`. Détails : `docs/stripe-checkout.md`.
- Captures : `docs/captures-v6/`.

> Mise à jour (nettoyage) : `data-mask` et `data-parallax` ont été retirés (plus utilisés depuis la v5, remplacés par `data-glass`). Voir `docs/guide-dev.md` pour la liste à jour des effets.
