// Repères communs de la scène 3D.
export const FLOOR_Y = -0.555;
export const CHAIR_HEIGHT = 1.2; // = 102 cm, proportions relevées sur les photos

/**
 * Un centimètre dans la scène. Le GLB est plus étroit que la vraie chaise (52 cm) : on prend la moyenne des échelles
 * en hauteur et en largeur, pour que le sac paraisse à la bonne taille sur l'assise.
 */
export const CENTIMETER = (CHAIR_HEIGHT / 102 + 0.52 / 52) / 2;
