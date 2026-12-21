// Des typographies choisies (src/data/typo.ts) aux balises et variables CSS de Base.astro.
// Le labo typo passe par les mêmes fonctions, pour que l'essai et le site publié donnent le même rendu.
import { ROLES, cite, type Reglages, type Role, type Typo } from './config';

/** Variable CSS de la famille de chaque rôle. */
const VARIABLE_DE_FAMILLE: Record<Role, string> = {
  titres: '--serif',
  texte: '--sans',
  mono: '--mono',
};

/** Adresse de la feuille Google Fonts (null si aucune police Google). */
export function urlGoogle(typo: Typo): string | null {
  const familles = new Map<string, { graisses: Set<number>; italique: boolean }>();
  for (const role of ROLES) {
    const police = typo[role];
    if (police.source !== 'google') continue;
    const demande = familles.get(police.famille) ?? { graisses: new Set(), italique: false };
    police.graisses.forEach((graisse) => demande.graisses.add(graisse));
    demande.italique ||= police.italique;
    familles.set(police.famille, demande);
  }
  if (!familles.size) return null;
  const parametres = [...familles]
    .sort(([a], [b]) => (a < b ? -1 : 1))
    .map(([nom, { graisses, italique }]) => {
      const axes = axesGoogle(
        [...graisses].sort((a, b) => a - b),
        italique,
      );
      return `family=${nom.trim().replace(/\s+/g, '+')}${axes}`;
    });
  return `https://fonts.googleapis.com/css2?${parametres.join('&')}&display=swap`;
}

function axesGoogle(graisses: number[], italique: boolean) {
  const normaleSeule = graisses.length === 1 && graisses[0] === 400;
  if (!italique) return normaleSeule ? '' : `:wght@${graisses.join(';')}`;
  if (normaleSeule) return ':ital@0;1';
  const couples = [0, 1].flatMap((ital) => graisses.map((graisse) => `${ital},${graisse}`));
  return `:ital,wght@${couples.join(';')}`;
}

/** Variables d'un rôle. `complet` : écrit aussi les valeurs neutres (le labo passe par-dessus les réglages publiés). */
export function variables(
  role: Role,
  famille: string,
  repli: string,
  { taille = 1, interlettrage = 0, interligne = 1, graisse, italique }: Reglages,
  complet = false,
) {
  const styleItalique = { toujours: 'italic', jamais: 'normal', site: null }[italique ?? 'site'];
  const valeurs: Record<string, string | null> = {
    fz: taille && taille !== 1 ? `${taille}` : null,
    ls: interlettrage ? `${interlettrage}em` : null,
    // éléments sans interlettrage propre : celui du body (0,15 px) + le réglage
    lsd: interlettrage ? `calc(.15px + ${interlettrage}em)` : null,
    lh: interligne && interligne !== 1 ? `${interligne}` : null,
    fw: graisse ? `${graisse}` : null,
    fst: styleItalique,
  };
  return [
    `${VARIABLE_DE_FAMILLE[role]}:${cite(famille)}, ${repli}`,
    ...Object.entries(valeurs)
      .filter(([, valeur]) => valeur !== null || complet)
      .map(([nom, valeur]) => `--ty-${role}-${nom}:${valeur ?? 'initial'}`),
  ].join(';');
}

const variablesPubliees = (typo: Typo) =>
  ROLES.map((role) => {
    const { famille, repli, reglages } = typo[role];
    return variables(role, famille, repli, reglages);
  }).join(';');

/** Contenu du <style> de Base.astro : fichiers locaux et variables. */
export const cssTypo = (typo: Typo, u: (chemin: string) => string) =>
  fontFaces(typo, u).join('') + `html:root{${variablesPubliees(typo)}}`;

const FORMATS: Record<string, string> = {
  woff2: 'woff2',
  woff: 'woff',
  ttf: 'truetype',
  otf: 'opentype',
};

function fontFaces(typo: Typo, u: (chemin: string) => string) {
  const regles = ROLES.flatMap((role) => {
    const police = typo[role];
    if (police.source !== 'fichiers') return [];
    return police.fichiers.map(({ fichier, graisse, italique }) => {
      const extension = fichier.split('.').pop()!.toLowerCase();
      const url = u('/fonts/' + encodeURIComponent(fichier));
      return (
        `@font-face{font-family:${cite(police.famille)};font-style:${italique ? 'italic' : 'normal'};` +
        `font-weight:${graisse};font-display:swap;src:url("${url}") format("${FORMATS[extension] ?? extension}")}`
      );
    });
  });
  return [...new Set(regles)]; // une même police peut servir deux rôles
}

/** Vrai si un réglage au moins s'écarte des valeurs des pages. */
export const aReglages = (typo: Typo) => variablesPubliees(typo).includes('--ty-');
