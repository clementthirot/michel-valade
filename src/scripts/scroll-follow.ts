import { clamp } from '../lib/math';

type Range = {
  /** Positions de scroll où l'apparition commence et finit. */
  from: number;
  to: number;
  /** Durée minimale de l'apparition, en secondes. */
  seconds: number;
};

/** Avance l'apparition et renvoie où elle en est (0 → 1). `jump` : se cale d'un coup sur le scroll. */
export type ScrollFollower = (position: number, dt: number, jump?: boolean) => number;

/**
 * Une apparition qui suit le scroll, mais à vitesse limitée : elle reste visible même sur un coup de molette.
 * Trois fois plus vite en remontant. La timeline garde l'état de départ : rien n'est visible avant `from`.
 */
export function followScroll(
  timeline: gsap.core.Timeline,
  { from, to, seconds }: Range,
): ScrollFollower {
  let progress = 0;
  timeline.pause(0);
  return (position, dt, jump = false) => {
    const goal = clamp((position - from) / (to - from), 0, 1);
    const maxStep = dt / seconds;
    const next = jump ? goal : progress + clamp(goal - progress, -3 * maxStep, maxStep);
    if (next !== progress) {
      progress = next;
      timeline.progress(progress);
    }
    return progress;
  };
}
