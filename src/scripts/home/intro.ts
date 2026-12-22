// Ouverture de page. D'ordinaire le cadre se déplie et le titre sort du flou lettre à lettre ; après l'écran de
// chargement, le vrai cadre et l'encre du titre remplissent leur dessin.
import { gsap, SplitText } from '../gsap';
import { reduce, fontsReady } from '../env';
import { foldedInsets, loweredInsets, measureLayout, type HookLayout, type Insets } from './layout';
import { frame, kicker, rolesLead, scrollCue, title } from './elements';
import type { Sketch } from './sketch';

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

  private titleChars: Element[] = [];

  constructor(
    { openingFrame }: HookLayout,
    private sketch: Sketch | null,
  ) {
    const closed = sketch ? loweredInsets(openingFrame) : foldedInsets(openingFrame);
    Object.assign(frameInsets, reduce ? openingFrame : closed);
    clipFrame();
    this.leadWords = reduce ? Promise.resolve([]) : this.prepareText();
    if (!reduce) this.speedUpOnInput();
  }

  finish() {
    this.timeline.progress(1);
    this.done = true;
  }

  /** Le croquis est fini et la scène prête : les vrais éléments prennent sa place. */
  async replaceSketch(sketch: Sketch) {
    await this.leadWords;
    if (this.done) {
      Object.assign(frameInsets, measureLayout().openingFrame);
      clipFrame();
      sketch.remove();
      return;
    }
    this.buildSketchTimeline(sketch);
    this.timeline.play();
  }

  private async prepareText() {
    if (!this.sketch) title.style.visibility = 'hidden';
    await fontsReady;
    const { chars } = SplitText.create(title, {
      type: 'chars,words',
      aria: 'auto',
      charsClass: 'fx-ch',
    });
    const { words } = SplitText.create(rolesLead, { type: 'words', aria: 'auto' });
    title.style.visibility = '';
    this.titleChars = chars;
    if (this.sketch) return words;
    this.buildTimeline(measureLayout().openingFrame, chars);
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
      );
    this.addCaptions();
  }

  private buildSketchTimeline(sketch: Sketch) {
    const { openingFrame } = measureLayout();
    Object.assign(frameInsets, loweredInsets(openingFrame));
    const ink = getComputedStyle(title).getPropertyValue('--title');
    this.timeline
      .to(
        frameInsets,
        {
          ...openingFrame,
          duration: 1.7,
          ease: 'power3.inOut',
          onUpdate: () => {
            clipFrame();
            sketch.clipAbove(frameInsets.top);
          },
        },
        0,
      )
      .to(
        this.titleChars,
        {
          color: ink,
          webkitTextStrokeColor: 'rgba(218, 215, 210, 0)',
          duration: 0.7,
          ease: 'power2.out',
          stagger: 0.022,
        },
        0.35,
      );
    sketch.addExit(this.timeline);
    this.addCaptions();
    this.timeline.call(() => {
      gsap.set(this.titleChars, { clearProps: 'color,webkitTextStrokeColor' });
      sketch.remove();
    });
  }

  private addCaptions() {
    this.timeline.fromTo(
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
