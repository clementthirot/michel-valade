// La planche : pose les quatre vues, leur ligne de sol et leur légende sur la grille.
import { query, queryAll } from '../dom';
import { isPortraitPhone, mobile } from '../env';
import { drawingOf, plan } from './elements';
import type { Grid } from './grid';

const BAG_ZOOM = 1.5; // le sac est dessiné plus grand que la chaise (indiqué dans sa légende)

export function placeSheet(grid: Grid) {
  const gutter = parseFloat(getComputedStyle(plan.text).paddingRight);
  plan.text.style.width = '';
  if (isPortraitPhone()) placeStacked(grid, gutter);
  else placeInRow(grid, gutter);
}

/** Quatre vues sur une même ligne de sol, le dessus du sac sous sa face, les légendes en cartouche dessous. */
function placeInRow({ width, height, cell, x, y }: Grid, gutter: number) {
  const scale = cell / 20; // px par cm
  const bagColumn = Math.floor((width - gutter - x(0)) / cell - 2.15);
  const groundRow = Math.round((height / cell + 2.55) / 2 + 0.3);
  const groundY = y(groundRow);
  const chairX = x(bagColumn - 6);
  const bagX = x(bagColumn);

  placeView('chair-face', chairX, groundY, scale);
  placeView('chair-profil', x(bagColumn - 3), groundY, scale);
  placeView('bag-face', bagX, groundY, scale * BAG_ZOOM);
  placeView('bag-dessus', bagX, y(groundRow + 2), scale * BAG_ZOOM);
  placeGround('chair', chairX - cell * 0.2, bagX - cell * 0.5, groundY);
  placeGround('bag', bagX - cell * 0.5, bagX + cell * 2.3, groundY);
  placeCaption('chair', { x: chairX, y: y(groundRow + 1), width: cell * 2, height: cell });
  placeCaption('bag', {
    x: x(bagColumn - (mobile ? 5 : 4)),
    y: y(groundRow + 1),
    width: cell * 3,
    height: cell,
  });
  plan.text.style.width = `${chairX - cell * 0.75 + gutter}px`;
}

/** Mobile : la chaise au-dessus, le sac en dessous, les légendes dans la place libre à droite. */
function placeStacked({ width, safeHeight, x }: Grid, gutter: number) {
  const left = x(1);
  const bagGround = safeHeight - 40;
  const top = plan.text.offsetTop + plan.text.offsetHeight + 42; // 42 px : les étiquettes des vues
  const scale = Math.min(
    (width - gutter - left) / 109,
    (bagGround - top - 62) / (85 + 56 * BAG_ZOOM), // 62 px : les cotes sous la chaise
  );
  const chairGround = top + 85 * scale;
  const right = left + 60 * scale;

  placeView('chair-face', left, chairGround, scale);
  placeView('chair-profil', right, chairGround, scale);
  placeView('bag-face', left, bagGround, scale * BAG_ZOOM);
  placeView('bag-dessus', right, bagGround, scale * BAG_ZOOM);
  placeGround('chair', left - 10 * scale, right + 49 * scale, chairGround);
  placeGround('bag', left - 10 * scale, left + 30 * scale * BAG_ZOOM, bagGround);
  placeCaption('chair', { x: right, y: chairGround - 85 * scale, width: 0, height: 0 });
  placeCaption('bag', { x: right, y: bagGround - 56 * scale * BAG_ZOOM, width: 0, height: 0 });
}

/** Les textes et les traits gardent la même taille à l'écran quelle que soit l'échelle de la vue. */
function placeView(id: string, x: number, y: number, scale: number) {
  const view = query<SVGGElement>(`[data-v="${id}"]`, plan.root);
  view.setAttribute('transform', `translate(${x} ${y}) scale(${scale})`);
  view.style.setProperty('--fs', `${(mobile ? 10 : 11) / scale}px`);
  view.style.setProperty('--sw', `${1.2 / scale}px`);
}

function placeGround(id: string, fromX: number, toX: number, y: number) {
  query('.bp-sol', drawingOf(id)).setAttribute('d', `M${fromX} ${y} L${toX} ${y}`);
}

type Box = { x: number; y: number; width: number; height: number };

/** Légende d'une pièce (nom, nature, cotes) ; sur ordinateur, dans une case du cartouche. */
function placeCaption(id: string, { x, y, width, height }: Box) {
  const caption = query('.bp-cart', drawingOf(id));
  const [right, bottom] = [x + width, y + height];
  query('path', caption).setAttribute(
    'd',
    `M${x} ${y} L${right} ${y} L${right} ${bottom} L${x} ${bottom} Z`,
  );
  const padding = mobile ? 0 : 14;
  const baselines = mobile ? [14, 31, 46] : [height * 0.36, height * 0.62, height * 0.83];
  queryAll('text', caption).forEach((text, i) => {
    text.setAttribute('x', String(x + padding));
    text.setAttribute('y', String(y + baselines[i]));
  });
}
