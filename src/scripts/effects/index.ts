// Branche les effets déclarés dans le markup par des attributs data-* (liste : docs/guide-dev.md, §6).
import { queryAll } from '../dom';
import { fillWordsOnScroll, revealChars, revealFromBlur } from './text';
import { raiseCurtain, slideImageInFrame } from './sections';
import { createLeather, type Leather } from './leather';
import { initVeil } from './veil';

const leathers = new Map<HTMLCanvasElement, Leather>();

export function initEffects() {
  initVeil();
  queryAll('[data-chars]').forEach(revealChars);
  queryAll('[data-words]').forEach(fillWordsOnScroll);
  queryAll('[data-blur]').forEach(revealFromBlur);
  queryAll('[data-curtain]').forEach(raiseCurtain);
  queryAll('[data-parallax]').forEach(slideImageInFrame);
  queryAll<HTMLCanvasElement>('canvas[data-leather]').forEach((canvas) => {
    const leather = createLeather(canvas);
    if (leather) leathers.set(canvas, leather);
  });
}

/** Le cuir d'un canvas[data-leather], pour changer sa teinte depuis une page. */
export const leatherOf = (canvas: HTMLCanvasElement | null) => canvas && leathers.get(canvas);
