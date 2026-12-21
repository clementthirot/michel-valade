// Corps du sac en mètres, repère du modèle : contour ovale creusé au dos, façade vers +z.
// Mêmes cotes que shoot-blender/scripts/sac.py : 28 × 11,5 × 17 cm.
export const BAG_HALF_WIDTH = 0.14;
export const BAG_TOP = 0.17;
const DEPTH = 0.115;
const OVAL_POWER = 2.25;
const FRONT_BULGE = 0.92;

/** Contour ovale : u = position en largeur, de -1 à 1. */
const oval = (u: number) =>
  Math.pow(Math.max(0, 1 - Math.pow(Math.min(1, Math.abs(u)), OVAL_POWER)), 1 / OVAL_POWER);

/** Le même contour, creusé au milieu (dos du sac). */
const hollowOval = (u: number) => {
  const f = oval(u);
  return f - 0.52 * Math.exp(-((u / 0.46) ** 2)) * Math.sqrt(f);
};

const BACK_BULGE = Math.max(...Array.from({ length: 201 }, (_, i) => hollowOval(i / 200)));
const DEPTH_SCALE = DEPTH / (BACK_BULGE + FRONT_BULGE);
const MIDDLE = (BACK_BULGE - FRONT_BULGE) / 2;

export const bagFrontZ = (u: number) => (FRONT_BULGE * oval(u) + MIDDLE) * DEPTH_SCALE;
export const bagBackZ = (u: number) => -(hollowOval(u) - MIDDLE) * DEPTH_SCALE;
