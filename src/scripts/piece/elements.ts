// Les éléments de la fiche produit (pages/pieces/[slug].astro et components/FicheScene.astro).
import { query, queryAll } from '../dom';

export const scene = query('#scene');
export const tabs = queryAll<HTMLButtonElement>('[role="tab"]', scene);
export const photosPanel = query('#photos');
export const modelPanel = query('#modele-3d');

export const viewerContainer = query('#viewer');
export const loadingMessage = query('#v-load');
export const rotateHint = query('#sc-hint');
/** Panneau posé sur le modèle : points d'intérêt et poses. */
export const modelControls = query('#v-panneau');
export const hotspotButtons = queryAll<HTMLButtonElement>('.hs-btn', scene);
export const hotspotText = query('#hs-text');
export const poseButtons = queryAll<HTMLButtonElement>('.pose-btn', scene);

export const info = query('#info');
export const colourInputs = queryAll<HTMLInputElement>('.sw input');
export const orderLinks = queryAll<HTMLAnchorElement>('.order-link');
export const orderBar = query('#ctabar');
