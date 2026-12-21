// Le ruban : un seul fil hélicoïdal, la chaise (le cadre 3D) en tête, puis les photos, et la collection en dernier.
import { clamp, DEG_TO_RAD } from '../../lib/math';
import { collection, frame, ribbonPhotos } from './elements';
import type { HookLayout } from './layout';

const ITEMS = [frame, ...ribbonPhotos, collection];

// En tours : écart entre deux photos, demi-fenêtre visible du fil et son fondu (4 à 5 photos à l'écran).
const PHOTO_GAP = 0.22;
const VISIBLE_HALF = 0.38;
const FADE = 0.22;

export const RIBBON_END = (ITEMS.length - 1) * PHOTO_GAP;

/** Animé par la timeline du scroll (scroll-timeline.ts). */
export const ribbon = {
  /** Avancée le long du fil, en tours. */
  progress: 0,
  /** Inclinaison de l'axe, en degrés. */
  tilt: 0,
  photosOpacity: 0,
  collectionScale: 0.3,
};

export function drawRibbon(layout: HookLayout) {
  ITEMS.forEach((item, i) => drawItem(item, i * PHOTO_GAP - ribbon.progress, layout));
}

/** `offset` : position sur le fil, en tours. 0 = face à nous, positif = à venir (en bas), négatif = passée (en haut). */
function drawItem(item: HTMLElement, offset: number, layout: HookLayout) {
  const facing = Math.cos(offset * Math.PI * 2); // 1 = devant, -1 = derrière
  const isPhoto = item !== frame && item !== collection;
  const opacity =
    (0.3 + (0.7 * (facing + 1)) / 2) * edgeFade(offset) * (isPhoto ? ribbon.photosOpacity : 1);
  const { x, y, z } = positionOnRibbon(offset, layout);
  const scale = item === collection ? ribbon.collectionScale : 1;
  const inPlace = Math.abs(offset) < 1e-4 && Math.abs(ribbon.tilt) < 1e-3 && scale === 1;
  const turn = offset * 360 + (facing < 0 ? 180 : 0); // une photo passée derrière montre toujours sa face

  item.style.opacity = opacity.toFixed(3);
  item.style.visibility = opacity < 0.004 ? 'hidden' : 'visible';
  item.style.zIndex = String(Math.round(1000 + z));
  item.style.transform = inPlace
    ? 'none'
    : `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, ${(z - layout.ribbonRadius).toFixed(1)}px)` +
      ` rotateZ(${ribbon.tilt}deg) rotateY(${turn.toFixed(2)}deg) scale(${scale.toFixed(4)})`;
}

const edgeFade = (offset: number) => clamp(1 - (Math.abs(offset) - VISIBLE_HALF) / FADE, 0, 1);

function positionOnRibbon(offset: number, { ribbonRadius, ribbonPitch }: HookLayout) {
  const angle = offset * Math.PI * 2;
  const x = ribbonRadius * Math.sin(angle);
  const z = ribbonRadius * Math.cos(angle);
  const y = offset * ribbonPitch + (z - ribbonRadius) * 0.2; // l'anneau vu d'un peu au-dessus
  const cos = Math.cos(ribbon.tilt * DEG_TO_RAD);
  const sin = Math.sin(ribbon.tilt * DEG_TO_RAD);
  return { x: x * cos - y * sin, y: x * sin + y * cos, z };
}
