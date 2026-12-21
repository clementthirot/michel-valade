// Ouverture de page : le cadre se déplie, le titre sort du flou lettre à lettre.
import { gsap, SplitText } from '../gsap';
import { reduce, fontsReady } from '../env';
import { foldedInsets, type HookLayout, type Insets } from './layout';
import { frame, kicker, rolesLead, scrollCue, title } from './elements';

/** Découpe actuelle du cadre, animée par l'ouverture puis par le scroll. */
export const frameInsets: Insets = { top: 0, right: 0, bottom: 0, left: 0 };

export function clipFrame() {
  const { top, right, bottom, left } = frameInsets;
  frame.style.clipPath = `inset(${top}px ${right}px ${bottom}px ${left}px)`;
}

export class Intro {
  done = reduce || scrollY > 10;
  /** Mots de la phrase des rôles, découpés une fois les polices prêtes. */
  leadWords: Promise<Element[]>;
  private timeline = gsap.timeline({ paused: true, onComplete: () => (this.done = true) });

  constructor({ openingFrame }: HookLayout) {
    Object.assign(frameInsets, reduce ? openingFrame : foldedInsets(openingFrame));
    clipFrame();
    this.leadWords = reduce ? Promise.resolve([]) : this.prepareText(openingFrame);
    if (!reduce) this.speedUpOnInput();
  }

  finish() {
    this.timeline.progress(1);
    this.done = true;
  }

  private async prepareText(openingFrame: Insets) {
    title.style.visibility = 'hidden';
    await fontsReady;
    const { chars } = SplitText.create(title, {
      type: 'chars,words',
      aria: 'auto',
      charsClass: 'fx-ch',
    });
    const { words } = SplitText.create(rolesLead, { type: 'words', aria: 'auto' });
    title.style.visibility = '';
    this.buildTimeline(openingFrame, chars);
    if (this.done) this.timeline.progress(1);
    else this.timeline.play();
    return words;
  }

  private buildTimeline(openingFrame: Insets, titleChars: Element[]) {
    this.timeline
      .to(
        frameInsets,
        { ...openingFrame, duration: 1.4, ease: 'expo.inOut', onUpdate: clipFrame },
        0,
      )
      .fromTo(
        titleChars,
        { opacity: 0, filter: 'blur(14px)', yPercent: 40 },
        {
          opacity: 1,
          filter: 'blur(0px)',
          yPercent: 0,
          duration: 1.5,
          ease: 'expo.out',
          stagger: 0.035,
        },
        0.6,
      )
      .fromTo(
        [kicker, scrollCue],
        { opacity: 0, filter: 'blur(8px)', y: 16 },
        { opacity: 1, filter: 'blur(0px)', y: 0, duration: 1, ease: 'expo.out', stagger: 0.1 },
        1.3,
      );
  }

  private speedUpOnInput() {
    for (const type of ['wheel', 'touchmove', 'keydown'])
      addEventListener(type, () => this.timeline.timeScale(3), { once: true, passive: true });
  }
}
