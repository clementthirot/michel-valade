// Les trois rôles réglables, et des idées de polices Google pour chacun.
import type { Role } from '../../lib/typo/config';

export const NOMS_DES_ROLES: Record<Role, string> = {
  titres: 'Titres',
  texte: 'Texte',
  mono: 'Petites capitales',
};
export const SUGGESTIONS: Record<Role, string[]> = {
  titres: [
    'Fraunces',
    'Cormorant Garamond',
    'Bodoni Moda',
    'Newsreader',
    'Playfair Display',
    'Gloock',
    'Young Serif',
    'Italiana',
    'Syne',
    'Bricolage Grotesque',
  ],
  texte: [
    'Instrument Sans',
    'Hanken Grotesk',
    'Figtree',
    'Manrope',
    'Work Sans',
    'Spectral',
    'EB Garamond',
  ],
  mono: [
    'DM Mono',
    'IBM Plex Mono',
    'JetBrains Mono',
    'Space Mono',
    'Martian Mono',
    'Fragment Mono',
  ],
};
