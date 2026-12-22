// Environnement du navigateur, lu une seule fois au chargement.
// Tout script client qui a besoin de savoir « mouvement réduit ? mobile ? debug ? » l'importe d'ici.

/** prefers-reduced-motion : aucune animation longue, un état final fixe. */
export const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
/** Écran tactile (pointeur grossier) : on baisse la résolution des effets WebGL. */
export const coarse = matchMedia('(pointer: coarse)').matches;
/** Point de rupture unique du site (à garder aligné avec les @media (max-width: 900px) du CSS). */
export const BP_MOBILE = 900;
export const mobile = matchMedia(`(max-width: ${BP_MOBILE}px)`).matches;
/** Téléphone tenu debout, à relire après chaque rotation : couché, l'accueil reprend la composition de l'ordinateur. */
export const isPortraitPhone = () => mobile && innerWidth <= innerHeight;
/** Un grand téléphone qu'on tourne passe d'une version à l'autre : les pages à scène épinglée ou 3D repartent de zéro. */
export const reloadOnBreakpoint = () =>
  matchMedia(`(max-width: ${BP_MOBILE}px)`).addEventListener('change', () => location.reload());
/** Résolu quand les polices web sont prêtes (indispensable avant un SplitText). */
export const fontsReady: Promise<unknown> = (document as any).fonts?.ready ?? Promise.resolve();
/** Paramètres d'URL de mise au point : ?debug, ?debug=hs. */
export const params = new URLSearchParams(location.search);
export const debug = params.has('debug');
