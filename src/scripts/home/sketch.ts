// Écran de chargement (components/Sketch.astro) : la chaise se dessine au rythme du chargement des modèles.
import { gsap } from '../gsap';
import { reduce } from '../env';
import { query, queryAll } from '../dom';
import { clamp } from '../../lib/math';
import { VIEWS } from './chair-stage';
import { sketch, title } from './elements';
import { projectSketch } from './sketch-projection';

const SECONDS_BEFORE_DRAWING = 0.7; // la grille et le cadre d'abord (components/Sketch.astro)
const SECONDS_TO_DRAW = 1.7; // au plus vite, quand tout est déjà chargé
const STROKE_SPAN = 0.12; // part du dessin pendant laquelle un trait se trace
const ALREADY_SEEN = 'sketch';

export class Sketch {
  private figure = query<SVGSVGElement>('#sketch-figure', sketch);
  private counter = query('#sketch-count span', sketch);
  private strokes: SVGPathElement[] = [];
  private loaded = 0;
  private drawn = 0;
  private waited = 0;
  private onDrawn?: () => void;

  /** Le croquis n'est là qu'au premier chargement de la visite (script en tête de pages/index.astro). */
  static start() {
    return document.documentElement.classList.contains('is-sketching') ? new Sketch() : null;
  }

  private constructor() {
    this.placeFigure();
    addEventListener('resize', this.placeFigure);
    if (reduce) this.drawUpTo(1);
    else gsap.ticker.add(this.advance);
  }

  /** Part des fichiers déjà reçue, de 0 à 1. */
  setLoaded(fraction: number) {
    this.loaded = Math.max(this.loaded, fraction);
  }

  /** Tout est chargé : résolu une fois le dessin fini. */
  async finish() {
    this.setLoaded(1);
    if (this.drawn < 1) await new Promise<void>((resolve) => (this.onDrawn = resolve));
    const tracings = [...sketch.getAnimations({ subtree: true }), ...title.getAnimations()];
    await Promise.allSettled(tracings.map(({ finished }) => finished));
  }

  /** La 3D ne peut pas s'afficher : le croquis se termine et reste à sa place. */
  keepDrawing() {
    this.setLoaded(1);
    query('#sketch-count', sketch).hidden = true;
  }

  /** Le vrai cadre monte : le dessin ne reste qu'au-dessus de son bord. */
  clipAbove(top: number) {
    this.figure.style.clipPath = `inset(0 0 ${sketch.clientHeight - top}px 0)`;
  }

  /** Les traits de construction se retirent, la grille s'efface. */
  addExit(timeline: gsap.core.Timeline) {
    const parts = (selector: string) => queryAll(selector, sketch);
    // les animations CSS du tracé l'emporteraient sur GSAP
    sketch.getAnimations({ subtree: true }).forEach((animation) => animation.cancel());
    timeline
      .to(parts('.sketch-count'), { opacity: 0, duration: 0.4 }, 0)
      .to(parts('.sketch-x'), { scaleX: 0, duration: 0.9, ease: 'expo.inOut', stagger: 0.12 }, 0.7)
      .to(parts('.sketch-y'), { scaleY: 0, duration: 0.9, ease: 'expo.inOut', stagger: 0.12 }, 0.76)
      .to(parts('.sketch-header'), { scaleX: 0, duration: 1.2, ease: 'expo.inOut' }, 0.7)
      .to(parts('.sketch-grid'), { opacity: 0, duration: 1.2, ease: 'power1.inOut' }, 0.6);
  }

  remove() {
    gsap.ticker.remove(this.advance);
    removeEventListener('resize', this.placeFigure);
    document.documentElement.classList.remove('is-sketching');
    try {
      sessionStorage.setItem(ALREADY_SEEN, '1');
    } catch {}
  }

  private placeFigure = () => {
    const paths = projectSketch(VIEWS.opening, sketch.clientWidth, sketch.clientHeight);
    this.strokes = paths.map((d) => {
      const stroke = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      stroke.setAttribute('d', d);
      stroke.setAttribute('pathLength', '1');
      return stroke;
    });
    this.figure.replaceChildren(...this.strokes);
    this.drawUpTo(this.drawn);
  };

  private advance = (_time: number, deltaMs: number) => {
    if (document.documentElement.classList.contains('pt-cover')) return;
    const dt = Math.min(deltaMs, 50) / 1000;
    this.waited += dt;
    if (this.waited < SECONDS_BEFORE_DRAWING) return;
    this.drawUpTo(Math.min(this.loaded, this.drawn + dt / SECONDS_TO_DRAW));
    if (this.drawn < 1) return;
    gsap.ticker.remove(this.advance);
    this.onDrawn?.();
  };

  private drawUpTo(progress: number) {
    this.drawn = progress;
    this.counter.textContent = String(Math.round(progress * 100));
    const last = this.strokes.length - 1;
    this.strokes.forEach((stroke, i) => {
      const start = (i / last) * (1 - STROKE_SPAN);
      const traced = clamp((progress - start) / STROKE_SPAN, 0, 1);
      stroke.style.strokeDashoffset = String(1.05 * (1 - traced));
    });
  }
}
