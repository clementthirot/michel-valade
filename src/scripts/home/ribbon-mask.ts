// Le masque des images du ruban : un rectangle incliné dans l'axe du tube, alors que l'image dessous reste droite.
// Il s'ouvre jusqu'à couvrir l'écran sans jamais pivoter.
import { DEG_TO_RAD } from '../../lib/math';

/** Inclinaison du tube, en degrés. */
export const RIBBON_TILT = -14;

export type Size = { width: number; height: number };

const cos = Math.cos(RIBBON_TILT * DEG_TO_RAD);
const sin = Math.sin(RIBBON_TILT * DEG_TO_RAD);

/** Coordonnées écran d'un point donné dans le repère incliné du tube. */
export const alongTilt = (x: number, y: number) => ({ x: x * cos - y * sin, y: x * sin + y * cos });

/** Le plus petit masque incliné qui couvre tout un écran. */
export const coveringMask = ({ width, height }: Size): Size => ({
  width: width * cos + height * Math.abs(sin),
  height: width * Math.abs(sin) + height * cos,
});

/** Taille du masque entre `closed` (ouverture 0) et `open` (ouverture 1). */
export const mixSizes = (closed: Size, open: Size, opening: number): Size => ({
  width: closed.width + (open.width - closed.width) * opening,
  height: closed.height + (open.height - closed.height) * opening,
});

/** `clip-path` du masque, centré dans son élément. */
export function tiltedClip({ width, height }: Size) {
  const corners = [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ].map(([right, down]) => {
    const { x, y } = alongTilt((right * width) / 2, (down * height) / 2);
    return `calc(50% + ${x.toFixed(2)}px) calc(50% + ${y.toFixed(2)}px)`;
  });
  return `polygon(${corners.join(', ')})`;
}
