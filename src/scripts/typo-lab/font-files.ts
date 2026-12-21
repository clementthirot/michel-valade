// Les fichiers de police déposés dans le panneau, gardés dans ce navigateur (IndexedDB).
import { choisir } from './apply';
import { amorce } from './boot';
import { lirePolice } from './font-reader';
import { dire } from './panel-dom';
import { session, type Depot } from './state';

export async function ecrireEnBase(ecriture: (fichiers: IDBObjectStore) => void) {
  const base = await amorce.ouvrirBase();
  await new Promise<void>((resolve, reject) => {
    const transaction = base.transaction('fichiers', 'readwrite');
    ecriture(transaction.objectStore('fichiers'));
    transaction.oncomplete = () => resolve();
    transaction.onerror = transaction.onabort = () => reject(transaction.error);
  });
  base.close();
}

export async function deposerFichiers(fichiers: File[]) {
  const polices = fichiers.filter(({ name }) => /\.(woff2?|ttf|otf)$/i.test(name));
  if (!polices.length) {
    dire('Formats acceptés : .woff2, .woff, .ttf, .otf (décompressez d’abord un .zip).');
    return;
  }
  const ajoutes: Depot[] = [];
  const illisibles: string[] = [];
  let tousGardes = true;
  for (const fichier of polices) {
    const depot = await lireDepot(fichier);
    if (!(await afficherPolice(depot))) {
      illisibles.push(fichier.name);
      continue;
    }
    ajoutes.push(depot);
    tousGardes = (await garder(depot)) && tousGardes;
  }
  const remplaces = new Set(ajoutes.map(({ id }) => id));
  session.depots = [...session.depots.filter(({ id }) => !remplaces.has(id)), ...ajoutes];
  if (ajoutes.length) choisir({ type: 'fichiers', famille: ajoutes[0].famille });
  dire(bilan(ajoutes.length, illisibles, tousGardes));
}

async function lireDepot(fichier: File): Promise<Depot> {
  const donnees = await fichier.arrayBuffer();
  const police = lirePolice(fichier.name, donnees);
  return {
    id: fichier.name,
    nom: fichier.name,
    alias: `Labo ${police.famille}`,
    donnees,
    ...police,
  };
}

/** Renvoie false si le navigateur ne sait pas lire le fichier. */
async function afficherPolice(depot: Depot) {
  try {
    await amorce.ajouterPolices([depot]);
    return true;
  } catch {
    amorce.retirerPolice(depot.id);
    return false;
  }
}

/** Renvoie false si le navigateur refuse de stocker le fichier. */
async function garder(depot: Depot) {
  try {
    await ecrireEnBase((fichiers) => fichiers.put(depot));
    return true;
  } catch {
    return false;
  }
}

function bilan(nombre: number, illisibles: string[], tousGardes: boolean) {
  const s = nombre > 1 ? 's' : '';
  return [
    nombre && `${nombre} fichier${s} ajouté${s}.`,
    illisibles.length && `Illisible : ${illisibles.join(', ')}.`,
    !tousGardes && 'Stockage refusé par le navigateur : à redéposer après un rechargement.',
  ]
    .filter(Boolean)
    .join(' ');
}
