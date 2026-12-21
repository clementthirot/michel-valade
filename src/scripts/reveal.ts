import Lenis from 'lenis';
import { gsap, ScrollTrigger } from './gsap';
import { reduce } from './env';
import { autoText } from './text';

let lenis: Lenis | undefined;

export function initReveals() {
  autoText();
  if (reduce) return;
  // Défilement doux (lerp 0.08, recommandé par la DA), synchronisé avec ScrollTrigger
  lenis = new Lenis({ lerp: 0.08 });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((t) => lenis!.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);
  document.addEventListener('click', (e) => {
    if ((e.target as HTMLElement).closest('.menu-btn'))
      document.body.classList.contains('menu-open') ? lenis!.stop() : lenis!.start();
  });

  document.querySelectorAll<HTMLElement>('.reveal').forEach((el) => {
    gsap.to(el, {
      opacity: 1,
      y: 0,
      duration: 1.3,
      ease: 'expo.out',
      scrollTrigger: { trigger: el, start: 'top 88%' },
    });
  });
}
