// Le modèle 3D de la fiche : chargé au premier passage en mode 3D, panneau visible (il mesure son conteneur).
import { loadingMessage } from './elements';
import type { ModelView } from './model-view';

let loading: Promise<ModelView> | undefined;
let tint: string | null = null;

const loadModel = () => import('./model-view').then(({ createModelView }) => createModelView());

export async function showModel() {
  try {
    loading ??= loadModel();
    (await loading).show(tint);
  } catch (error) {
    console.warn('Modèle 3D indisponible', error);
    loadingMessage.textContent = 'Le modèle 3D ne s’affiche pas sur cet appareil';
    loadingMessage.classList.add('err');
  }
}

/** Couleur du cuir, gardée pour le premier affichage si le modèle n'est pas chargé (null : celle du modèle). */
export function tintModel(hex: string | null) {
  tint = hex;
  loading?.then((model) => model.setTint(hex)).catch(() => {}); // l'échec est déjà signalé par showModel
}
