// Effets de section et d'image liés au scroll : data-curtain, data-parallax.
import { gsap } from '../gsap';
import { mobile, reduce } from '../env';

/** `data-curtain` : la section monte par-dessus la précédente, qui s'assombrit et recule. */
export function raiseCurtain(section: HTMLElement) {
  if (reduce) return;
  gsap.fromTo(
    section,
    { clipPath: 'inset(8% 0 0 0)' },
    {
      clipPath: 'inset(0% 0 0 0)',
      ease: 'none',
      scrollTrigger: { trigger: section, start: 'top bottom', end: 'top 30%', scrub: true },
    },
  );
  const previous = section.previousElementSibling;
  if (!previous || previous.classList.contains('pin-spacer')) return;
  gsap.to(previous, {
    opacity: 0.35,
    scale: mobile ? 1 : 0.97, // réduite, la fiche décrocherait la bascule collée sous l'en-tête
    ease: 'none',
    transformOrigin: '50% 100%',
    scrollTrigger: { trigger: section, start: 'top 90%', end: 'top 10%', scrub: true },
  });
}

/**
 * `data-parallax` : le cadre reste fixe, l'image glisse dedans. La valeur est l'amplitude, en % de la hauteur de l'image.
 * Passe par la variable --py (global.css) : `transform` reste libre pour le survol.
 */
export function slideImageInFrame(frame: HTMLElement) {
  if (reduce) return;
  const amplitude = Number(frame.dataset.parallax) || 5;
  gsap.fromTo(
    frame,
    { '--py': `-${amplitude}%` },
    {
      '--py': `${amplitude}%`,
      ease: 'none',
      scrollTrigger: { trigger: frame, start: 'top bottom', end: 'bottom top', scrub: true },
    },
  );
}
