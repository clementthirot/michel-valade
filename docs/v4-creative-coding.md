# v4 — Expérience creative coding

Benchmark : `/mnt/project-files/benchmark/benchmark-creative-coding-v4.md` (projet).

## Effets (src/scripts/fx.ts, WebGL brut, sans three.js)
| Effet | Où | Déclaration | Mouvement réduit |
|---|---|---|---|
| Voile de bruit fractal (fBm à domaine déformé + grain filmique 12 i/s) | toutes les pages | automatique (`#fx-veil`, soft-light, demi-résolution, ~30 i/s, coupé onglet caché) | une image fixe |
| Cuir procédural : drapé fBm, grain pleine fleur Voronoï fin, reflet satiné qui suit le pointeur, balayage de lumière au scroll, couture sellier optionnelle | home « Matière », fiches | `<canvas data-leather="#hex" data-scale="6" data-stitch>` ; rendu seulement à l’écran et quand la lumière bouge | image fixe |
| Teinte du cuir animée | home (pastilles), fiche Fermoir (suit le coloris) | `window.__leather.get(canvas).setColor(hex)` | changement direct |
| Grain de cuir sur le sac 3D | viewer.ts `tintFromBaked` | bruit sur les UV qui perturbe la normale | — |
| Lettres qui sortent du flou | titres « Matière » | `data-chars` | texte affiché |
| Paragraphe qui se remplit mot à mot | textes Matière, Plan | `data-words` | texte affiché |
| Arche : la section s’ouvre comme une baie cintrée | comparatif | `data-arch` | aucune |
| Rideau : la section monte sur la précédente | Matière | `data-curtain` | aucune |
| Plan d’architecte qui se dessine (cotes réelles H 82, L 52, P 56, assise 45) | home, fiche Aplomb | `components/Blueprint.astro` (`svg[data-blueprint]`, `[data-draw]`, `[data-cote]`) | plan complet |
| Masque d’image (rideau horizontal + dézoom) | Deux ateliers, L’autre pièce | `data-mask` | image affichée |
| Transition de page en arche (View Transitions cross-document) | global.css | automatique | coupée |

`initFx()` est lancé après le `load` (les déclencheurs placés sous le pin de la home doivent être créés après lui), puis `ScrollTrigger.refresh()`.

## Commande
Fiches → `/commande/<slug>` (`?coloris=` pour le sac, mis à jour quand on change de coloris).
Chaise : « Commander » → paiement. Sac : « Rejoindre la précommande » (aucun débit, jamais « Disponible »).
Architecture Stripe : `src/data/catalog.ts`, `src/lib/checkout.ts`, `docs/stripe-checkout.md`, `functions/create-checkout-session.ts`.
Mode démo par défaut (`PUBLIC_CHECKOUT_PROVIDER=demo`).
