// Défilement doux (Lenis) et apparitions `.reveal` / `data-r1`, sur toutes les pages.
import Lenis from 'lenis';
import { gsap, ScrollTrigger } from './gsap';
import { reduce } from './env';
import { queryAll } from './dom';
import { revealMaskedLines } from './effects/text';

export function initReveals() {
  queryAll('[data-r1]').forEach(revealMaskedLines);
  if (reduce) return;
  startSmoothScroll();
  queryAll('.reveal').forEach(fadeInOnScroll);
}

function startSmoothScroll() {
  const lenis = new Lenis({ lerp: 0.08 });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((time) => lenis.raf(time * 1000));
  gsap.ticker.lagSmoothing(0);
  document.addEventListener('click', (event) => {
    if (!(event.target as HTMLElement).closest('.menu-btn')) return;
    if (document.body.classList.contains('menu-open')) lenis.stop();
    else lenis.start();
  });
}

function fadeInOnScroll(el: HTMLElement) {
  gsap.to(el, {
    opacity: 1,
    y: 0,
    duration: 1.3,
    ease: 'expo.out',
    scrollTrigger: { trigger: el, start: 'top 88%' },
  });
}
