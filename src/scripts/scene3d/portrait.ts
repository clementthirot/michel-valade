/** Dans un cadre en hauteur, la caméra recule de ce facteur pour garder la pièce entière. */
export const portraitFactor = (aspect: number) => (aspect < 1 ? 0.85 / Math.max(aspect, 0.55) : 1);
