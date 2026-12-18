// LE point unique des typographies du site. Mode d'emploi : docs/typographies.md.
// Pour essayer des polices sans toucher au code : ouvrir le site avec ?typo à la fin de l'adresse,
// puis « Copier ma sélection » : le bloc copié remplace `export const typo = {…}` ci-dessous.
//
// source: 'google'   → famille et graisses demandées à Google Fonts.
// source: 'fichiers' → fichiers déposés dans public/fonts/ (graisse '100 900' pour une police variable).
// reglages (tous facultatifs) : taille ×, interlettrage en em (s'ajoute à celui des pages), interligne ×,
//   graisse imposée, italique 'toujours' | 'jamais'. Vide = les valeurs dessinées dans les pages.
import type { Typo } from '../lib/typo';

export const typo: Typo = {
  // Titres, noms des pièces, chapôs (--serif)
  titres: { famille: 'Instrument Serif', source: 'google', graisses: [400], italique: true, repli: "'Times New Roman', serif", reglages: {} },
  // Texte courant, boutons, menu (--sans)
  texte: { famille: 'Geist', source: 'google', graisses: [300, 400, 500], italique: false, repli: 'system-ui, sans-serif', reglages: {} },
  // Petites capitales techniques : repères, cotes, légendes (--mono)
  mono: { famille: 'Geist Mono', source: 'google', graisses: [400], italique: false, repli: 'ui-monospace, monospace', reglages: {} },
};
