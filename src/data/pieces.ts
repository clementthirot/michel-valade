import { u } from '../lib/url';
// Modèle « pièce » : calqué sur le futur schéma Keystatic. Le POC ne présente que deux pièces.
// Textes : marketing/textes-v3-simples (aucune donnée nouvelle). Les points marqués « à valider »
// dans le brief sont listés dans docs/rapport-poc.md.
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
  price?: number;          // absent = « sur demande »
  madeIn: string;
  designedIn: string;
  note?: { author: 'Michel' | 'Brunette'; text: string }; // mot d'artisan : vide tant qu'il n'y en a pas de vrai
  model?: string;          // GLB dans /public/models ; sinon rendu procédural
  palette: { leather: string; metal: string };
  hotspots: Hotspot[];     // coordonnées locales de la pièce (calées par raycast, voir ?debug=hs)
  description: string;     // JSON-LD
  meta: string;            // meta description
  title: string;           // <title> complet
  status: 'disponible' | 'commande' | 'achevee';
  dimensions?: string;
  weight?: string;
  extra?: [string, string][];
  delay?: string;
  care: [string, string][]; // accordéons
  linkLabel: string;        // « Voir la chaise »
};

export const pieces: Piece[] = [
  {
    slug: 'aplomb',
    model: u('/models/chair.glb'), // modèle fourni (Draco + WebP, 324 Ko)
    name: 'Aplomb',
    kind: 'chaise',
    kindLabel: 'Chaise',
    line: 'Une chaise en acier et cuir tressé, faite à la commande.',
    teaser: 'Une structure en acier laqué. Une assise et un dossier en sangles de veau, tressées à la main. Édition de 12, faite à l’atelier en 6 à 8 semaines.',
    intro: 'La structure est en acier laqué, cintrée et soudée à l’atelier. L’assise et le dossier sont faits de sangles de veau pleine fleur, tressées à la main. Hauteur d’assise 45 cm, 6,5 kg. Édition de 12 chaises numérotées. Comptez 6 à 8 semaines de fabrication.',
    materials: ['Acier laqué', 'Sangles de veau pleine fleur tressées'],
    serie: { number: 3, total: 12 },
    status: 'commande', delay: '6 à 8 semaines', dimensions: 'H 82 × L 52 × P 56 cm', weight: '6,5 kg', extra: [['Hauteur d’assise', '45 cm']],
    madeIn: 'Fabriqué à l’atelier, France',
    designedIn: 'Conçu et dessiné en France',
    palette: { leather: '#6b3a22', metal: '#c9c6c0' },
    hotspots: [
      { label: 'Soudure', text: 'Chaque jonction est soudée, puis reprise à la lime.', position: [0.232, 0.485, 0.322] },
      { label: 'Tressage', text: 'Les sangles de cuir sont croisées et tendues à la main, une par une.', position: [0.05, 1.05, -0.285] },
      { label: 'Numéro gravé', text: 'Le numéro de la chaise est gravé sous l’assise, sur la traverse.', position: [0, 0.465, 0.322] },
    ],
    description: 'Chaise en acier laqué, assise et dossier en sangles de veau pleine fleur tressées à la main. Édition de 12, faite en France.',
    meta: 'Chaise Aplomb : acier laqué et sangles de veau tressées à la main. Édition de 12, réalisée à la commande en 6 à 8 semaines. Fait en France.',
    title: 'Aplomb · Chaise en acier et cuir | Metal Nature × Brunette Paris',
    care: [
      ['Entretien', 'Nourrir le cuir une à deux fois par an avec une crème neutre. Essuyer l’acier avec un chiffon doux et sec.'],
      ['Livraison', 'Livrée en caisse bois, ou remise en main propre à l’atelier. Une livraison en France et en Europe serait possible.'],
      ['Réparation', 'Une sangle usée ou un éclat de laque : nous pourrions reprendre la chaise à l’atelier.'],
      ['Certificat', 'La chaise serait livrée avec un certificat qui porte son numéro.'],
    ],
    linkLabel: 'Voir la chaise',
  },
  {
    slug: 'fermoir',
    name: 'Fermoir',
    kind: 'sac',
    kindLabel: 'Sac',
    line: 'Un sac en veau, fermé par une pièce d’acier.',
    teaser: 'Un sac en veau pleine fleur, avec une anse et un fermoir en acier bruni. Couture sellier, tranches teintes à la main. Il contient un carnet A5, un téléphone et des clés.',
    intro: 'Le corps est en veau pleine fleur, cousu au point sellier. L’anse et le fermoir sont en acier bruni. H 24 × L 32 × P 11 cm, 0,9 kg : la place d’un carnet A5, d’un téléphone et de clés. Édition de 8 sacs numérotés.',
    materials: ['Veau pleine fleur', 'Acier bruni'],
    serie: { number: 1, total: 8 },
    status: 'disponible', dimensions: 'H 24 × L 32 × P 11 cm', weight: '0,9 kg', extra: [['Contenance', 'Un carnet A5, un téléphone, des clés']],
    price: 2400,
    madeIn: 'Fabriqué à l’atelier, France',
    designedIn: 'Conçu et dessiné en France',
    palette: { leather: '#2a1a14', metal: '#5b5752' },
    hotspots: [
      { label: 'Anse', text: 'Un arc d’acier cintré à froid, poli à la main.', position: [0, 0.96, 0] },
      { label: 'Fermoir', text: 'Usiné dans un bloc d’acier, il se ferme d’un geste.', position: [0, 0.26, 0.186] },
      { label: 'Tranche', text: 'Teintée, poncée puis lissée à l’os, en sept passes.', position: [0.38, 0.275, 0.156] },
    ],
    description: 'Sac en veau pleine fleur, anse et fermoir en acier bruni. Couture sellier, tranches teintes à la main. Édition de 8, fait en France.',
    meta: 'Sac Fermoir : veau pleine fleur, anse et fermoir en acier bruni, couture sellier. Édition de 8, 2 400 €. Fait à la main en France.',
    title: 'Fermoir · Sac en cuir et acier | Metal Nature × Brunette Paris',
    care: [
      ['Entretien', 'Nourrir le cuir une à deux fois par an avec une crème neutre, à l’abri de l’eau et de la chaleur. Ranger le sac dans sa housse.'],
      ['Livraison', 'Livré dans sa housse en toile de coton, ou remis en main propre à l’atelier. Une livraison en France et en Europe serait possible.'],
      ['Réparation', 'Une couture, une tranche, une patine : nous pourrions reprendre le sac à l’atelier.'],
      ['Certificat', 'Le sac serait livré avec un certificat qui porte son numéro.'],
    ],
    linkLabel: 'Voir le sac',
  },
];

export const bySlug = (s: string) => pieces.find((p) => p.slug === s)!;
export const pad = (n: number) => String(n).padStart(2, '0');
export const priceLabel = (p: Piece) =>
  p.price ? new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 }).format(p.price).replace(/\u202f/g, '\u00a0') : 'Sur demande';

export const statusLabel = { disponible: 'Disponible', commande: 'Réalisée à la commande', achevee: 'Édition achevée' } as const;
export const signature = (p: Piece) => (p.note?.author === 'Michel' ? 'Michel, Metal Nature' : '[Prénom], Brunette Paris');
export const spec = (p: Piece) => ({ kind: p.kind, model: p.model, palette: p.palette });
