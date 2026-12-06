import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { autoText, reduce } from './text';
gsap.registerPlugin(ScrollTrigger);

export let lenis: Lenis | undefined;

export function initReveals() {
  autoText();
  if (reduce) return;
  // Défilement doux (lerp 0.08, recommandé par la DA), synchronisé avec ScrollTrigger
  lenis = new Lenis({ lerp: 0.08 });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((t) => lenis!.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);
  document.addEventListener('click', (e) => {
    if ((e.target as HTMLElement).closest('.menu-btn')) document.body.classList.contains('menu-open') ? lenis!.stop() : lenis!.start();
  });

  document.querySelectorAll<HTMLElement>('.reveal').forEach((el) => {
    gsap.to(el, {
      opacity: 1, y: 0, duration: 1.3, ease: 'expo.out',
      delay: Number(el.dataset.delay || 0),
      scrollTrigger: { trigger: el, start: 'top 88%' },
    });
  });
  // tuiles matière : ouverture par clip-path + légère parallaxe (≤ 6 %)
  document.querySelectorAll<HTMLElement>('[data-clip]').forEach((el) => {
    gsap.fromTo(el, { clipPath: 'inset(100% 0 0 0)' }, { clipPath: 'inset(0% 0 0 0)', duration: 1.4, ease: 'expo.out', scrollTrigger: { trigger: el, start: 'top 85%', once: true } });
    const inner = el.querySelector('.tex');
    if (inner) gsap.fromTo(inner, { yPercent: -6, scale: 1.12 }, { yPercent: 6, scale: 1.12, ease: 'none', scrollTrigger: { trigger: el, start: 'top bottom', end: 'bottom top', scrub: true } });
  });
}
