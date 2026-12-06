// Recettes de texte R1–R4 (brief product design §4).
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';
gsap.registerPlugin(ScrollTrigger, SplitText);

export const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const fontsReady = (document as any).fonts?.ready ?? Promise.resolve();

/** R1 — lignes masquées. `manual` : l'animation attend play() (ouverture de la home). */
export function lines(el: HTMLElement, opts: { manual?: boolean; delay?: number; start?: string } = {}) {
  let played = false; let anim: gsap.core.Tween | undefined; let resolveReady: () => void;
  const ready = new Promise<void>((r) => (resolveReady = r));
  const api = {
    ready,
    play: () => { played = true; if (anim) anim.play(); else el.style.visibility = ''; },
    show: () => { played = true; anim?.progress(1); el.style.visibility = ''; },
  };
  if (reduce) {
    el.style.visibility = '';
    if (!opts.manual) gsap.from(el, { opacity: 0, duration: 0.3, scrollTrigger: { trigger: el, start: opts.start ?? 'top 90%', once: true } });
    else { api.play = () => { gsap.fromTo(el, { opacity: 0 }, { opacity: 1, duration: 0.3 }); }; api.show = () => {}; }
    resolveReady!(); return api;
  }
  fontsReady.then(() => {
    SplitText.create(el, {
      type: 'lines', mask: 'lines', autoSplit: true, aria: 'auto', linesClass: 'r1-line',
      onSplit(self: SplitText) {
        el.style.visibility = '';
        if (played && anim && anim.progress() === 1) return;
        anim = gsap.from(self.lines, {
          yPercent: 110, duration: 1.2, stagger: 0.08, ease: 'expo.out', delay: opts.delay ?? 0,
          paused: !!opts.manual && !played,
          scrollTrigger: opts.manual ? undefined : { trigger: el, start: opts.start ?? 'top 85%', once: true },
        });
        resolveReady();
        return anim;
      },
    });
  });
  return api;
}

/** R2 — compteur mécanique : chaque chiffre de `.ctr` défile dans un masque d'une ligne. */
export function counter(el: HTMLElement, opts: { manual?: boolean; delay?: number } = {}) {
  const value = el.textContent!.trim();
  if (el.dataset.ctrDone) return { play: () => {} };
  el.dataset.ctrDone = '1';
  el.setAttribute('aria-label', value);
  el.innerHTML = [...value].map((c) => /\d/.test(c)
    ? `<span class="ctr-d" aria-hidden="true"><span class="ctr-col" data-d="${c}">${'0123456789'.split('').join('<br>')}</span></span>`
    : `<span aria-hidden="true">${c}</span>`).join('');
  const cols = [...el.querySelectorAll<HTMLElement>('.ctr-col')];
  const final = () => cols.forEach((c) => gsap.set(c, { yPercent: -10 * Number(c.dataset.d) }));
  if (reduce) { final(); return { play: () => {} }; }
  const tl = gsap.timeline({ paused: true, delay: opts.delay ?? 0 });
  cols.forEach((c, i) => tl.to(c, { yPercent: -10 * Number(c.dataset.d), duration: 1.6, ease: 'expo.inOut' }, i * 0.06));
  if (!opts.manual) ScrollTrigger.create({ trigger: el, start: 'top bottom', once: true, onEnter: () => tl.play() });
  return { play: () => tl.play() };
}

/** R3 — bande horizontale pilotée par le scroll (contenu dupliqué dans le markup). */
export function band(el: HTMLElement) {
  if (reduce) return;
  const track = el.querySelector<HTMLElement>('.band-track')!;
  gsap.fromTo(track, { xPercent: 0 }, { xPercent: -50, ease: 'none', scrollTrigger: { trigger: el, start: 'top bottom', end: 'bottom top', scrub: 1 } });
}

/** R4 — mot qui change : deux mots superposés dans un masque d'une ligne. */
export function swap(el: HTMLElement, index: number) {
  const words = [...el.querySelectorAll<HTMLElement>('.swap-w')];
  const cur = Number(el.dataset.i ?? 0); if (cur === index) return;
  el.dataset.i = String(index);
  const d = reduce ? 0 : 0.9; const dir = index > cur ? 1 : -1;
  words.forEach((w, i) => {
    if (i === index) gsap.fromTo(w, { yPercent: 100 * dir, y: 0 }, { yPercent: 0, y: 0, duration: d, ease: 'expo.inOut', overwrite: true });
    else gsap.to(w, { yPercent: -100 * dir, y: 0, duration: i === cur ? d : 0, ease: 'expo.inOut', overwrite: true });
  });
}

/** Branche les recettes déclarées dans le markup. */
export function autoText(root: ParentNode = document) {
  root.querySelectorAll<HTMLElement>('[data-r1]').forEach((el) => lines(el));
  root.querySelectorAll<HTMLElement>('.ctr[data-auto]').forEach((el) => counter(el));
  root.querySelectorAll<HTMLElement>('.band').forEach((el) => band(el));
}
