// Le quadrillage : ses dimensions, calculées sur l'écran, et ses lignes SVG.
import { isPortraitPhone, mobile } from '../env';
import { plan } from './elements';

export type Grid = {
  width: number;
  height: number;
  /** Hauteur toujours visible sur téléphone, barre d'adresse comprise. */
  safeHeight: number;
  /** Côté d'une case, en px. */
  cell: number;
  /** Bord gauche de la colonne i, bord haut de la rangée j. */
  x: (column: number) => number;
  y: (row: number) => number;
};

export function measureGrid(): Grid {
  const width = plan.stage.clientWidth;
  const height = plan.stage.clientHeight;
  const addressBar = parseFloat(getComputedStyle(plan.stage).paddingBottom);
  // 9 rangées au moins : la planche tient en hauteur
  const smallest = mobile ? 0 : 56;
  const cell = isPortraitPhone() ? width / 6 : Math.max(smallest, Math.min(width / 16, height / 9));
  const originX = centeredOrigin(width, cell);
  const originY = centeredOrigin(height, cell);
  return {
    width,
    height,
    safeHeight: height - addressBar,
    cell,
    x: (column) => originX + column * cell,
    y: (row) => originY + row * cell,
  };
}

/** Marge qui centre un nombre entier de cases dans la longueur. */
const centeredOrigin = (length: number, cell: number) =>
  (length - Math.floor(length / cell) * cell) / 2;

/** Une ligne sur quatre est un peu plus marquée. */
export function drawGridLines({ width, height, cell, x, y }: Grid) {
  const lines: SVGLineElement[] = [];
  for (let i = -1; i <= Math.ceil(width / cell); i++)
    lines.push(createLine({ x1: x(i), x2: x(i), y1: 0, y2: height }, i % 4 === 0));
  for (let j = -1; j <= Math.ceil(height / cell); j++)
    lines.push(createLine({ x1: 0, x2: width, y1: y(j), y2: y(j) }, j % 4 === 0));
  plan.grid.replaceChildren(...lines);
}

export const lineLength = (line: Element) => Number((line as SVGLineElement).dataset.len);

type Ends = { x1: number; x2: number; y1: number; y2: number };

function createLine(ends: Ends, major: boolean) {
  const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
  for (const [name, value] of Object.entries(ends)) line.setAttribute(name, String(value));
  line.dataset.len = String(ends.x2 - ends.x1 + ends.y2 - ends.y1);
  if (major) line.classList.add('mj');
  return line;
}
