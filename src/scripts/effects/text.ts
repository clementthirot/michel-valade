// Apparitions de texte déclarées dans le markup : data-r1, data-chars, data-blur, data-words.
import { gsap, SplitText } from '../gsap';
import { reduce, fontsReady } from '../env';

/** `data-r1` : les lignes montent dans un masque. */
export function revealMaskedLines(el: HTMLElement) {
  if (reduce) {
    gsap.from(el, {
      opacity: 0,
      duration: 0.3,
      scrollTrigger: { trigger: el, start: 'top 90%', once: true },
    });
    return;
  }
  fontsReady.then(() => {
    SplitText.create(el, {
      type: 'lines',
      mask: 'lines',
      autoSplit: true,
      aria: 'auto',
      onSplit: ({ lines }) =>
        gsap.from(lines, {
          yPercent: 110,
          duration: 1.2,
          stagger: 0.08,
          ease: 'expo.out',
          scrollTrigger: { trigger: el, start: 'top 85%', once: true },
        }),
    });
  });
}

/** `data-chars` : les lettres sortent du flou une à une (titres courts, masqués par global.css jusque-là). */
export function revealChars(el: HTMLElement) {
  if (reduce) return;
  fontsReady.then(() => {
    const { chars } = SplitText.create(el, {
      type: 'chars,words',
      aria: 'auto',
      charsClass: 'fx-ch',
    });
    el.classList.add('is-split');
    gsap.from(chars, {
      opacity: 0,
      filter: 'blur(14px)',
      yPercent: 30,
      scale: 1.08,
      duration: 1.4,
      ease: 'expo.out',
      stagger: { each: 0.035, from: 'start' },
      scrollTrigger: { trigger: el, start: 'top 85%', once: true },
      clearProps: 'filter',
    });
  });
}

/**
 * `data-blur` : flou + translation, ligne par ligne ; `data-blur="el"` : l'élément entier (carte, image, bouton).
 * `data-blur-delay` : retard en secondes.
 */
export function revealFromBlur(el: HTMLElement) {
  if (reduce) return;
  const delay = Number(el.dataset.blurDelay ?? 0);
  if (el.dataset.blur === 'el') revealBlockFromBlur(el, delay);
  else revealLinesFromBlur(el, delay);
}

const blurTrigger = (el: HTMLElement) => ({ trigger: el, start: 'top 88%', once: true });

function revealBlockFromBlur(el: HTMLElement, delay: number) {
  gsap.from(el, {
    opacity: 0,
    filter: 'blur(16px)',
    y: 40,
    duration: 1.4,
    delay,
    ease: 'expo.out',
    scrollTrigger: blurTrigger(el),
    clearProps: 'filter',
  });
}

function revealLinesFromBlur(el: HTMLElement, delay: number) {
  el.style.visibility = 'hidden';
  fontsReady.then(() => {
    const { lines } = SplitText.create(el, { type: 'lines', aria: 'auto' });
    el.style.visibility = '';
    gsap.from(lines, {
      opacity: 0,
      filter: 'blur(12px)',
      yPercent: 60,
      duration: 1.3,
      delay,
      ease: 'expo.out',
      stagger: 0.09,
      scrollTrigger: blurTrigger(el),
      clearProps: 'filter',
    });
  });
}

/** `data-words` : le paragraphe se remplit mot à mot avec le scroll. */
export function fillWordsOnScroll(el: HTMLElement) {
  if (reduce) return;
  fontsReady.then(() => {
    const { words } = SplitText.create(el, { type: 'words', aria: 'auto' });
    gsap.fromTo(
      words,
      { opacity: 0.14 },
      {
        opacity: 1,
        ease: 'none',
        stagger: 0.1,
        scrollTrigger: { trigger: el, start: 'top 80%', end: 'bottom 45%', scrub: true },
      },
    );
  });
}
