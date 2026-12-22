// Le descriptif collant, et la barre de commande sur mobile.
import { clamp } from '../../lib/math';
import { query, queryAll } from '../dom';
import { mobile } from '../env';
import { ScrollTrigger } from '../gsap';
import { info, orderBar } from './elements';

const TOP = 92; // sous l'en-tête
const BOTTOM_GAP = 24;
const FIXED_TOP = 128; // mobile : l'en-tête et la bascule Photos / Modèle 3D

export function initInfoColumn() {
  if (!mobile) followPageScroll();
  // les sections suivantes se recalent quand un accordéon s'ouvre
  for (const details of queryAll('.acc details'))
    details.addEventListener('toggle', () => ScrollTrigger.refresh());
}

/** Plus haut que l'écran, le descriptif glisse avec la page dans les deux sens et reste entièrement atteignable. */
function followPageScroll() {
  let top = TOP;
  let lastScroll = scrollY;
  const moveBy = (scrolled: number) => {
    const highest = Math.min(TOP, innerHeight - info.offsetHeight - BOTTOM_GAP);
    top = clamp(top - scrolled, highest, TOP);
    info.style.top = `${top}px`;
  };
  addEventListener(
    'scroll',
    () => {
      moveBy(scrollY - lastScroll);
      lastScroll = scrollY;
    },
    { passive: true },
  );
  new ResizeObserver(() => moveBy(0)).observe(info);
  addEventListener('resize', () => moveBy(0));
}

/** Mobile : la barre remplace le bouton du descriptif dès qu'il est passé, et s'efface devant l'autre pièce. */
export function initOrderBar() {
  if (!mobile) return;
  ScrollTrigger.create({
    trigger: query('.buy .order-link'),
    start: `bottom ${FIXED_TOP}px`,
    endTrigger: query('.autre'),
    end: 'top 70%',
    toggleClass: { targets: orderBar, className: 'on' },
  });
}
