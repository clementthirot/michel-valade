// La bascule Photos | Modèle 3D.
import { ScrollTrigger } from '../gsap';
import { modelPanel, photosPanel, scene, tabs } from './elements';
import { showModel } from './model';

export type SceneMode = 'photos' | '3d';

export type SceneTabs = ReturnType<typeof initSceneTabs>;

export function initSceneTabs() {
  let photosScroll = 0; // position dans la galerie, retrouvée en revenant aux photos

  const rememberPhotosScroll = () => {
    if (currentMode() === 'photos') photosScroll = scrollY;
  };
  const switchTo = (mode: SceneMode) => {
    if (mode === currentMode()) return;
    rememberPhotosScroll();
    setMode(mode);
    scrollTo({ top: mode === '3d' ? 0 : photosScroll, behavior: 'instant' });
  };
  const openFromHash = () => {
    if (location.hash === '#modele-3d') setMode('3d');
  };

  tabs.forEach((tab, index) => {
    tab.addEventListener('click', () => switchTo(modeOf(tab)));
    tab.addEventListener('keydown', (event) => moveFocus(event, index));
  });
  addEventListener('hashchange', openFromHash);
  return { setMode, rememberPhotosScroll, openFromHash };
}

const modeOf = (element: HTMLElement) => element.dataset.mode as SceneMode;
const currentMode = () => modeOf(scene);

/** Le panneau masqué est en display:none : la 3D cesse de se dessiner, puis se remesure seule. */
function setMode(mode: SceneMode) {
  scene.dataset.mode = mode;
  for (const tab of tabs) {
    const selected = modeOf(tab) === mode;
    tab.setAttribute('aria-selected', String(selected));
    tab.tabIndex = selected ? 0 : -1;
  }
  photosPanel.hidden = mode !== 'photos';
  modelPanel.hidden = mode !== '3d';
  if (mode === '3d') showModel();
  ScrollTrigger.refresh();
}

/** Flèches, Début et Fin : navigation au clavier dans les onglets. */
function moveFocus(event: KeyboardEvent, index: number) {
  const destinations: Record<string, number> = {
    ArrowRight: index + 1,
    ArrowLeft: index - 1,
    Home: 0,
    End: tabs.length - 1,
  };
  const destination = destinations[event.key];
  if (destination === undefined) return;
  event.preventDefault();
  const tab = tabs[(destination + tabs.length) % tabs.length];
  tab.focus();
  tab.click();
}
