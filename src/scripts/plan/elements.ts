// Les éléments de la section « Le plan » (components/Plan.astro) et de la section des artisans qui la termine.
import { query, queryAll } from '../dom';

const root = query('#plan');
const text = query('.plan-txt', root);
const artisans = query('#artisans', root);

export const plan = {
  root,
  stage: query('.plan-stage', root),
  /** Calque agrandi à la fin : la grille et les deux portraits. */
  zoomLayer: query('.plan-zoom', root),
  grid: query<SVGSVGElement>('.plan-grid', root),
  portraits: queryAll('.pz', root),
  text,
  eyebrow: query('.eyebrow', text),
  chapters: queryAll('.plan-ch', root),
  sheet: query('.plan-bp', root),
  artisans,
  /** Place des deux portraits dans la section des artisans. */
  portraitsSlot: query('.art-ph', artisans),
  artisansTexts: queryAll('.art-txt > *', artisans),
};

/** Le groupe SVG d'une pièce. */
export const drawingOf = (id: string) => query<SVGGElement>(`[data-p="${id}"]`, plan.root);
