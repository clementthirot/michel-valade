// Reflet qui suit la souris : position du pointeur, en % de chaque élément, dans --lx et --ly.
import { queryAll } from './dom';
import { coarse, reduce } from './env';

export function initPointerLight(zone: HTMLElement, selector: string) {
  if (reduce || coarse) return;
  const elements = queryAll(selector, zone);
  let frame = 0;
  let pointer = { x: 0, y: 0 };

  const updateLight = () => {
    frame = 0;
    for (const element of elements) {
      const { left, top, width, height } = element.getBoundingClientRect();
      element.style.setProperty('--lx', `${((pointer.x - left) / width) * 100}%`);
      element.style.setProperty('--ly', `${((pointer.y - top) / height) * 100}%`);
    }
  };

  zone.addEventListener('pointermove', (event) => {
    pointer = { x: event.clientX, y: event.clientY };
    zone.classList.add('is-lit');
    frame ||= requestAnimationFrame(updateLight);
  });
  zone.addEventListener('pointerleave', () => zone.classList.remove('is-lit'));
}
