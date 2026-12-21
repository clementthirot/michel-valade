// Applique l'essai affiché à la page, et l'enregistre.
import { typo } from '../../data/typo';
import { ROLES, cite } from '../../lib/typo/config';
import { variables } from '../../lib/typo/css';
import { ScrollTrigger } from '../gsap';
import { amorce } from './boot';
import { dire } from './panel-dom';
import {
  enregistrerEtat,
  essaiCourant,
  etat,
  nomCss,
  policesChoisies,
  roleCourant,
  type Choix,
} from './state';

const DELAI_DE_RECALCUL_MS = 220;

let rafraichirPanneau = () => {};
/** Le panneau se met à jour à chaque changement appliqué. */
export const quandAppliquer = (callback: () => void) => (rafraichirPanneau = callback);

let minuteur = 0;
export function appliquer() {
  amorce.style.textContent = cssDeLEssai();
  amorce.instrumenter();
  enregistrer();
  rafraichirPanneau();
  clearTimeout(minuteur);
  minuteur = window.setTimeout(recalculerLaPage, DELAI_DE_RECALCUL_MS);
}

export function choisir(choix: Choix) {
  roleCourant().choix = choix;
  etat.apres = true;
  dire('');
  appliquer();
}

/** Avant (le site publié) / après (l'essai). */
export function basculer() {
  etat.apres = !etat.apres;
  appliquer();
}

/** « typo-rendu » est relu par l'amorce au prochain chargement. */
export function enregistrer() {
  const familles = etat.apres ? policesChoisies().map(nomCss) : [];
  try {
    enregistrerEtat();
    localStorage.setItem('typo-rendu', JSON.stringify({ css: cssDeLEssai(), familles }));
  } catch {
    dire(
      'Mémoire du navigateur pleine : les derniers réglages ne seront pas gardés au rechargement.',
    );
  }
}

function cssDeLEssai() {
  if (!etat.apres) return '';
  const famillesGoogle = new Set(
    policesChoisies()
      .filter(({ type }) => type === 'google')
      .map(({ famille }) => famille),
  );
  const fontFaces = [...famillesGoogle].map((famille) => etat.google[famille]?.css ?? '');
  const reglages = ROLES.map((role) => {
    const { choix, reg } = essaiCourant().roles[role];
    const { famille, repli } = typo[role];
    return variables(role, choix ? nomCss(choix) : famille, repli, reg, true);
  });
  return `${fontFaces.join('')}html:root:root{${reglages.join(';')}}`;
}

/** Lignes découpées par SplitText, sections épinglées, scène 3D. */
async function recalculerLaPage() {
  const { fonts } = document;
  await Promise.all(
    policesChoisies().map((choix) => fonts.load(`400 20px ${cite(nomCss(choix))}`).catch(() => {})),
  );
  await fonts.ready;
  fonts.dispatchEvent(new Event('loadingdone')); // SplitText (autoSplit) redécoupe ses lignes sur ce signal
  dispatchEvent(new Event('resize'));
  ScrollTrigger.refresh();
}
