// Le descriptif collant, et la barre de commande sur mobile.
import { clamp } from '../../lib/math';
import { query, queryAll } from '../dom';
import { mobile } from '../env';
import { ScrollTrigger } from '../gsap';
import { info, orderBar } from './elements';

const TOP = 92; // sous l'en-tête
const BOTTOM_GAP = 24;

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

/** Mobile : la barre apparaît une fois le bloc d'achat passé. */
export function initOrderBar() {
  if (!mobile) return;
  ScrollTrigger.create({
    trigger: query('.buy'),
    start: 'bottom top',
    onEnter: () => orderBar.classList.add('on'),
    onLeaveBack: () => orderBar.classList.remove('on'),
  });
}
