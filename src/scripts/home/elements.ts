// Les éléments de l'ouverture épinglée de l'accueil (section #hook de pages/index.astro).
import { query, queryAll } from '../dom';

export const hook = query('#hook');
/** Le cadre découpé, et la scène 3D qu'il contient. */
export const frame = query('#frame');
export const stage = query('#stage');
/** Écran de chargement (components/Sketch.astro) ; son cadre donne la place du cadre 3D. */
export const sketch = query('#sketch');
export const sketchFrame = query('#sketch-frame');
export const title = query('#hook-title');
export const kicker = query('#hook-kicker');
export const scrollCue = query('#hook-cue');
export const roles = query('#roles');
export const rolesLead = query('#roles-lead');
export const ribbonPhotos = queryAll('#helix .hx');
export const ribbonTexts = query('#tube-txt');
export const collection = query('#pieces');
