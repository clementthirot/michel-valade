// Modèle « pièce » — calqué sur le futur schéma Keystatic décrit dans le manifeste.
export type Piece = {
  slug: string;
  name: string;
  kind: 'chaise' | 'sac' | 'objet';
  line: string;          // une ligne de texte sous le nom
  materials: string[];
  serie: { number: number; total: number };
  price?: number;        // absent = « sur demande »
  madeIn: string;        // lieu de fabrication
  designedIn: string;
  note: { author: 'Michel' | 'Brunette'; text: string };
  model?: string;        // GLB dans /public/models ; sinon rendu procédural
  palette: { leather: string; metal: string };
  hotspots?: { label: string; text: string; position: [number, number, number] }[]; // coordonnées locales de la pièce
  description: string;
  status: 'disponible' | 'commande' | 'achevee';
  dimensions?: string;
  weight?: string;
  extra?: [string, string][];
  delay?: string;
};

export const pieces: Piece[] = [
  {
    slug: 'aplomb',
    model: '/models/chair.glb', // modèle fourni (Draco + WebP, 324 Ko)
    name: 'Aplomb',
    kind: 'chaise',
    line: 'Une assise qui ne cherche pas à plaire. Elle reste.',
    materials: ['Acier laqué', 'Sangles de veau pleine fleur tressées'],
    serie: { number: 3, total: 12 },
    status: 'commande', delay: '6 à 8 semaines', dimensions: 'H 82 × L 52 × P 56 cm', weight: '6,5 kg', extra: [['Hauteur d’assise', '45 cm']],
    madeIn: 'Fabriqué à l’atelier, France',
    designedIn: 'Conçu et dessiné en France',
    note: { author: 'Michel', text: 'Le cintrage se fait à la main, une courbe après l’autre. Aucune n’est tout à fait la même.' },
    palette: { leather: '#6b3a22', metal: '#c9c6c0' },
    hotspots: [
      { label: 'Soudure', text: 'Chaque jonction est soudée puis reprise à la lime, jusqu’à disparaître.', position: [0.12, -0.04, 0.15] },
      { label: 'Tressage', text: 'Les sangles de cuir se croisent à la main, tendues une à une.', position: [0, -0.02, 0.02] },
      { label: 'Numéro gravé', text: 'Le numéro de la pièce est gravé sous l’assise, sur la traverse.', position: [0.12, -0.38, 0] },
    ],
    description: 'Chaise à structure en acier laqué, assise et dossier en sangles de cuir pleine fleur tressées à la main. Édition numérotée de douze pièces.',
  },
  {
    slug: 'fermoir',
    name: 'Fermoir',
    kind: 'sac',
    line: 'On le porte. On le garde.',
    materials: ['Acier bruni', 'Veau pleine fleur'],
    serie: { number: 1, total: 8 },
    status: 'disponible', dimensions: 'H 24 × L 32 × P 11 cm', weight: '0,9 kg', extra: [['Contenance', 'Un carnet A5, un téléphone, des clés']],
    price: 2400,
    madeIn: 'Fabriqué à l’atelier, France',
    designedIn: 'Conçu et dessiné en France',
    note: { author: 'Brunette', text: 'Un veau souple, qui prendra la forme de vos gestes avec les années.' },
    palette: { leather: '#2a1a14', metal: '#5b5752' },
    hotspots: [
      { label: 'Anse', text: 'Un arc de métal cintré à froid, poli à la main.', position: [0, 0.56, 0] },
      { label: 'Fermoir', text: 'Usiné dans la masse, il se ferme d’un geste sec.', position: [0, 0.16, 0.11] },
      { label: 'Tranche', text: 'Teintée, poncée, lissée à l’os, en sept passes.', position: [0.45, -0.05, 0] },
    ],
    description: 'Sac à main en cuir de veau, anse en acier bruni. Couture sellier, tranches teintes à la main.',
  },
  {
    slug: 'halte',
    name: 'Halte',
    kind: 'chaise',
    line: 'Pour s’arrêter un instant.',
    materials: ['Acier noirci', 'Veau pleine fleur naturel, tannage végétal'],
    serie: { number: 6, total: 6 },
    status: 'achevee',
    madeIn: 'Fabriqué à l’atelier, France',
    designedIn: 'Conçu et dessiné en France',
    note: { author: 'Michel', text: 'Une pièce pensée pour les halls : elle attend, elle accueille.' },
    palette: { leather: '#a8794f', metal: '#3a3836' },
    hotspots: [
      { label: 'Soudure', text: 'Une seule jonction, reprise à la lime jusqu’à disparaître.', position: [0.42, 0.46, -0.38] },
      { label: 'Point sellier', text: 'Cousu main, deux aiguilles, un fil de lin ciré.', position: [0, 0.51, 0.44] },
      { label: 'Numéro gravé', text: 'Le numéro de série, gravé sous la traverse du dossier.', position: [0.22, 1.04, -0.51] },
    ],
    description: 'Assise basse en acier noirci et cuir naturel, pensée pour les halls et espaces d’accueil.',
  },
  {
    slug: 'lame',
    name: 'Lame',
    kind: 'sac',
    line: 'Le geste exact.',
    materials: ['Acier poli', 'Veau box noir'],
    serie: { number: 2, total: 10 },
    status: 'disponible',
    price: 1900,
    madeIn: 'Fabriqué à l’atelier, France',
    designedIn: 'Conçu et dessiné en France',
    note: { author: 'Brunette', text: 'Le box se travaille comme un papier précieux : sans repentir.' },
    palette: { leather: '#121010', metal: '#e4e2de' },
    hotspots: [
      { label: 'Couture', text: 'Point sellier, fil de lin ciré, ton sur ton.', position: [0, 0.56, 0] },
      { label: 'Fermoir', text: 'Usiné dans la masse, il se ferme d’un geste sec.', position: [0, 0.16, 0.11] },
      { label: 'Tranche', text: 'Teintée, poncée, lissée à l’os, en sept passes.', position: [0.45, -0.05, 0] },
    ],
    description: 'Pochette structurée en cuir box, fermoir en acier poli. Petite série numérotée.',
  },
];

export const priceLabel = (p: Piece) =>
  p.price ? new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 }).format(p.price) : 'Sur demande';

export const statusLabel = { disponible: 'Disponible', commande: 'Réalisée à la commande', achevee: 'Édition achevée' } as const;
export const signature = (p: Piece) => (p.note.author === 'Michel' ? 'Michel, Metal Nature' : '[Prénom], Brunette Paris');
