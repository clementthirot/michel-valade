// LE point unique des typographies du site. Mode d'emploi : docs/typographies.md.
// Pour essayer des polices sans toucher au code : ouvrir le site avec ?typo à la fin de l'adresse,
// puis « Copier ma sélection » : le bloc copié remplace `export const typo = {…}` ci-dessous.
//
// source: 'google'   → famille et graisses demandées à Google Fonts.
// source: 'fichiers' → fichiers déposés dans public/fonts/ (graisse '100 900' pour une police variable).
// reglages (tous facultatifs) : taille ×, interlettrage en em (s'ajoute à celui des pages), interligne ×,
//   graisse imposée, italique 'toujours' | 'jamais'. Vide = les valeurs dessinées dans les pages.
import type { Typo } from '../lib/typo/config';

export const typo: Typo = {
  // Titres, noms des pièces, chapôs (--serif, mais c'est une sans) : Mona Sans semi-condensée (largeur 87,5), OFL.
  // Fichier variable 200–900 servi déjà calé en semi-condensé (recherche : /mnt/project-files/typo/recherche-typo.md, 2026-12-19).
  titres: {
    famille: 'Mona Sans SemiCondensed',
    source: 'fichiers',
    fichiers: [
      { fichier: 'mona-sans-semi-condensed-latin.woff2', graisse: '200 900', italique: false },
    ],
    repli: "'Arial Narrow', system-ui, sans-serif",
    reglages: { taille: 0.9, interlettrage: 0.01, interligne: 1.06, italique: 'jamais' },
  },
  // Texte courant, boutons, menu (--sans)
  texte: {
    famille: 'Geist',
    source: 'google',
    graisses: [300, 400, 500],
    italique: false,
    repli: 'system-ui, sans-serif',
    reglages: { italique: 'jamais' },
  },
  // Petites capitales techniques : repères, cotes, légendes (--mono)
  mono: {
    famille: 'Geist Mono',
    source: 'google',
    graisses: [400],
    italique: false,
    repli: 'ui-monospace, monospace',
    reglages: {},
  },
};
