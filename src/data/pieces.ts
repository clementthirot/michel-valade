import { u } from '../lib/url';
import { pad, formatAmount } from '../lib/format';
import { catalog } from './catalog';
import { SITE_NAME } from './site';
import type { PhotoName } from './photos';
import aplomb from '../textes/aplomb.json';
import fermoir from '../textes/fermoir.json';
// Modèle « pièce » : calqué sur le futur schéma Keystatic. Le POC ne présente que deux pièces.
// Textes v4 (2026-12-06) : livraison Europe, réparation, certificat et délai de réponse confirmés par Clément.
// Les textes sont dans src/textes/aplomb.json et fermoir.json (éditables depuis /admin) ; ce fichier porte le reste
// (photos, modèle 3D, position des points d'intérêt). Prix, taille d'édition et coloris
// viennent de src/data/catalog.ts (source unique, aussi lue par le serveur de paiement).
export type Hotspot = {
  label: string;
  text: string;
  position: [number, number, number];
  view?: [number, number];
}; // view : azimut et élévation de la caméra, si l'angle automatique ne convient pas
// Galerie composée sur 8 colonnes. Un bloc = une ou deux colonnes d'images ; `w` = largeur de la première (4 par défaut).
// Image : [nom, format largeur/hauteur, cadrage]. La colonne la plus large fixe la hauteur, l'autre s'y ajuste.
export type Shot = [name: PhotoName, ratio: number, at?: string];
export type Bloc = { cols: [Shot[]] | [Shot[], Shot[]]; w?: number };
export type Piece = {
  slug: 'aplomb' | 'fermoir';
  name: string;
  kind: 'chaise' | 'sac';
  kindLabel: string; // « Chaise », « Sac »
  line: string; // accroche (fiche, comparatif)
  teaser: string; // texte court de la home
  intro: string; // description de la fiche
  materials: string[];
  serie: { number: number; total: number };
  price?: number; // en euros, lu dans catalog.ts ; absent = « sur demande »
  madeIn: string;
  model?: string;
  height?: number; // hauteur réelle en cm (échelle 3D)
  palette: { leather: string; metal: string };
  hotspots: Hotspot[]; // coordonnées locales de la pièce (calées par raycast, voir ?debug=hs)
  description: string; // JSON-LD
  meta: string; // meta description
  title: string; // <title> complet
  status: 'disponible' | 'commande' | 'achevee' | 'avenir';
  variants?: { name: string; hex: string | null; swatch: string }[]; // coloris (hex null = texture d'origine)
  dimensions?: string;
  weight?: string;
  extra?: [string, string][];
  delay?: string;
  care: [string, string][]; // accordéons
  matiere: { titre: string; texte: string }; // section « Matière »
  linkLabel: string; // « Voir la chaise »
  photo: PhotoName; // photo principale (cartes, commande, « l'autre pièce »)
  gallery: Bloc[]; // galerie de la fiche, de haut en bas
};

type Textes = Omit<typeof aplomb, 'delay' | 'dimensions' | 'weight' | 'assise'> & {
  delay?: string;
  dimensions?: string;
  weight?: string;
};
const textes = ({ care, hotspots, ...t }: Textes) => ({
  ...t,
  care: care.map((c): [string, string] => [c.titre, c.texte]),
});
const points = (txt: Textes['hotspots'], lieux: Pick<Hotspot, 'position' | 'view'>[]): Hotspot[] =>
  lieux.map((l, i) => ({ ...txt[i], ...l }));

export const pieces: Piece[] = [
  {
    slug: 'aplomb',
    ...textes(aplomb),
    photo: 'scene-chaise-trois-quarts',
    gallery: [
      {
        cols: [
          [['scene-chaise-trois-quarts', 0.8]],
          [
            ['scene-chaise-angle', 1],
            ['scene-chaise-montant', 1],
          ],
        ],
        w: 5,
      },
      { cols: [[['scene-chaise-assise', 1.05, '50% 78%']]] },
      {
        cols: [
          [
            ['scene-chaise-face', 0.8],
            ['scene-chaise-passants', 1, '50% 45%'],
          ],
          [
            ['scene-chaise-pieds', 1, '50% 100%'],
            ['scene-chaise-dos', 0.8, '100% 50%'],
          ],
        ],
      },
      {
        cols: [[['scene-chaise-profil', 0.6, '54% 50%']], [['scene-chaise-dossier', 1, '50% 40%']]],
        w: 3,
      },
      { cols: [[['scene-ensemble', 1.2, '50% 62%']]] },
    ],
    model: u('/models/chair.glb?v=2'), // ?v= : à augmenter quand le fichier change (ici et dans Base.astro) ; chaise des photos, exportée par shoot-blender/scripts/chaise_web.py, Draco + WebP 2K
    name: aplomb.nom,
    kind: 'chaise',
    kindLabel: 'Chaise',
    serie: { number: 3, total: catalog.aplomb.edition },
    price: catalog.aplomb.unitAmount / 100,
    status: 'commande',
    extra: [['Hauteur d’assise', aplomb.assise]],
    palette: { leather: '#6b3a22', metal: '#d9d9db' },
    hotspots: points(aplomb.hotspots, [
      { position: [0.301, 0.143, 0.309] }, // Soudure
      { position: [0.06, 0.537, 0.08], view: [24, 30] }, // Tressage
      { position: [0, 0.143, 0.31] }, // Tension
    ]),
  },
  {
    slug: 'fermoir',
    ...textes(fermoir),
    photo: 'sac-anse-nouee',
    gallery: [
      { cols: [[['sac-anse-nouee', 1.15, '50% 50%']]] },
      {
        cols: [
          [
            ['sac-detail-grain', 1, '50% 0%'],
            ['sac-detail-charniere', 1, '50% 45%'],
          ],
          [['sac-porte-face', 0.8]],
        ],
        w: 3,
      },
      { cols: [[['sac-ouvert', 1.1, '50% 60%']]] },
      {
        cols: [
          [
            ['sac-fond', 1, '50% 55%'],
            ['sac-chaise', 0.8],
          ],
          [
            ['sac-profil', 0.8],
            ['sac-detail-doublure', 1],
          ],
        ],
      },
      {
        cols: [[['sac-ouvert-cote', 1, '50% 50%']], [['sac-detail-passant', 0.6, '48% 50%']]],
        w: 5,
      },
      { cols: [[['scene-sac', 1.15, '50% 58%']]] },
    ],
    model: u('/models/bag.glb?v=3'), // ?v= : à augmenter quand le fichier change ; modélisé d'après les photos (Blender, Draco + WebP, 590 Ko) ; couvercle articulé, bandoulière simulée, coloris = couleur du cuir
    height: 17.7, // corps, couvercle et pieds ; la bandoulière est simulée à part (src/scripts/strap.ts)
    name: fermoir.nom,
    kind: 'sac',
    kindLabel: 'Sac',
    serie: { number: 1, total: catalog.fermoir.edition },
    status: 'avenir',
    price: catalog.fermoir.unitAmount / 100,
    palette: { leather: '#b9addb', metal: '#5b5752' },
    // le premier coloris (lavande) est la couleur du cuir dans le GLB : pas de teinte à appliquer
    variants: catalog.fermoir.variants.map((v, i) => ({
      name: v.name,
      hex: i === 0 ? null : v.swatch,
      swatch: v.swatch,
    })),
    hotspots: points(fermoir.hotspots, [
      { position: [0.054, 0.193, 0.013] }, // Couvercle
      { position: [0.159, 0.146, 0.002] }, // Bandoulière
      { position: [0.0, 0.189, 0.065] }, // Tranche
    ]),
  },
];

export const bySlug = (s: string) => pieces.find((p) => p.slug === s)!;
export { pad };
export const priceLabel = (p: Piece) =>
  p.price
    ? formatAmount(p.price * 100)
    : p.status === 'avenir'
      ? 'Prix au lancement'
      : 'Sur demande';

export const statusLabel = {
  disponible: 'Disponible à l’atelier',
  commande: 'Fabriquée à la commande',
  achevee: 'Plus fabriquée',
  avenir: 'À venir · précommande ouverte',
} as const;
export const spec = (p: Piece) => ({
  kind: p.kind,
  model: p.model,
  palette: p.palette,
  height: p.height,
});
