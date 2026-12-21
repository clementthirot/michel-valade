/**
 * Le zoom final : chaque portrait occupe une case de la grille (Michel, puis Armonie une case plus bas et à droite).
 * Agrandie, la grille pose ces deux cases sur la place des portraits dans la section des artisans.
 */
import { mobile } from '../env';
import { plan } from './elements';
import type { Grid } from './grid';

type Point = { x: number; y: number };

export class PortraitsZoom {
  /** Avancée, de 0 (dans la grille) à 1 (à leur place finale) ; animée par la timeline du scroll. */
  progress = 0;
  private startCenter: Point = { x: 0, y: 0 };
  private endCenter: Point = { x: 0, y: 0 };
  private maxScale = 1;

  measure(grid: Grid) {
    plan.zoomLayer.style.transform = 'none';
    const { cell } = grid;
    const rows = grid.height / cell;
    const first = mobile
      ? { column: 1, row: Math.floor(rows) - 4 }
      : { column: 2, row: Math.floor(rows / 2) - 1 };
    plan.portraits.forEach((portrait, i) => {
      Object.assign(portrait.style, {
        left: `${grid.x(first.column + i)}px`,
        top: `${grid.y(first.row + i)}px`,
        width: `${cell}px`,
        height: `${cell}px`,
      });
    });

    const slot = plan.portraitsSlot.getBoundingClientRect();
    const root = plan.root.getBoundingClientRect();
    const finalSize = slot.width / 2; // deux carrés en quinconce
    this.startCenter = {
      x: grid.x(first.column) + cell / 2,
      y: grid.y(first.row) + cell / 2,
    };
    this.endCenter = {
      x: slot.left - root.left + finalSize / 2,
      y: slot.top - root.top + finalSize / 2,
    };
    this.maxScale = finalSize / cell;
  }

  apply = () => {
    const { startCenter, endCenter, maxScale } = this;
    const scale = Math.pow(maxScale, this.progress);
    const travel = (scale - 1) / (maxScale - 1); // le centre arrive pile quand l'échelle arrive
    const x = startCenter.x + (endCenter.x - startCenter.x) * travel - scale * startCenter.x;
    const y = startCenter.y + (endCenter.y - startCenter.y) * travel - scale * startCenter.y;
    plan.zoomLayer.style.transform = `translate(${x}px, ${y}px) scale(${scale})`;
  };
}
