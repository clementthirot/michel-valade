/**
 * Le plan de l'accueil (components/Plan.astro), épinglé et piloté par le scroll : le quadrillage se dessine, puis la
 * chaise et le sac ; la planche s'efface et un zoom sur les portraits mène à la section des artisans.
 * Les temps sont en écrans de scroll, de 0 à TOTAL.
 */
import { gsap, ScrollTrigger } from '../gsap';
import { debug, fontsReady, mobile, reduce } from '../env';
import { onSizeChange } from '../layout-change';
import { followScroll } from '../scroll-follow';
import { plan } from './elements';
import { drawGridLines, lineLength, measureGrid } from './grid';
import { PortraitsZoom } from './portraits-zoom';
import { placeSheet } from './sheet';
import { DrawingTracer } from './tracing';

const TOTAL = 4;
const SHEET_EXIT = 2.45;
const SMOOTHING = 0.12; // part du chemin restant parcourue à chaque image
/** L'état de départ d'un fromTo ne s'applique qu'à son tour, pas dès sa création. */
const LATER = { immediateRender: false };

/** Progression du scroll, de 0 à 1 : visée, et affichée (elle la rattrape en douceur). */
const planScroll = { target: 0, current: 0 };

/** À appeler après l'épinglage de l'ouverture : les sections épinglées se créent de haut en bas. */
export function initPlan() {
  const zoom = new PortraitsZoom();
  if (reduce) {
    showFinalState(zoom);
    return;
  }
  const tracer = new DrawingTracer();
  const texts = createTextEntrances();
  ScrollTrigger.create({
    trigger: plan.root,
    pin: true,
    start: 'top top',
    end: `+=${mobile ? 360 : 400}%`,
    anticipatePin: 1,
    onUpdate: ({ progress }) => (planScroll.target = progress),
  });
  fontsReady.then(() => playOnScroll(zoom, tracer, texts));
  if (debug) exposeForInspection();
}

function measure(zoom: PortraitsZoom) {
  const grid = measureGrid();
  drawGridLines(grid);
  placeSheet(grid);
  zoom.measure(grid);
}

/** Mouvement réduit : ni épinglage ni dessin, les portraits sont à leur place. */
function showFinalState(zoom: PortraitsZoom) {
  plan.root.classList.add('is-static');
  const place = () => {
    measure(zoom);
    zoom.progress = 1;
    zoom.apply();
    gsap.set(plan.portraits, { opacity: 1 });
  };
  fontsReady.then(place);
  addEventListener('resize', place);
}

function createTextEntrances() {
  const [michel, armonie] = plan.chapters;
  return [
    followScroll(createBlurEntrance([plan.eyebrow, ...michel.children], 0.14), {
      from: 0.15,
      to: 0.6,
      seconds: 0.9,
    }),
    followScroll(createBlurEntrance([...armonie.children], 0.14), {
      from: 1.2,
      to: 1.55,
      seconds: 0.8,
    }),
    followScroll(createBlurEntrance(plan.artisansTexts, 0.08), {
      from: 3.4,
      to: 3.8,
      seconds: 0.9,
    }),
  ];
}

const createBlurEntrance = (elements: Element[], stagger: number) =>
  gsap
    .timeline({ paused: true })
    .fromTo(
      elements,
      { opacity: 0, filter: 'blur(10px)', y: 26 },
      { opacity: 1, filter: 'blur(0px)', y: 0, duration: 0.5, stagger, ease: 'power2.out' },
    );

function playOnScroll(
  zoom: PortraitsZoom,
  tracer: DrawingTracer,
  texts: ReturnType<typeof createTextEntrances>,
) {
  let timeline = buildTimeline(zoom);
  onSizeChange(plan.stage, () => {
    // rembobiner avant de reconstruire : sinon l'état courant deviendrait l'état de départ
    const progress = timeline.progress();
    timeline.progress(0).kill();
    timeline = buildTimeline(zoom).progress(progress);
  });

  gsap.ticker.add((_time, deltaMs) => {
    const dt = Math.min(deltaMs, 100) / 1000;
    advanceScroll(tracer);
    if (timeline.progress() !== planScroll.current) timeline.progress(planScroll.current);
    const position = planScroll.current * TOTAL;
    tracer.update(position, dt);
    texts.forEach((follow) => follow(position, dt));
    plan.artisans.style.pointerEvents = position > 3.6 ? 'auto' : 'none';
  });
}

/** Scroll rapide : la planche attend la fin du dessin avant de s'effacer, sauf si on a déjà quitté la section. */
function advanceScroll(tracer: DrawingTracer) {
  const { target, current } = planScroll;
  const waiting = current * TOTAL <= SHEET_EXIT && target < 1 && !tracer.finished;
  const goal = waiting ? Math.min(target, SHEET_EXIT / TOTAL) : target;
  const next = current + (goal - current) * SMOOTHING;
  planScroll.current = Math.abs(goal - next) < 1e-4 ? goal : next;
}

function buildTimeline(zoom: PortraitsZoom) {
  measure(zoom);
  gsap.set(plan.portraits, { opacity: 0, clipPath: 'none' });
  const timeline = gsap.timeline({ paused: true });
  drawGrid(timeline);
  if (mobile) hideFirstChapter(timeline);
  hideSheet(timeline);
  showPortraits(timeline);
  zoomOnPortraits(timeline, zoom);
  return timeline.set({}, {}, TOTAL); // la timeline dure exactement TOTAL
}

function drawGrid(timeline: gsap.core.Timeline) {
  const lines = [...plan.grid.querySelectorAll('line')];
  for (const line of lines) line.style.strokeDasharray = String(lineLength(line));
  timeline.fromTo(
    lines,
    { opacity: 1, strokeDashoffset: (_: number, line: Element) => lineLength(line) },
    {
      opacity: 1,
      strokeDashoffset: 0,
      duration: 0.25,
      stagger: { each: 0.25 / lines.length, from: 'start' },
      ease: 'power2.out',
      ...LATER,
    },
    0,
  );
}

/** Mobile : le texte d'Armonie prend la place de celui de Michel. */
function hideFirstChapter(timeline: gsap.core.Timeline) {
  timeline.to(
    plan.chapters[0],
    { opacity: 0, filter: 'blur(10px)', y: -20, duration: 0.15, ease: 'power1.in' },
    1.03,
  );
}

function hideSheet(timeline: gsap.core.Timeline) {
  timeline.fromTo(
    [plan.text, plan.sheet],
    { opacity: 1, filter: 'blur(0px)' },
    { opacity: 0, filter: 'blur(10px)', duration: 0.16, ease: 'power1.in', ...LATER },
    SHEET_EXIT,
  );
}

/** L'opacité est dans les deux états : posée au seul départ, GSAP l'annule en remontant et ne la remet jamais. */
function showPortraits(timeline: gsap.core.Timeline) {
  timeline.fromTo(
    plan.portraits,
    { opacity: 1, clipPath: 'inset(100% 0 0 0)' },
    {
      opacity: 1,
      clipPath: 'inset(0% 0 0 0)',
      duration: 0.24,
      stagger: 0.1,
      ease: 'power3.out',
      ...LATER,
    },
    2.56,
  );
}

function zoomOnPortraits(timeline: gsap.core.Timeline, zoom: PortraitsZoom) {
  timeline
    .fromTo(
      zoom,
      { progress: 0 },
      { progress: 1, duration: 0.85, ease: 'power2.inOut', onUpdate: zoom.apply, ...LATER },
      2.8,
    )
    .fromTo(
      plan.grid,
      { opacity: 1 },
      { opacity: 0, duration: 0.55, ease: 'power1.in', ...LATER },
      2.97,
    );
}

/** ?debug : `__plan.setProgress(0.5)` fige le plan à mi-parcours. */
function exposeForInspection() {
  (window as any).__plan = {
    setProgress: (progress: number) => {
      planScroll.target = planScroll.current = progress;
    },
  };
}
