// Forme de src/data/typo.ts, partagée entre le site et le labo typo (scripts/typo-lab/).

export type Role = 'titres' | 'texte' | 'mono';
export interface Reglages {
  taille?: number;
  interlettrage?: number;
  interligne?: number;
  graisse?: number | null;
  italique?: 'site' | 'toujours' | 'jamais';
}
export interface Fichier {
  fichier: string;
  graisse: number | string;
  italique: boolean;
}
interface Commun {
  famille: string;
  repli: string;
  reglages: Reglages;
}
export type Police = Commun &
  (
    | { source: 'google'; graisses: number[]; italique: boolean }
    | { source: 'fichiers'; fichiers: Fichier[] }
  );
export type Typo = Record<Role, Police>;

export const ROLES: Role[] = ['titres', 'texte', 'mono'];

/** Un nom de police entre guillemets, prêt pour le CSS. */
export const cite = (nom: string) => `"${nom.replace(/["\\\n\r<>{};]/g, '')}"`;
