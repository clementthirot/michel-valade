// L'ouverture épinglée de l'accueil : un cadre 3D et un titre, puis une séquence pilotée par le scroll.
import { gsap } from '../gsap';
import { debug, reduce } from '../env';
import { createChairStage, revealChair, type ChairStage } from './chair-stage';
import { collection, ribbonPhotos } from './elements';
import { pinHook } from './hook-pin';
import { HookTexts } from './hook-texts';
import { Intro } from './intro';
import { measureLayout, type HookLayout } from './layout';
import { drawRibbon } from './ribbon';
import { buildScrollTimeline } from './scroll-timeline';

const CATCH_UP_TIME = 0.16; // en secondes : le retard de l'affichage sur le scroll, le même à 30 ou 120 images/s

/** Progression du scroll dans la section épinglée : visée, et affichée (elle la rattrape en douceur). */
const hookScroll = { target: 0, current: 0 };

export async function initHome() {
  const layout = applyLayout();
  if (!reduce) pinHook((progress) => (hookScroll.target = progress));
  const intro = new Intro(layout);

  const chair = await createChairStage();
  revealChair(chair);
  if (reduce) return;
  const texts = new HookTexts(await intro.leadWords);
  playOnScroll(chair, intro, texts);
}

function applyLayout(): HookLayout {
  const layout = measureLayout();
  for (const photo of ribbonPhotos) photo.style.width = `${layout.photo.width}px`;
  return layout;
}

function playOnScroll(chair: ChairStage, intro: Intro, texts: HookTexts) {
  let timeline = startTimeline(chair);
  addEventListener('resize', () => {
    // rembobiner avant de reconstruire : sinon l'état courant deviendrait l'état de départ
    const progress = timeline.progress();
    timeline.progress(0).kill();
    timeline = startTimeline(chair, progress);
  });
  chair.rig.drift = 4;

  let drawnProgress = -1;
  gsap.ticker.add((_time, deltaMs) => {
    const dt = Math.min(deltaMs, 100) / 1000;
    const goal = texts.shouldHold(hookScroll.current, hookScroll.target)
      ? Math.min(hookScroll.target, 0.31)
      : hookScroll.target;
    hookScroll.current += (goal - hookScroll.current) * (1 - Math.exp(-dt / CATCH_UP_TIME));
    if (Math.abs(goal - hookScroll.current) < 1e-4) hookScroll.current = goal;

    const untouched = hookScroll.current < 0.002;
    if (!intro.done && untouched) return;
    if (!intro.done) intro.finish();

    texts.update(hookScroll.current, dt);
    if (hookScroll.current === drawnProgress) return;
    drawnProgress = hookScroll.current;
    timeline.progress(hookScroll.current);
    collection.style.pointerEvents = hookScroll.current > 0.98 ? 'auto' : 'none';
  });
  if (debug) exposeForInspection();
}

function startTimeline(chair: ChairStage, progress = 0) {
  const layout = applyLayout();
  const timeline = buildScrollTimeline(layout, chair);
  timeline.progress(progress);
  drawRibbon(layout);
  return timeline;
}

/** ?debug : `__home.setProgress(0.5)` fige l'ouverture à mi-parcours. */
function exposeForInspection() {
  (window as any).__home = {
    setProgress: (progress: number) => {
      hookScroll.target = hookScroll.current = progress;
    },
  };
}
