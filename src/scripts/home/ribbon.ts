// Le ruban : un seul fil hélicoïdal, la chaise (le cadre 3D) en tête, puis les photos, et la collection en dernier.
import { clamp } from '../../lib/math';
import { collection, frame, ribbonPhotos } from './elements';
import { clipFrame } from './intro';
import type { HookLayout } from './layout';
import { alongTilt, coveringMask, mixSizes, RIBBON_TILT, tiltedClip } from './ribbon-mask';

const ITEMS = [frame, ...ribbonPhotos, collection];

// En tours : écart entre deux photos, demi-fenêtre visible du fil et son fondu (4 à 5 photos à l'écran).
const PHOTO_GAP = 0.22;
const VISIBLE_HALF = 0.38;
const FADE = 0.22;

/** Part de la page collection visible dans sa photo du ruban : les angles du masque rognent peu le contenu. */
const COLLECTION_CROP = 0.88;

export const RIBBON_END = (ITEMS.length - 1) * PHOTO_GAP;

/** Animé par la timeline du scroll (scroll-timeline.ts). */
export const ribbon = {
  /** Avancée le long du fil, en tours. */
  progress: 0,
  photosOpacity: 0,
  /** 1 = les photos de devant passent sous le texte et celles de derrière au-dessus (mobile). */
  clearance: 0,
  /** Ouverture des masques : 0 = une photo du ruban, 1 = plein écran. */
  frameOpening: 1,
  collectionOpening: 0,
};

export function drawRibbon(layout: HookLayout) {
  ITEMS.forEach((item, i) => drawItem(item, i * PHOTO_GAP - ribbon.progress, layout));
  maskFrame(layout);
  maskCollection(layout);
}

function maskFrame({ screen, photo }: HookLayout) {
  if (ribbon.frameOpening === 1) clipFrame();
  else
    frame.style.clipPath = tiltedClip(mixSizes(photo, coveringMask(screen), ribbon.frameOpening));
}

function maskCollection({ screen }: HookLayout) {
  const { collectionOpening: opening } = ribbon;
  const { width, height } = coveringMask(screen);
  const visible = COLLECTION_CROP + (1 - COLLECTION_CROP) * opening;
  collection.style.clipPath =
    opening === 1 ? 'none' : tiltedClip({ width: width * visible, height: height * visible });
  collection.style.setProperty('--paper', `${((1 - opening) * 100).toFixed(1)}%`);
}

/** `offset` : position sur le fil, en tours. 0 = face à nous, positif = à venir (en bas), négatif = passée (en haut). */
function drawItem(item: HTMLElement, offset: number, layout: HookLayout) {
  const isPhoto = item !== frame && item !== collection;
  const opacity =
    (0.3 + (0.7 * (facing(offset) + 1)) / 2) *
    edgeFade(offset) *
    (isPhoto ? ribbon.photosOpacity : 1);
  const { x, y, z } = positionOnRibbon(offset, layout);
  const scale = item === collection ? collectionScaleAt(ribbon.collectionOpening, layout) : 1;
  const inPlace = Math.abs(offset) < 1e-4 && scale === 1;
  const turn = offset * 360 + (facing(offset) < 0 ? 180 : 0); // une photo passée derrière montre toujours sa face

  // tourner autour de l'axe incliné : les photos sont couchées dessus, les images masquées restent droites
  const uprightImage = isPhoto ? '' : ` rotateZ(${-RIBBON_TILT}deg)`;

  item.style.opacity = opacity.toFixed(3);
  item.style.visibility = opacity < 0.004 ? 'hidden' : 'visible';
  item.style.zIndex = String(Math.round(1000 + z));
  item.style.transform = inPlace
    ? 'none'
    : `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, ${(z - layout.ribbonRadius).toFixed(1)}px)` +
      ` rotateZ(${RIBBON_TILT}deg) rotateY(${turn.toFixed(2)}deg)${uprightImage} scale(${scale.toFixed(4)})`;
}

const collectionScaleAt = (opening: number, { collectionScale }: HookLayout) =>
  collectionScale + (1 - collectionScale) * opening;

/** 1 = devant, -1 = derrière. */
const facing = (offset: number) => Math.cos(offset * Math.PI * 2);

const edgeFade = (offset: number) => clamp(1 - (Math.abs(offset) - VISIBLE_HALF) / FADE, 0, 1);

function positionOnRibbon(
  offset: number,
  { ribbonRadius, ribbonPitch, textClearance }: HookLayout,
) {
  const angle = offset * Math.PI * 2;
  const x = ribbonRadius * Math.sin(angle);
  const z = ribbonRadius * Math.cos(angle);
  const seenFromAbove = (z - ribbonRadius) * 0.2;
  const aroundText = facing(offset) * textClearance * ribbon.clearance;
  const y = offset * ribbonPitch + seenFromAbove + aroundText;
  return { ...alongTilt(x, y), z };
}
