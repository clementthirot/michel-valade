// Les coloris du sac. Les photos montrent le premier ; les autres se voient sur le modèle 3D.
import { query } from '../dom';
import { leatherOf } from '../effects';
import { mobile, reduce } from '../env';
import { colourInputs, orderLinks, scene } from './elements';
import { tintModel } from './model';
import type { SceneTabs } from './scene-tabs';

export function initColourPicker(tabs: SceneTabs) {
  for (const input of colourInputs)
    input.addEventListener('change', () => {
      const { value: name, dataset } = input;
      const hex = dataset.hex || null;
      query('#var-name').textContent = name;
      tintPage(dataset.swatch!);
      updateOrderLinks(name);
      if (hex) showModelFromTop(tabs);
      tintModel(hex);
    });
}

function tintPage(swatch: string) {
  scene.style.setProperty('--tint', swatch);
  leatherOf(query<HTMLCanvasElement>('.f-mat-canvas'))?.setColor(swatch);
}

function updateOrderLinks(colourName: string) {
  for (const link of orderLinks) {
    const url = new URL(link.href);
    url.searchParams.set('coloris', colourName);
    link.href = url.pathname + url.search;
  }
}

/** Le modèle est en haut de la page. Sur grand écran on y remonte avant la bascule, car la page raccourcit. */
function showModelFromTop(tabs: SceneTabs) {
  tabs.rememberPhotosScroll();
  if (!mobile) scrollToTop();
  tabs.setMode('3d');
  scrollToTop();
}

function scrollToTop() {
  if (scrollY > 40) scrollTo({ top: 0, behavior: mobile && !reduce ? 'smooth' : 'instant' });
}
