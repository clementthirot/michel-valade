/**
 * Labo typo (?typo) : un panneau pour essayer des polices sur le vrai site. Mode d'emploi : docs/typographies.md.
 * Chargé seulement quand le labo est actif. Les réglages passent par les variables de lib/typo/css.ts ; les fichiers
 * déposés restent dans ce navigateur (IndexedDB), rien n'est envoyé.
 */
import { quandAppliquer } from './apply';
import { amorce } from './boot';
import { brancherActions } from './panel-actions';
import { hote } from './panel-dom';
import { rendreDeplacable } from './panel-position';
import { afficher, ouvrirSourceDuChoix } from './panel-view';
import { creerCurseurs } from './sliders';
import { session } from './state';

creerCurseurs();
quandAppliquer(afficher);
rendreDeplacable();
brancherActions();
document.documentElement.append(hote);

amorce.pret.then(async () => {
  session.depots = await amorce.lireFichiers().catch(() => []);
  ouvrirSourceDuChoix();
  afficher();
});
