import { ScrollTrigger } from './gsap';

/**
 * Prévient quand la taille d'un élément épinglé a vraiment changé. ScrollTrigger fige la largeur des sections épinglées
 * et ne la remet à jour qu'à son `refresh`, un peu après `resize` : mesurer avant donnerait encore l'ancien écran.
 */
export function onSizeChange(element: HTMLElement, callback: () => void) {
  const size = () => `${element.clientWidth}x${element.clientHeight}`;
  let known = size();
  ScrollTrigger.addEventListener('refresh', () => {
    if (size() === known) return;
    known = size();
    callback();
  });
}
