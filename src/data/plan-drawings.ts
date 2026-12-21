/**
 * Dessins du plan de l'accueil (components/Plan.astro), en centimètres, y vers le haut. Chaque vue a sa propre origine
 * (0, 0 = le sol, à gauche), que scripts/plan/sheet.ts pose sur un nœud de la grille.
 *
 * Un trait = un path d'un seul tenant, tracé de son début à sa fin, dans l'ordre du tableau.
 */
type Point = [x: number, y: number];

type Dimension = {
  /** Le trait de cote et ses deux repères. */
  strokes: string[];
  /** La valeur, centrée ; le long du trait si la cote est verticale. */
  value: string;
  x: number;
  y: number;
  vertical: boolean;
};

type DrawingView = {
  id: string;
  label: { x: number; y: number; text: string };
  outline: string[];
  details: string[];
  /** Rappels vers la vue voisine. */
  guides?: string[];
  dimensions: Dimension[];
};

type Drawing = { id: 'chair' | 'bag'; name: string; notes: string[]; views: DrawingView[] };

/** Le SVG compte y vers le bas. */
export const toSvgY = (y: number) => -y;

const range = (count: number) => Array.from({ length: count }, (_, i) => i);

const polyline = (...points: Point[]) =>
  points.map(([x, y], i) => `${i ? 'L' : 'M'}${x} ${toSvgY(y)}`).join(' ');

const line = (x1: number, y1: number, x2: number, y2: number) => polyline([x1, y1], [x2, y2]);

/** Barre d'acier : un long bord et son bout, puis l'autre bord en sens inverse (a, b, c, d : les coins). */
const bar = (a: Point, b: Point, c: Point, d: Point) => [polyline(a, b, c), polyline(c, d, a)];

const post = (x: number, y: number, width: number, height: number) =>
  bar([x, y], [x, y + height], [x + width, y + height], [x + width, y]);

const rail = (x: number, y: number, width: number, height: number) =>
  bar([x, y + height], [x + width, y + height], [x + width, y], [x, y]);

const verticalDimension = (x: number, [y1, y2]: Point, tick: number, value: string): Dimension => ({
  strokes: [line(x, y1, x, y2), line(x - tick, y1, x + tick, y1), line(x - tick, y2, x + tick, y2)],
  value,
  x: x - tick * 1.2,
  y: (y1 + y2) / 2,
  vertical: true,
});

const horizontalDimension = (
  y: number,
  [x1, x2]: Point,
  tick: number,
  value: string,
): Dimension => ({
  strokes: [line(x1, y, x2, y), line(x1, y - tick, x1, y + tick), line(x2, y - tick, x2, y + tick)],
  value,
  x: (x1 + x2) / 2,
  y: y - tick * 2.6,
  vertical: false,
});

/** Path écrit avec y vers le haut : les coordonnées sont données par paires, comme dans un attribut `d`. */
const path = (d: string) =>
  d.replace(/(-?[\d.]+) (-?[\d.]+)/g, (_, x, y) => `${x} ${toSvgY(Number(y))}`);

/** Sac vu de dessus : volume en haricot. `inset` : retrait de la ligne intérieure. */
const bean = (inset: number) => {
  const [left, right] = [inset, 28 - inset];
  const [back, front] = [13.5 - inset, 2 + inset];
  return path(
    `M${left} 7.75 Q${left} ${back} 6.5 ${back} Q14 ${11.4 - inset} 21.5 ${back} ` +
      `Q${right} ${back} ${right} 7.75 Q${right} ${front} 21 ${front} L7 ${front} ` +
      `Q${left} ${front} ${left} 7.75 Z`,
  );
};

// Cotes provisoires 45 × 85 × 45 cm, barre carrée 1,5 cm
const chair: Drawing = {
  id: 'chair',
  name: 'Chaise à lanières',
  notes: ['Chaise', '45 × 45 × 85 cm'],
  views: [
    {
      id: 'chair-face',
      label: { x: 0, y: 90, text: 'A — Chaise, face' },
      outline: [
        ...post(0, 0, 1.5, 85), // montants : pieds et dossier alignés
        ...post(43.5, 0, 1.5, 85),
        ...rail(0, 43, 45, 3.5), // assise
        ...rail(0, 10, 45, 1.5), // entretoise
        path('M0 83 Q22.5 85.5 45 83'), // dossier tressé
        line(45, 64, 0, 64),
      ],
      details: [
        ...range(6).map((i) => line(5 + i * 7, 83.6, 5 + i * 7, 64)),
        ...range(7).map((i) => line(3.5 + i * 6.3, 46.5, 3.5 + i * 6.3, 43)),
      ],
      guides: [line(47, 46.5, 58, 46.5), line(47, 0, 58, 0)],
      dimensions: [
        verticalDimension(-7, [0, 85], 2, 'H 85'),
        horizontalDimension(-7, [0, 45], 2, 'L 45'),
      ],
    },
    {
      id: 'chair-profil',
      label: { x: 0, y: 90, text: 'B — Chaise, profil' },
      outline: [
        ...post(0, 0, 1.5, 46.5), // pied avant
        ...bar([43.5, 0], [47, 85], [48.5, 85], [45, 0]), // pied arrière incliné
        ...rail(0, 43, 45, 3.5),
        ...rail(1.5, 10, 42.3, 1.5),
        path('M45.3 64 Q49.5 74 48.4 84'), // dossier vu de côté
      ],
      details: range(6).map((i) => line(4 + i * 7.4, 46.5, 4 + i * 7.4, 43)),
      dimensions: [horizontalDimension(-7, [0, 45], 2, 'P 45')],
    },
  ],
};

// 28 × 11,5 × 17 cm, dessiné 1,5 fois plus grand que la chaise (BAG_ZOOM dans scripts/plan/sheet.ts)
const bag: Drawing = {
  id: 'bag',
  name: 'Sac à arc',
  notes: ['Sac, agrandi 1,5 fois', '28 × 11,5 × 17 cm'],
  views: [
    {
      id: 'bag-face',
      label: { x: 0, y: 60, text: 'C — Sac, face' },
      outline: [
        path('M0 15.5 L0 5 Q0 0 5 0 L23 0 Q28 0 28 5 L28 15.5 Z'), // corps
        ...rail(-0.5, 15.5, 29, 1.5), // couvercle
        path('M1.2 11 L1.2 44 Q1.2 55 14 55 Q26.8 55 26.8 44 L26.8 11'), // bandoulière
      ],
      details: [
        path('M3.2 11 L3.2 44 Q3.2 53 14 53 Q24.8 53 24.8 44 L24.8 11'),
        line(0.7, 14.2, 27.3, 14.2), // couture sous le couvercle
      ],
      guides: [line(0, -1.5, 0, -12.2), line(28, -1.5, 28, -12.2)],
      dimensions: [
        verticalDimension(-4, [0, 17], 1.2, 'H 17'),
        horizontalDimension(-4.6, [0, 28], 1.2, 'L 28'),
      ],
    },
    {
      id: 'bag-dessus',
      label: { x: 0, y: -1.4, text: 'D — Sac, dessus' },
      outline: [bean(0)],
      details: [bean(1.2)],
      dimensions: [verticalDimension(-4, [2, 13.5], 1.2, 'P 11,5')],
    },
  ],
};

export const drawings = [chair, bag];
