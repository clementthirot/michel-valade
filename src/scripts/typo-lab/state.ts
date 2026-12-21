// État du labo : les essais (gardés dans le navigateur), et ce qui est affiché en ce moment dans le panneau.
import { typo } from '../../data/typo';
import { ROLES, type Reglages, type Role } from '../../lib/typo/config';

export type Choix = { type: 'google' | 'fichiers' | 'systeme'; famille: string } | null;
export type ReglagesComplets = Required<Reglages>;
export interface Essai {
  nom: string;
  roles: Record<Role, { choix: Choix; reg: ReglagesComplets }>;
}
interface Etat {
  essais: Essai[];
  courant: number;
  apres: boolean;
  plie: boolean;
  pos: [number, number] | null;
  google: Record<string, { css: string; graisses: number[]; italique: boolean }>;
}
export interface Depot {
  id: string;
  famille: string;
  alias: string;
  nom: string;
  graisse: number | string;
  italique: boolean;
  donnees: ArrayBuffer;
}

const CLE_ETAT = 'typo-etat';

export const reglagesDuSite = (r: Role): ReglagesComplets => ({
  taille: 1,
  interlettrage: 0,
  interligne: 1,
  graisse: null,
  italique: 'site',
  ...typo[r].reglages,
});
export const nouvelEssai = (nom: string): Essai => ({
  nom,
  roles: Object.fromEntries(
    ROLES.map((r) => [r, { choix: null, reg: reglagesDuSite(r) }]),
  ) as Essai['roles'],
});
export let etat: Etat = {
  essais: [nouvelEssai('A')],
  courant: 0,
  apres: true,
  plie: innerWidth < 900,
  pos: null,
  google: {},
};
try {
  const lu = JSON.parse(localStorage.getItem(CLE_ETAT) || 'null');
  if (lu?.essais?.length) etat = { ...etat, ...lu };
} catch {
  /* état illisible : on repart de zéro */
}
export const enregistrerEtat = () => localStorage.setItem(CLE_ETAT, JSON.stringify(etat));

/** Le temps de la visite seulement. */
export const session = {
  role: 'titres' as Role,
  source: 'idees' as string,
  depots: [] as Depot[],
};

export const essaiCourant = () => etat.essais[etat.courant] ?? etat.essais[0];
export const roleCourant = () => essaiCourant().roles[session.role];
export const nomCss = (c: NonNullable<Choix>) =>
  c.type === 'fichiers' ? `Labo ${c.famille}` : c.famille;
export const policesChoisies = () =>
  ROLES.map((r) => essaiCourant().roles[r].choix).filter(
    (c): c is NonNullable<Choix> => c !== null,
  );

/** Ajoute une copie de l'essai affiché, nommée par la première lettre libre, et l'affiche. */
export function copierEssai() {
  const pris = etat.essais.map(({ nom }) => nom);
  const lettre = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'].find((l) => !pris.includes(l));
  etat.essais.push({
    ...structuredClone(essaiCourant()),
    nom: lettre ?? `Essai ${pris.length + 1}`,
  });
  etat.courant = etat.essais.length - 1;
  etat.apres = true;
}
