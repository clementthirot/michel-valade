// Le tracé des deux pièces se joue dans le temps, pas au rythme du scroll : on voit la main dessiner même à la molette.
import { gsap } from '../gsap';
import { clamp } from '../../lib/math';
import { queryAll } from '../dom';
import { drawingOf } from './elements';

type TracedDrawing = {
  /** Positions de scroll où le tracé démarre, et où il doit être terminé. */
  from: number;
  to: number;
  seconds: number;
  progress: number;
  timeline: gsap.core.Timeline;
};

export class DrawingTracer {
  private chair: TracedDrawing;
  private bag: TracedDrawing;

  constructor() {
    const trace = (id: string, from: number, to: number, seconds: number) => ({
      from,
      to,
      seconds,
      progress: 0,
      timeline: createTracing(drawingOf(id)),
    });
    this.chair = trace('chair', 0.35, 1.5, 2.5);
    this.bag = trace('bag', 1.3, 2.35, 2);
  }

  get finished() {
    return this.bag.progress === 1;
  }

  /** Le sac attend que la chaise soit finie ; en remontant, c'est le sac qui se rembobine d'abord. */
  update(position: number, dt: number) {
    advance(this.chair, position, dt, { canDraw: true, canRewind: this.bag.progress === 0 });
    advance(this.bag, position, dt, { canDraw: this.chair.progress === 1, canRewind: true });
  }
}

/** En retard sur le scroll, le tracé va jusqu'à 3,5 fois plus vite. */
function advance(
  drawing: TracedDrawing,
  position: number,
  dt: number,
  { canDraw, canRewind }: { canDraw: boolean; canRewind: boolean },
) {
  const { from, to, seconds, progress } = drawing;
  let next = progress;
  if (position < from) {
    if (canRewind) next -= (dt / seconds) * 4;
  } else if (canDraw) {
    const lateness = Math.max(0, clamp((position - from) / (to - from), 0, 1) - progress);
    next += (dt / seconds) * Math.min(3.5, 1 + 8 * lateness);
  }
  next = clamp(next, 0, 1);
  if (next === progress) return;
  drawing.progress = next;
  drawing.timeline.progress(next);
}

/** Un trait après l'autre, avec un léger recouvrement : le sol, la structure, les détails, les cotes, puis la légende. */
function createTracing(drawing: Element) {
  const timeline = gsap.timeline({ paused: true });
  const find = (selector: string) => queryAll<SVGGeometryElement>(selector, drawing);

  // autoRound: false est indispensable : GSAP arrondit les px à l'entier, et avec pathLength = 1 le trait
  // apparaîtrait d'un bloc
  const drawLine = (line: Element, duration: number, at: number) =>
    timeline.fromTo(
      line,
      { strokeDashoffset: 1.05, autoRound: false },
      { strokeDashoffset: 0, duration, ease: 'power2.inOut', autoRound: false },
      at,
    );
  const show = (elements: Element | Element[], at: number) =>
    timeline.fromTo(elements, { opacity: 0 }, { opacity: 1, duration: 0.35, stagger: 0.12 }, at);
  const drawLinesInTurn = (
    lines: SVGGeometryElement[],
    { base, perLength, spacing }: { base: number; perLength: number; spacing: number },
  ) => {
    for (const line of lines) {
      const duration = base + perLength * Math.sqrt(line.getTotalLength());
      drawLine(line, duration, time);
      time += duration * spacing;
    }
  };

  let time = 0.25;
  drawLine(find('.bp-sol')[0], 0.7, 0);
  drawLinesInTurn(find('.bp-m'), { base: 0.3, perLength: 0.045, spacing: 0.3 });
  show(find('.bp-v'), time);
  drawLinesInTurn(find('.bp-d'), { base: 0.2, perLength: 0.04, spacing: 0.16 });
  find('.bp-r').forEach((guide) => drawLine(guide, 0.4, time));
  time += 0.15;
  for (const dimension of find('.bp-dim')) {
    const [line, startTick, endTick] = queryAll('.bp-l', dimension);
    drawLine(line, 0.6, time);
    drawLine(startTick, 0.2, time + 0.45);
    drawLine(endTick, 0.2, time + 0.55);
    show(queryAll('text', dimension), time + 0.65);
    time += 0.35;
  }
  drawLine(find('.bp-cart .bp-l')[0], 0.8, time);
  show(find('.bp-cart text'), time + 0.3);
  return timeline;
}
