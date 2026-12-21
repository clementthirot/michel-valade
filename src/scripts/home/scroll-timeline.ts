/**
 * Ce que fait l'ouverture au scroll (croquis de Clément, 2026-12-18). Les temps vont de 0 à 1 : la progression du pin.
 * 1. la chaise passe en plein écran, glisse à droite, les rôles de Michel et Armonie s'affichent (hook-texts.ts) ;
 * 2. le texte part, la section rétrécit en photo ;
 * 3. cette photo part sur un ruban qui tournoie, les autres suivent, un texte au centre ;
 * 4. la dernière photo du ruban est la collection, qui s'agrandit jusqu'au plein écran.
 */
import { gsap } from '../gsap';
import { queryAll } from '../dom';
import { VIEWS, type ChairStage } from './chair-stage';
import { kicker, ribbonTexts, roles, scrollCue, stage, title } from './elements';
import { clipFrame, frameInsets } from './intro';
import { FULL_SCREEN, type HookLayout } from './layout';
import { drawRibbon, ribbon, RIBBON_END } from './ribbon';

const RIBBON_TILT = -14;
const NOW_VISIBLE = { opacity: 1, filter: 'blur(0px)', y: 0 };
/** L'état de départ d'un fromTo ne s'applique qu'à son tour, pas dès sa création. */
const LATER = { immediateRender: false };

export function buildScrollTimeline(layout: HookLayout, chair: ChairStage) {
  const timeline = gsap.timeline({ paused: true, onUpdate: () => drawRibbon(layout) });
  ribbon.collectionScale = layout.collectionScale;
  goFullScreen(timeline, layout, chair);
  shrinkToPhoto(timeline, layout, chair);
  spinRibbon(timeline, chair);
  openCollection(timeline, layout);
  return timeline.set({}, {}, 1); // la timeline dure exactement 1
}

function goFullScreen(timeline: gsap.core.Timeline, layout: HookLayout, chair: ChairStage) {
  const { castShadow, softShadow, fullShadow, rig } = chair;
  timeline
    .fromTo(
      frameInsets,
      { ...layout.openingFrame },
      { ...FULL_SCREEN, duration: 0.1, ease: 'power2.inOut', onUpdate: clipFrame, ...LATER },
      0,
    )
    .fromTo(
      rig.view,
      { ...VIEWS.opening },
      { ...VIEWS.closeUp, duration: 0.12, ease: 'power1.inOut', ...LATER },
      0,
    )
    .fromTo(
      title,
      { opacity: 1, filter: 'blur(0px)', yPercent: 0, scale: 1 },
      {
        opacity: 0,
        filter: 'blur(18px)',
        yPercent: -35,
        scale: 1.06,
        duration: 0.05,
        ease: 'power1.in',
        ...LATER,
      },
      0.004,
    )
    .fromTo(
      [kicker, scrollCue],
      NOW_VISIBLE,
      { opacity: 0, filter: 'blur(8px)', y: -20, duration: 0.025, ...LATER },
      0,
    )
    .fromTo(
      castShadow,
      { opacity: softShadow },
      { opacity: fullShadow, duration: 0.06, ...LATER },
      0.04,
    )
    .fromTo(
      stage,
      { x: 0, y: 0 },
      { ...layout.stageShift, duration: 0.08, ease: 'power3.inOut', ...LATER },
      0.11,
    )
    .to(rig.view, { ...VIEWS.besideRoles, duration: 0.1, ease: 'power2.inOut' }, 0.12);
}

function shrinkToPhoto(timeline: gsap.core.Timeline, layout: HookLayout, { rig }: ChairStage) {
  timeline
    .fromTo(
      roles,
      NOW_VISIBLE,
      {
        opacity: 0,
        filter: 'blur(10px)',
        y: -30,
        duration: 0.035,
        ease: 'power1.in',
        ...LATER,
      },
      0.31,
    )
    .to(
      frameInsets,
      { ...layout.ribbonFrame, duration: 0.09, ease: 'power3.inOut', onUpdate: clipFrame },
      0.34,
    )
    .to(stage, { x: 0, y: 0, duration: 0.09, ease: 'power3.inOut' }, 0.34)
    .to(rig.view, { ...VIEWS.inRibbon, duration: 0.1, ease: 'power2.inOut' }, 0.34);
}

function spinRibbon(timeline: gsap.core.Timeline, { rig }: ChairStage) {
  const [firstText, secondText] = queryAll('.tube-t', ribbonTexts);
  const textExit = {
    opacity: 0,
    filter: 'blur(12px)',
    y: -24,
    ease: 'power1.in',
    ...LATER,
  };
  timeline
    .fromTo(
      ribbon,
      { tilt: 0 },
      { tilt: RIBBON_TILT, duration: 0.07, ease: 'power2.inOut', ...LATER },
      0.39,
    )
    .fromTo(ribbon, { photosOpacity: 0 }, { photosOpacity: 1, duration: 0.05, ...LATER }, 0.42)
    .fromTo(
      ribbon,
      { progress: 0 },
      { progress: RIBBON_END, duration: 0.47, ease: 'power1.inOut', ...LATER },
      0.43,
    )
    .to(rig.view, { theta: VIEWS.inRibbon.theta - 260, duration: 0.47, ease: 'none' }, 0.44)
    .fromTo(firstText, NOW_VISIBLE, { ...textExit, duration: 0.035 }, 0.63)
    .fromTo(secondText, NOW_VISIBLE, { ...textExit, duration: 0.03 }, 0.825);
}

function openCollection(timeline: gsap.core.Timeline, { collectionScale }: HookLayout) {
  timeline
    .to(ribbon, { tilt: 0, duration: 0.05, ease: 'power2.inOut' }, 0.86)
    .to(ribbon, { photosOpacity: 0, duration: 0.045 }, 0.865) // la collection reste seule
    .fromTo(
      ribbon,
      { collectionScale },
      { collectionScale: 1, duration: 0.08, ease: 'power3.inOut', ...LATER },
      0.91,
    );
}
