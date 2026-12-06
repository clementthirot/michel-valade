# Rapport — POC du site Metal Nature × Brunette Paris

## POC v3 · plus luxe, métal poli, vrai sac (6 décembre 2026)

- **Chaise** : le GLB est un seul mesh à texture cuite. Un masque dans le shader isole le tube (clair, peu saturé) et lui donne un PBR chromé (metalness 1, rugosité 0,07). Les reflets viennent d'un studio généré en code (softboxes, strips chaude et froide, filet laiton), passé en PMREM.
- **Sac** : modèle fourni intégré (`public/models/bag.glb`, source dans `assets/models-source/`), mis à l'échelle (65 cm bandoulière comprise, corps ≈ 24 × 32 cm), posé sur l'assise. Statut « À venir », 600 €.
- **Coloris du sac** : sur sa fiche, 5 pastilles (Lavande d'origine, Rose poudré, Sauge, Bleu brume, Sable). Le shader garde la luminance de la texture et remplace la teinte ; transition de 0,8 s, la lumière de fond suit.
- **Éclairage** : clé chaude et dure avec ombres portées, contre froid, ambiance très basse.
- **Ouverture** : gros plan sur une jonction d'acier poli traversée par un reflet, recul, le sac se pose sur l'assise, puis le titre.
- **Textes** : ton plus sobre (« L'acier poli. Le cuir pleine fleur. »), Harmonie nommée, promesses au présent, prix réels (chaise 250 € la pièce, sac 600 €).
- **Visuels** : en attendant les photos, rendus 3D dans `public/snaps/` (macro acier, macro cuir, chaise, sac, image de partage `og.jpg`).

## POC v2 · deux pièces, une scène (6 décembre 2026)

Branche `claude/project-thread-5evdus`. Briefs suivis : `poc-v2/brief-product-design.md` (structure, 3D, animations) et `poc-v2/textes-v3-simples.md` (tous les textes visibles).

### Ce qui a changé
- **Deux pièces seulement** : Aplomb (GLB réel) et Fermoir (procédural). Halte et Lame retirées de `pieces.ts`. Les citations d'artisans ne sont plus affichées (`note` devient optionnel et vide).
- **Pages supprimées** : galerie et entreprises. Redirections dans `astro.config.mjs` : `/galerie` → `/#pieces`, `/entreprises` → `/contact?motif=devis`, `/pieces/halte|lame` → `/`, `/r/halte|lame` → `/r/carte`. En statique ce sont des pages meta refresh (le hash et la query sont bien conservés). Prévoir de vrais 301 chez l'hébergeur.
- **Menu** : Aplomb, la chaise · Fermoir, le sac · L'atelier · Prendre rendez-vous. Bouton header « Rendez-vous ». **Footer** sans lien Entreprises, avec la ligne « Entreprises et séries sur mesure → demander un devis ».
- **Home en 4 sections** :
  1. Scène 3D unique, avec le sac posé sur l'assise de la chaise. Ouverture de 3,2 s : macro sur le fermoir avec un balayage de lumière, puis recul de la caméra. La chaise se révèle par un plan de coupe, suivi d'un anneau laiton. Le titre arrive ensuite en lignes masquées, avec les étiquettes et leur compteur N°. Puis le pin au scroll : rig caméra sphérique, 6 points d'intérêt (4 sur mobile), mot qui change « La chaise » → « Le sac », liens de fin.
  2. Comparatif « Deux pièces » (`#pieces`).
  3. Bande horizontale + « Qui fait quoi ».
  4. Rendez-vous.
- **Fiche produit** : titre géant derrière l'objet, révélation par plan de coupe. Le panneau ivoire glisse depuis la droite et l'objet se recentre (`setViewOffset`). Trois chapitres pilotent la caméra. On peut faire tourner la pièce à la main. Bande « L'autre pièce ». Barre CTA fixe sur mobile.
- **Recettes de texte** (`src/scripts/text.ts`) : R1 lignes masquées (SplitText), R2 compteur mécanique, R3 bande au scroll, R4 mot qui change. **View Transitions** cross-document en CSS : rideau, et le nom de la pièce se transforme d'une page à l'autre.
- **Atelier et contact** raccourcis selon les textes v3, citations retirées. Champ « Pièce concernée » ajouté au contact (pré-rempli par `?piece=`).
- Nettoyage : `sw.js.ts`, `llms.txt`, 404, `/r/[code]`.
- **Accessibilité** : en mouvement réduit, pas d'ouverture ni de pin. Les points d'intérêt deviennent des boutons, les compteurs sont affichés directement et la bande reste statique. Le contenu reste lisible sans JavaScript.
- Outil de calage : `?debug=hs` affiche dans la console le point monde et local cliqué (raycast). Les points de la chaise ont été placés par raycast sur le GLB.

### Simplifié ou non fait
- Pas de posters WebP (F5, LCP, OG) : la bande « L'autre pièce » n'a pas d'image.
- Le fond du body ne passe pas du graphite à l'ivoire en scrub : chaque section a son propre fond.
- Le sac est à l'échelle d'une moyenne hauteur/largeur de la chaise, car le GLB est plus étroit que la vraie chaise (52 cm). Sans cela, le sac paraissait trop gros.
- Le point « Tressage » est placé au dos du dossier, l'assise étant occupée par le sac.

### Validé depuis (6 décembre 2026)
Livraison France et Europe, réparation à l'atelier, certificat numéroté, réponse sous 48 heures : confirmés et affichés au présent. L'artisan cuir s'appelle Harmonie.

## POC v1 (historique)

*23 novembre 2026, session de 17h27 à 18h55 (heure de Paris)*

## Lancer le POC

```bash
git clone https://github.com/clementthirot/michel-valade && cd michel-valade
git checkout claude/project-thread-dsipef
npm install && npm run dev
```

Ouvrir http://localhost:4321. Pull request : https://github.com/clementthirot/michel-valade/pull/1

## Ce qui a été fait

**Stack** : Astro (statique, conforme au manifeste) · three.js · GSAP + ScrollTrigger · Lenis. Keystatic pas encore branché : le modèle « pièce » est dans `src/data/pieces.ts`, calqué sur le futur schéma.

**Pages** (12 routes) :
- **Accueil** : hero 3D plein écran, une pièce à la fois qui tourne puis laisse place à la suivante en fondu (6 s, filet de progression) ; manifeste court ; matière en macro (textures en attendant les photos) ; le duo ; sélection ; bloc entreprises discret ; invitation à l'atelier.
- **Fiche pièce** (`/pieces/{slug}`) : viewer 3D manipulable avec points d'intérêt cliquables (soudure, point sellier, numéro gravé…), « N° 03 / 12 », statut (Disponible / Réalisée à la commande / Édition achevée), prix ou « Sur demande », bouton selon le statut, mot signé marqué provisoire, tableau de caractéristiques, accordéons Entretien / Livraison / Réparation / Certificat, autres pièces.
- **Galerie** (fond ivoire), **L'atelier** (duo, gestes, nuancier cuirs et finitions métal), **Entreprises** (usages, process en 5 étapes, délais), **Contact** (choix question / devis / rendez-vous, pré-sélection par `?motif=` et pré-remplissage depuis une fiche), **Mentions légales**, **404**.
- **QR code** : `/r/carte` et `/r/{pièce}` pour la carte de visite.

**Direction artistique intégrée** : concept « Le froid tient le chaud », graphite pour les moments objet, ivoire pour les sections chaudes, Instrument Serif + Geist + Geist Mono, accent cognac/laiton, menu presque caché (« Atelier » + « Menu »), header qui s'efface au défilement, contenu visible même sans JavaScript.

**3D** : pièces générées en procédural (chaise en tube d'acier cintré + assise cuir, sac en cuir avec anse métal), matières physiques (cuir avec grain, métal réfléchissant), éclairage chaud/froid de la DA, ombre de contact douce, chargement à la demande. Le viewer charge un GLB (avec Draco) dès qu'on renseigne `model` sur une pièce.

**SEO / IA** : canonical, Open Graph et Twitter card, titres de fiches descriptifs, JSON-LD Organization/WebSite (accueil) et Product (fiches, sans offre si prix sur demande), `llms.txt`, `robots.txt` et `noindex` tant que le domaine est provisoire, un seul h1 par page, lien d'évitement.

**PWA** : manifest + service worker avec préchargement partiel (accueil, galerie, contact, deux pièces), cache renouvelé à chaque déploiement.

## Les autres chantiers (dans le dossier du projet)
- Direction artistique : `direction-artistique/` (DA v1 à v3, planche de style)
- Positionnement et textes : `marketing/`
- Référencement : `seo/` (dont un kit `drop-in/` à brancher)
- Luxe objet et cuir : `direction/luxe-objet-cuir.md`

## Ce qui reste fictif ou à faire
- **Modèle GLB de la chaise branché** sur la pièce Aplomb (accueil et fiche) : compressé en Draco + WebP (2 Mo → 324 Ko), décodeur servi localement. Les autres pièces restent procédurales en attendant leurs modèles. Positions des points d'intérêt sur la chaise à affiner.
- Noms des pièces, prix, citations (marquées provisoires), portraits et photos macro, nom de marque, mentions légales.
- Formulaire de contact non relié (aucun envoi réel).
- Image de partage `/og/default.jpg` à produire, domaine à renseigner dans `astro.config.mjs`.
- Prochaines étapes proposées : brancher Keystatic, intégrer le kit SEO `drop-in`, vraies photos/vidéos macro, header en vidéo au scroll à comparer avec la 3D temps réel.

## Plan des prochaines itérations

Effort : S = moins d'une demi-journée, M = 1 à 2 jours, L = 3 jours ou plus.

### Itération 1 : rendre la démo crédible (avant les premiers rendez-vous)
| Priorité | Chantier | Effort |
|---|---|---|
| 1 | Vraies photos et vidéos macro (cuir, soudure, tranche) à la place des textures CSS, portraits du duo | M (shooting) + S (intégration) |
| 2 | Modèles 3D du sac et des autres pièces, placement précis des points d'intérêt sur la chaise | M |
| 3 | Nom de marque, domaine, image de partage, mentions légales (dépend du statut juridique) | S côté site |
| 4 | Formulaire de contact relié (Formspree ou fonction serverless + email à l'atelier) | S |
| 5 | Validation des textes et promesses (réparation à vie, certificat, délais) avec Michel et Brunette Paris | S |

### Itération 2 : autonomie de l'atelier
| Priorité | Chantier | Effort |
|---|---|---|
| 6 | Brancher Keystatic : modèle « pièce » complet (statut, édition, matières par composant, points 3D, lieu de fabrication) | M |
| 7 | Pipeline d'ajout de GLB : compression Draco/WebP automatique au build | S |
| 8 | Kit SEO `seo/drop-in` : JSON-LD Product complet, BreadcrumbList, sitemap, llms.txt généré, robots piloté par variable d'environnement | S |
| 9 | Polices auto-hébergées, poster image avant la 3D (LCP), fallback sans WebGL | S |

### Itération 3 : vente et effet « waouh »
| Priorité | Chantier | Effort |
|---|---|---|
| 10 | Header en séquence vidéo pilotée au scroll (rendu photoréaliste), à comparer avec la 3D temps réel actuelle | L |
| 11 | Paiement des pièces disponibles (Stripe Checkout ou Shopify Buy Button), réservation avec acompte | M |
| 12 | Mode démo tablette en événement (PWA plein écran, préchargement de la sélection, retour auto à l'accueil) | S |
| 13 | Page Entreprises enrichie : références, photos d'événements, FAQ | S |
| 14 | Liens « collaboration » depuis les sites Metal Nature et Brunette Paris, cartes de visite avec QR par pièce | S |

**Décisions à prendre côté marque** : nom, statut juridique, choix vidéo au scroll ou 3D pour le header, capacité de production et délais annoncés.
