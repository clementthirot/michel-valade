// Dimensions de l'ouverture, en px, recalculées à chaque redimensionnement.
import { mobile } from '../env';
import { clamp } from '../../lib/math';
import { frame } from './elements';

/** Marges qui découpent le cadre dans l'écran. */
export type Insets = { top: number; right: number; bottom: number; left: number };

export type HookLayout = {
  /** Cadre au centre, au chargement. */
  openingFrame: Insets;
  /** Cadre réduit à une photo du ruban. */
  ribbonFrame: Insets;
  photoWidth: number;
  /** Échelle de la collection quand elle n'est encore qu'une photo du ruban. */
  collectionScale: number;
  ribbonRadius: number;
  /** Hauteur parcourue par le ruban en un tour. */
  ribbonPitch: number;
  /** Décalage de la chaise pour laisser la place aux rôles. */
  stageShift: { x: number; y: number };
};

export const FULL_SCREEN: Insets = { top: 0, right: 0, bottom: 0, left: 0 };

export function measureLayout(): HookLayout {
  const width = innerWidth;
  const height = frame.clientHeight;
  const photoWidth = mobile ? width * 0.36 : clamp(width * 0.14, 170, 260);
  return {
    openingFrame: measureOpeningFrame(width, height),
    ribbonFrame: centered(photoWidth, photoWidth * 1.25, width, height),
    photoWidth,
    collectionScale: mobile ? 0.48 : Math.min(0.3, (photoWidth * 1.9) / width),
    ribbonRadius: mobile ? width * 0.5 : Math.min(width * 0.3, 520),
    ribbonPitch: height * (mobile ? 0.42 : 0.5),
    stageShift: mobile ? { x: 0, y: height * 0.2 } : { x: width * 0.2, y: 0 },
  };
}

function measureOpeningFrame(screenWidth: number, screenHeight: number): Insets {
  const width = mobile ? screenWidth * 0.68 : clamp(screenWidth * 0.27, 300, 470);
  const height = Math.min(width * 1.32, screenHeight * (mobile ? 0.56 : 0.66));
  const top = (screenHeight - height) / 2 + screenHeight * 0.03;
  const side = (screenWidth - width) / 2;
  return { top, right: side, bottom: screenHeight - height - top, left: side };
}

function centered(width: number, height: number, screenWidth: number, screenHeight: number) {
  const vertical = (screenHeight - height) / 2;
  const horizontal = (screenWidth - width) / 2;
  return { top: vertical, right: horizontal, bottom: vertical, left: horizontal };
}

/** Le même cadre, replié sur sa ligne du milieu. */
export function foldedInsets({ top, right, bottom, left }: Insets): Insets {
  const height = frame.clientHeight;
  const middle = (top + height - bottom) / 2;
  return { top: middle, right, bottom: height - middle, left };
}
