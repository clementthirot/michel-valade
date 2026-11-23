# Rapport — POC du site Metal Nature × Brunette Paris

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
