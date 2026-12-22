/**
 * Ce que fait l'ouverture au scroll (croquis de Clément, 2026-12-18). Les temps vont de 0 à 1 : la progression du pin.
 * 1. la chaise passe en plein écran, glisse à droite, les rôles de Michel et Armonie s'affichent (hook-texts.ts) ;
 * 2. le texte part, un masque incliné dans l'axe du tube se referme sur l'image, qui reste droite ;
 * 3. avant même qu'il soit fermé, cette photo part sur un ruban qui tournoie, les autres suivent, un texte au centre ;
 * 4. la dernière photo du ruban est la collection ; son masque s'ouvre jusqu'au plein écran pendant que le ruban s'arrête.
 */
import { gsap } from '../gsap';
import { queryAll } from '../dom';
import { VIEWS, type ChairStage } from './chair-stage';
import { kicker, ribbonTexts, roles, scrollCue, stage, title } from './elements';
import { frameInsets } from './intro';
import { FULL_SCREEN, type HookLayout } from './layout';
import { drawRibbon, ribbon, RIBBON_END } from './ribbon';

const NOW_VISIBLE = { opacity: 1, filter: 'blur(0px)', y: 0 };
/** L'état de départ d'un fromTo ne s'applique qu'à son tour, pas dès sa création. */
const LATER = { immediateRender: false };

export function buildScrollTimeline(layout: HookLayout, chair: ChairStage) {
  const timeline = gsap.timeline({ paused: true, onUpdate: () => drawRibbon(layout) });
  goFullScreen(timeline, layout, chair);
  shrinkToPhoto(timeline, chair);
  spinRibbon(timeline, chair);
  openCollection(timeline);
  return timeline.set({}, {}, 1); // la timeline dure exactement 1
}

function goFullScreen(timeline: gsap.core.Timeline, layout: HookLayout, chair: ChairStage) {
  const { castShadow, softShadow, fullShadow, rig } = chair;
  const besideRoles = { ...VIEWS.besideRoles, r: VIEWS.besideRoles.r * layout.stageRetreat };
  timeline
    .fromTo(
      frameInsets,
      { ...layout.openingFrame },
      { ...FULL_SCREEN, duration: 0.1, ease: 'power2.inOut', ...LATER },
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
    .to(rig.view, { ...besideRoles, duration: 0.1, ease: 'power2.inOut' }, 0.12);
}

function shrinkToPhoto(timeline: gsap.core.Timeline, { rig }: ChairStage) {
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
    .fromTo(
      ribbon,
      { frameOpening: 1 },
      { frameOpening: 0, duration: 0.09, ease: 'power3.inOut', ...LATER },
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
    .fromTo(ribbon, { photosOpacity: 0 }, { photosOpacity: 1, duration: 0.05, ...LATER }, 0.4)
    .fromTo(
      ribbon,
      { progress: 0 },
      { progress: RIBBON_END, duration: 0.5, ease: 'power1.inOut', ...LATER },
      0.4,
    )
    .fromTo(
      ribbon,
      { clearance: 0 },
      { clearance: 1, duration: 0.1, ease: 'sine.inOut', ...LATER },
      0.43,
    )
    .to(ribbon, { clearance: 0, duration: 0.09, ease: 'sine.inOut' }, 0.79)
    .to(rig.view, { theta: VIEWS.inRibbon.theta - 260, duration: 0.47, ease: 'none' }, 0.44)
    .fromTo(firstText, NOW_VISIBLE, { ...textExit, duration: 0.035 }, 0.63)
    .fromTo(secondText, NOW_VISIBLE, { ...textExit, duration: 0.03 }, 0.825);
}

function openCollection(timeline: gsap.core.Timeline) {
  timeline
    .to(ribbon, { photosOpacity: 0, duration: 0.045 }, 0.865) // la collection reste seule
    .fromTo(
      ribbon,
      { collectionOpening: 0 },
      { collectionOpening: 1, duration: 0.12, ease: 'power3.inOut', ...LATER },
      0.86,
    );
}
