// « L'autre pièce » : la photo et le nom réagissent à la souris, une pastille suit le pointeur.
import { query } from '../dom';
import { reduce } from '../env';

export function initOtherPiece() {
  const hasMouse = matchMedia('(hover: hover) and (pointer: fine)').matches;
  if (reduce || !hasMouse) return;
  const link = query('.autre-link');
  let frame = 0;
  let pointer = { x: 0, y: 0 };

  const followPointer = () => {
    frame = 0;
    const { left, top, width, height } = link.getBoundingClientRect();
    const x = pointer.x - left;
    const y = pointer.y - top;
    link.style.setProperty('--px', `${x}px`);
    link.style.setProperty('--py', `${y}px`);
    setTilt(link, ((x / width) * 2 - 1).toFixed(3), ((y / height) * 2 - 1).toFixed(3));
  };

  link.addEventListener('pointermove', (event) => {
    pointer = { x: event.clientX, y: event.clientY };
    link.classList.add('is-on');
    frame ||= requestAnimationFrame(followPointer);
  });
  link.addEventListener('pointerleave', () => {
    link.classList.remove('is-on');
    setTilt(link, '0', '0');
  });
}

/** Écart au centre, de -1 à 1. */
function setTilt(link: HTMLElement, x: string, y: string) {
  link.style.setProperty('--mx', x);
  link.style.setProperty('--my', y);
}
