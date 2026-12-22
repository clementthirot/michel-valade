// Épinglage de l'ouverture, et accès direct à la collection (#pieces), qui est la fin de la séquence épinglée.
import { ScrollTrigger } from '../gsap';
import { mobile } from '../env';
import { hook } from './elements';

// Longueurs de scroll, en % de la hauteur d'écran. Sur mobile, un geste du pouce traverse presque un écran :
// l'ouverture de la collection prend donc plus de scroll, puis la collection reste en place avant la suite.
const SCROLL = mobile
  ? { untilCollection: 380, collectionOpens: 160, collectionStays: 60 }
  : { untilCollection: 445, collectionOpens: 85, collectionStays: 0 };
const SCROLL_LENGTH = SCROLL.untilCollection + SCROLL.collectionOpens + SCROLL.collectionStays;
/** Moment de la timeline (scroll-timeline.ts) où la collection prend le relais du ruban. */
const COLLECTION_STARTS = 0.84;

export function pinHook(onProgress: (progress: number) => void) {
  const pin = ScrollTrigger.create({
    trigger: hook,
    pin: true,
    start: 'top top',
    end: `+=${SCROLL_LENGTH}%`,
    anticipatePin: 1,
    onUpdate: ({ progress }) => onProgress(timelineProgress(progress)),
  });
  makeCollectionReachable(pin);
}

function timelineProgress(pinProgress: number) {
  const scrolled = pinProgress * SCROLL_LENGTH;
  if (scrolled < SCROLL.untilCollection)
    return (scrolled / SCROLL.untilCollection) * COLLECTION_STARTS;
  const opened = Math.min(1, (scrolled - SCROLL.untilCollection) / SCROLL.collectionOpens);
  return COLLECTION_STARTS + opened * (1 - COLLECTION_STARTS);
}

/** Le navigateur ne sait pas aller seul à #pieces. */
function makeCollectionReachable(pin: ScrollTrigger) {
  const scrollToCollection = () => scrollTo(0, pin.end);
  if (location.hash === '#pieces') onNextRefresh(scrollToCollection);
  document.addEventListener('click', (event) => {
    const link = (event.target as Element).closest<HTMLAnchorElement>('a[href$="#pieces"]');
    if (!link || new URL(link.href).pathname !== location.pathname) return;
    event.preventDefault();
    history.replaceState(null, '', '#pieces');
    scrollToCollection();
  });
}

function onNextRefresh(callback: () => void) {
  const listener = () => {
    ScrollTrigger.removeEventListener('refresh', listener);
    callback();
  };
  ScrollTrigger.addEventListener('refresh', listener);
}
