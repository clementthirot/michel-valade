// La fiche produit : photos ou modèle 3D, coloris, descriptif collant, barre de commande et lien vers l'autre pièce.
import { initColourPicker } from './colour-picker';
import { initInfoColumn, initOrderBar } from './info-column';
import { initOtherPiece } from './other-piece';
import { initSceneTabs } from './scene-tabs';

export function initPiece() {
  initOtherPiece();
  const tabs = initSceneTabs();
  initColourPicker(tabs);
  initInfoColumn();
  initOrderBar();
  tabs.openFromHash();
}
