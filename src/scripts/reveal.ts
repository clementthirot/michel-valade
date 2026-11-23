import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
gsap.registerPlugin(ScrollTrigger);

export function initReveals() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  // Défilement doux (lerp 0.08, recommandé par la DA), synchronisé avec ScrollTrigger
  const lenis = new Lenis({ lerp: 0.08 });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((t) => lenis.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);
  document.addEventListener('click', (e) => {
    if ((e.target as HTMLElement).closest('.menu-btn')) document.body.classList.contains('menu-open') ? lenis.stop() : lenis.start();
  });

  document.querySelectorAll<HTMLElement>('.reveal').forEach((el) => {
    gsap.to(el, {
      opacity: 1, y: 0, duration: 1.3, ease: 'expo.out',
      delay: Number(el.dataset.delay || 0),
      scrollTrigger: { trigger: el, start: 'top 88%' },
    });
  });
}
