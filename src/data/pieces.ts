import { u } from '../lib/url';
import { pad, formatAmount } from '../lib/format';
import { catalog } from './catalog';
import { SITE_NAME } from './site';
import type { PhotoName } from './photos';
// Modèle « pièce » : calqué sur le futur schéma Keystatic. Le POC ne présente que deux pièces.
// Textes v4 (2026-12-06) : livraison Europe, réparation, certificat et délai de réponse confirmés par Clément.
// Ce fichier porte l'éditorial (textes, points d'intérêt, 3D). Prix, taille d'édition et coloris
// viennent de src/data/catalog.ts (source unique, aussi lue par le serveur de paiement).
export type Hotspot = { label: string; text: string; position: [number, number, number] };
export type Piece = {
  slug: 'aplomb' | 'fermoir';
  name: string;
  kind: 'chaise' | 'sac';
  kindLabel: string;       // « Chaise », « Sac »
  line: string;            // accroche (fiche, comparatif)
  teaser: string;          // texte court de la home
  intro: string;           // description de la fiche
  materials: string[];
  serie: { number: number; total: number };
  price?: number;          // en euros, lu dans catalog.ts ; absent = « sur demande »
  madeIn: string;
  model?: string;
  height?: number;        // hauteur réelle en cm (échelle 3D)
  palette: { leather: string; metal: string };
  hotspots: Hotspot[];     // coordonnées locales de la pièce (calées par raycast, voir ?debug=hs)
  description: string;     // JSON-LD
  meta: string;            // meta description
  title: string;           // <title> complet
  status: 'disponible' | 'commande' | 'achevee' | 'avenir';
  variants?: { name: string; hex: string | null; swatch: string }[]; // coloris (hex null = texture d'origine)
  dimensions?: string;
  weight?: string;
  extra?: [string, string][];
  delay?: string;
  care: [string, string][]; // accordéons
  linkLabel: string;        // « Voir la chaise »
  photo: PhotoName;         // photo principale (cartes, commande, « l'autre pièce »)
  gallery: PhotoName[];     // galerie de la fiche, dans l'ordre
};

export const pieces: Piece[] = [
  {
    slug: 'aplomb',
    photo: 'scene-chaise-trois-quarts',
    gallery: ['scene-chaise-trois-quarts', 'scene-chaise-angle', 'scene-chaise-montant', 'scene-chaise-assise', 'scene-ensemble', 'scene-chaise-passants', 'scene-chaise-pieds', 'scene-chaise-face', 'scene-chaise-dos', 'scene-chaise-dossier', 'scene-chaise-profil', 'scene-chaise-sac'],
    model: u('/models/chair.glb'), // modèle Tripo de Clément, acier et cuir séparés (tripo-separer-metal.py), Draco + WebP 2K, 520 Ko
    name: 'Aplomb',
    kind: 'chaise',
    kindLabel: 'Chaise',
    line: 'Une ligne d’acier poli. Un tressage de cuir pleine fleur.',
    teaser: 'Un tube d’acier cintré, poli jusqu’au miroir. Une assise et un dossier en sangles de veau pleine fleur, tressées à la main. Édition de douze, réalisée à la commande.',
    intro: 'Michel cintre la structure, la soude puis la polit jusqu’à ce qu’elle reflète la pièce où elle se trouve. Harmonie tresse l’assise et le dossier en sangles de veau pleine fleur, tendues une à une. Hauteur d’assise 45 cm, 6,5 kg. Douze chaises numérotées, réalisées en 6 à 8 semaines.',
    materials: ['Acier poli miroir', 'Sangles de veau pleine fleur tressées'],
    serie: { number: 3, total: catalog.aplomb.edition },
    price: catalog.aplomb.unitAmount / 100,
    status: 'commande', delay: '6 à 8 semaines', dimensions: 'H 82 × L 52 × P 56 cm', weight: '6,5 kg', extra: [['Hauteur d’assise', '45 cm']],
    madeIn: 'Fabriquée à l’atelier, France',
    palette: { leather: '#6b3a22', metal: '#d9d9db' },
    hotspots: [
      { label: 'Soudure', text: 'Chaque jonction est soudée, reprise à la lime, puis polie jusqu’à disparaître.', position: [0.252, 0.132, 0.324] },
      { label: 'Tressage', text: 'Les sangles de veau sont croisées et tendues à la main, une à une.', position: [0.06, 1.08, -0.29] },
      { label: 'Numéro gravé', text: 'Le numéro de la chaise est gravé sous l’assise, sur la traverse.', position: [0, 0.54, 0.324] },
    ],
    description: 'Chaise en acier poli miroir, assise et dossier en sangles de veau pleine fleur tressées à la main. Édition numérotée de douze, faite en France.',
    meta: 'Chaise Aplomb : acier poli miroir et sangles de veau pleine fleur tressées à la main. Édition de douze, 250 € la pièce, réalisée à la commande en France.',
    title: `Aplomb · Chaise en acier poli et cuir tressé | ${SITE_NAME}`,
    care: [
      ['Entretien', 'Nourrir le cuir une à deux fois par an avec une crème neutre. Essuyer l’acier avec un chiffon doux et sec.'],
      ['Livraison', 'Livrée en caisse bois, en France et en Europe, ou remise en main propre à l’atelier.'],
      ['Réparation', 'Une sangle à remplacer, un poli à reprendre : nous reprenons la chaise à l’atelier.'],
      ['Certificat', 'Chaque chaise est livrée avec un certificat qui porte son numéro.'],
    ],
    linkLabel: 'Découvrir la chaise',
  },
  {
    slug: 'fermoir',
    photo: 'sac-anse-nouee',
    gallery: ['scene-sac', 'sac-ouvert', 'sac-detail-grain', 'sac-detail-charniere', 'sac-anse-nouee', 'sac-porte-face', 'sac-detail-passant', 'sac-detail-doublure', 'sac-chaise', 'sac-dos', 'sac-detail-cote', 'sac-fond', 'sac-ouvert-cote', 'scene-chaise-sac', 'sac-profil', 'sac-trois-quarts', 'sac-face'],
    model: u('/models/bag.glb?v=2'), // ?v= : à augmenter quand le fichier change ; modélisé d'après les photos (Blender, Draco + WebP, 520 Ko) ; couvercle articulé, bandoulière souple simulée, coloris = couleur du cuir
    height: 17.7, // corps, couvercle et pieds ; la bandoulière est simulée à part (src/scripts/strap.ts)
    name: 'Fermoir',
    kind: 'sac',
    kindLabel: 'Sac',
    line: 'Un volume ovale en veau pleine fleur, porté à l’épaule.',
    teaser: 'Un corps ovale et un couvercle ajusté, en veau pleine fleur. Une bandoulière nouée, réglable. Plusieurs coloris pastel. Édition de huit, en préparation.',
    intro: 'Harmonie coupe le corps et le couvercle dans un veau pleine fleur, les coud au point sellier et teint chaque tranche à la main. La bandoulière se noue et se règle à sa hauteur. Le sac existera en plusieurs coloris pastel, en édition de huit pièces numérotées.',
    materials: ['Veau pleine fleur', 'Couture sellier, tranches teintes'],
    serie: { number: 1, total: catalog.fermoir.edition },
    status: 'avenir',
    price: catalog.fermoir.unitAmount / 100,
    madeIn: 'Fabriqué à l’atelier, France',
    palette: { leather: '#b9addb', metal: '#5b5752' },
    // le premier coloris (lavande) est la couleur du cuir dans le GLB : pas de teinte à appliquer
    variants: catalog.fermoir.variants.map((v, i) => ({ name: v.name, hex: i === 0 ? null : v.swatch, swatch: v.swatch })),
    hotspots: [
      { label: 'Couvercle', text: 'Un couvercle rigide, ajusté au corps du sac, qui pivote sur deux charnières.', position: [0.054, 0.193, 0.013] },
      { label: 'Bandoulière', text: 'Une sangle de cuir nouée, que l’on règle à sa hauteur.', position: [0.159, 0.146, 0.002] },
      { label: 'Tranche', text: 'Teintée, poncée puis lissée à l’os, en sept passes.', position: [0.0, 0.189, 0.065] },
    ],
    description: 'Sac en veau pleine fleur, corps ovale, couvercle ajusté et bandoulière nouée. Coloris pastel. Édition numérotée de huit, faite en France.',
    meta: 'Sac Fermoir : veau pleine fleur, couvercle ajusté, bandoulière nouée, en coloris pastel. Édition de huit, 600 €. Metal Nature × Brunette Paris.',
    title: `Fermoir · Sac en veau pleine fleur | ${SITE_NAME}`,
    care: [
      ['Entretien', 'Nourrir le cuir une à deux fois par an avec une crème neutre, à l’abri de l’eau et de la chaleur. Ranger le sac dans sa housse.'],
      ['Livraison', 'Livré dans sa housse en toile de coton, en France et en Europe, ou remis en main propre à l’atelier.'],
      ['Réparation', 'Une couture, une tranche, une patine : nous reprenons le sac à l’atelier.'],
      ['Certificat', 'Chaque sac est livré avec un certificat qui porte son numéro.'],
    ],
    linkLabel: 'Découvrir le sac',
  },
];

export const bySlug = (s: string) => pieces.find((p) => p.slug === s)!;
export { pad };
export const priceLabel = (p: Piece) =>
  p.price ? formatAmount(p.price * 100) : p.status === 'avenir' ? 'Prix au lancement' : 'Sur demande';

export const statusLabel = { disponible: 'Disponible', commande: 'Réalisée à la commande', achevee: 'Édition achevée', avenir: 'À venir' } as const;
export const spec = (p: Piece) => ({ kind: p.kind, model: p.model, palette: p.palette, height: p.height });
