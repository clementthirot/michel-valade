// Épinglage de l'ouverture, et accès direct à la collection (#pieces), qui est la fin de la séquence épinglée.
import { ScrollTrigger } from '../gsap';
import { mobile } from '../env';
import { hook } from './elements';

export function pinHook(onProgress: (progress: number) => void) {
  const pin = ScrollTrigger.create({
    trigger: hook,
    pin: true,
    start: 'top top',
    end: mobile ? '+=450%' : '+=530%',
    anticipatePin: 1,
    onUpdate: ({ progress }) => onProgress(progress),
  });
  makeCollectionReachable(pin);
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
