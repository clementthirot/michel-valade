// La scène 3D de l'accueil : le sac posé sur la chaise, dans le cadre.
import { gsap } from '../gsap';
import { mobile, reduce } from '../env';
import type { ModelSpec } from '../../data/pieces';
import type { CameraView } from '../scene3d/camera-rig';
import { stage } from './elements';

const centered = { tx: 0, tz: 0, fov: 30 };

/** Vues de la caméra, dans l'ordre du scroll. */
export const VIEWS = {
  /** La chaise tient dans le cadre d'ouverture. */
  opening: { ...centered, theta: 28, phi: 12, r: mobile ? 5.4 : 6.3, ty: 0.02 },
  /** Plein écran, tournée et rapprochée. */
  closeUp: { ...centered, theta: -38, phi: 6, r: mobile ? 4.1 : 3.1, ty: mobile ? -0.16 : 0.06 },
  /** Plein écran, à droite du texte des rôles. */
  besideRoles: { ...centered, theta: -70, phi: 8, r: mobile ? 6.4 : 4.4, ty: 0.04 },
  /** Réduite dans sa photo du ruban. */
  inRibbon: { ...centered, theta: -140, phi: 10, r: mobile ? 11 : 11.5, ty: 0.02 },
} satisfies Record<string, CameraView>;

export type ChairStage = Awaited<ReturnType<typeof createChairStage>>;

/** Part du chargement une fois three.js reçu ; le reste suit les modèles. */
const VIEWER_SHARE = 0.2;

export async function createChairStage(onProgress?: (fraction: number) => void) {
  const { Viewer } = await import('../scene3d/viewer');
  onProgress?.(VIEWER_SHARE);
  const viewer = new Viewer(stage);
  Object.assign(viewer.rig.view, VIEWS.opening);
  viewer.renderer.toneMappingExposure = 1.05;

  const { chair, bag } = JSON.parse(stage.dataset.models!) as Record<'chair' | 'bag', ModelSpec>;
  const chairModel = await viewer.showDuo(chair, bag, (fraction) =>
    onProgress?.(VIEWER_SHARE + (0.95 - VIEWER_SHARE) * fraction),
  );
  viewer.contactShadow.material.opacity = 0.35;

  // ombre portée claire tant que le titre passe dessus (gris moyen, elle l'effacerait), pleine ensuite
  const castShadow = viewer.castShadow.material;
  const fullShadow = castShadow.opacity;
  const softShadow = fullShadow * 0.3;
  castShadow.opacity = softShadow;

  return { viewer, rig: viewer.rig, chairModel, castShadow, softShadow, fullShadow };
}

/** Deux images rendues : les matières sont compilées, la première apparition ne saccade pas. */
export const firstRender = () =>
  new Promise<void>((resolve) =>
    requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
  );

/** La chaise est là, immobile : c'est le cadre qui la découvre, à la place de son croquis. */
export const showChair = () => gsap.set(stage, { opacity: 1 });

/** La chaise apparaît ; si on est en haut de page, elle monte par plan de coupe en tournant. */
export function revealChair({ viewer, rig, chairModel }: ChairStage) {
  if (reduce) {
    gsap.set(stage, { opacity: 1 });
    return;
  }
  gsap.to(stage, { opacity: 1, duration: 0.6 });
  if (scrollY >= 10) return;
  viewer.reveal(chairModel, 1.8);
  gsap.from(rig.view, { theta: VIEWS.opening.theta - 70, duration: 2.6, ease: 'expo.out' });
}
