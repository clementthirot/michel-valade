// Ce que l'amorce (lib/typo/lab-boot.ts), exécutée en tête de page, met à disposition du panneau.
import type { Depot } from './state';

type Amorce = {
  /** Résolu quand la sélection enregistrée est affichée. */
  pret: Promise<void>;
  /** Feuille de style de la sélection. */
  style: HTMLStyleElement;
  ouvrirBase(): Promise<IDBDatabase>;
  lireFichiers(): Promise<Depot[]>;
  ajouterPolices(depots: Depot[]): Promise<unknown>;
  retirerPolice(id: string): void;
  /** Rend réglables les feuilles de style de la page. */
  instrumenter(): void;
};

export const amorce = (window as any).__typo as Amorce;
