// Dimensions de l'ouverture, en px, recalculées à chaque redimensionnement.
import { mobile } from '../env';
import { clamp } from '../../lib/math';
import { frame, sketchFrame } from './elements';
import type { Size } from './ribbon-mask';

/** Marges qui découpent le cadre dans l'écran. */
export type Insets = { top: number; right: number; bottom: number; left: number };

export type HookLayout = {
  screen: Size;
  /** Cadre au centre, au chargement. */
  openingFrame: Insets;
  /** Une photo du ruban. */
  photo: Size;
  /** Échelle de la collection quand elle n'est encore qu'une photo du ruban. */
  collectionScale: number;
  ribbonRadius: number;
  /** Hauteur parcourue par le ruban en un tour. */
  ribbonPitch: number;
  /** Écart vertical entre les photos et le texte au centre du tube. */
  textClearance: number;
  /** Décalage de la chaise pour laisser la place aux rôles. */
  stageShift: { x: number; y: number };
};

export const FULL_SCREEN: Insets = { top: 0, right: 0, bottom: 0, left: 0 };

export function measureLayout(): HookLayout {
  const width = innerWidth;
  const height = frame.clientHeight;
  const photoWidth = mobile ? width * 0.36 : clamp(width * 0.14, 170, 260);
  return {
    screen: { width, height },
    openingFrame: measureOpeningFrame(),
    photo: { width: photoWidth, height: photoWidth * 1.25 },
    collectionScale: mobile ? 0.4 : Math.min(0.3, (photoWidth * 1.9) / width),
    ribbonRadius: mobile ? width * 0.5 : Math.min(width * 0.3, 520),
    ribbonPitch: height * (mobile ? 0.42 : 0.5),
    // sur mobile, le tube est trop étroit pour que la phrase se lise entre deux photos
    textClearance: mobile ? height * 0.25 : 0,
    stageShift: mobile ? { x: 0, y: height * 0.2 } : { x: width * 0.2, y: 0 },
  };
}

/** Sa taille est réglée en CSS (components/Sketch.astro), pour que l'écran de chargement la dessine sans attendre. */
function measureOpeningFrame(): Insets {
  // offset* : la place d'origine, même quand le ruban a déplacé le cadre
  const {
    offsetTop: top,
    offsetLeft: left,
    offsetWidth: width,
    offsetHeight: height,
  } = sketchFrame;
  return {
    top,
    right: frame.clientWidth - left - width,
    bottom: frame.clientHeight - top - height,
    left,
  };
}

/** Le même cadre, replié sur sa ligne du milieu. */
export function foldedInsets({ top, right, bottom, left }: Insets): Insets {
  const height = frame.clientHeight;
  const middle = (top + height - bottom) / 2;
  return { top: middle, right, bottom: height - middle, left };
}

/** Le même cadre, replié sur son bord bas. */
export function loweredInsets(insets: Insets): Insets {
  return { ...insets, top: frame.clientHeight - insets.bottom };
}
