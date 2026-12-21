// Les quatre curseurs de réglage du rôle affiché, et leur retour à la valeur du site.
import { appliquer } from './apply';
import { champ } from './panel-dom';
import { etat, reglagesDuSite, roleCourant, session } from './state';

type Curseur = {
  nom: string;
  cle: 'taille' | 'interlettrage' | 'interligne' | 'graisse';
  min: number;
  max: number;
  pas: number;
  /** `null` : la valeur du site (graisse seulement). */
  ecrire: (valeur: number | null) => string;
};

const fois = (valeur: number | null) => `× ${valeur}`;
const CURSEURS: Curseur[] = [
  { nom: 'Taille', cle: 'taille', min: 0.6, max: 1.6, pas: 0.01, ecrire: fois },
  {
    nom: 'Interlettrage',
    cle: 'interlettrage',
    min: -0.1,
    max: 0.2,
    pas: 0.005,
    ecrire: (valeur) => `${valeur! > 0 ? '+' : ''}${valeur}`,
  },
  { nom: 'Interligne', cle: 'interligne', min: 0.7, max: 1.6, pas: 0.01, ecrire: fois },
  {
    nom: 'Graisse',
    cle: 'graisse',
    min: 100,
    max: 900,
    pas: 10,
    ecrire: (valeur) => (valeur ? String(valeur) : 'du site'),
  },
];

export function creerCurseurs() {
  for (const { nom, cle, min, max, pas } of CURSEURS) {
    champ('italiques').insertAdjacentHTML(
      'beforebegin',
      `<div class="r"><label for="r-${cle}">${nom}</label><input type="range" id="r-${cle}" min="${min}" max="${max}" step="${pas}"><output id="o-${cle}"></output><button id="z-${cle}" aria-label="${nom} : valeur du site" title="Valeur du site">↺</button></div>`,
    );
    const curseur = champ<HTMLInputElement>(`r-${cle}`);
    curseur.oninput = () => {
      roleCourant().reg[cle] = Number(curseur.value);
      etat.apres = true;
      appliquer();
    };
    champ(`z-${cle}`).onclick = () => {
      Object.assign(roleCourant().reg, { [cle]: reglagesDuSite(session.role)[cle] });
      appliquer();
      curseur.focus();
    };
  }
}

export function afficherCurseurs() {
  const { reg } = roleCourant();
  for (const { cle, ecrire } of CURSEURS) {
    const valeur = reg[cle];
    champ<HTMLInputElement>(`r-${cle}`).value = String(valeur ?? 400);
    champ(`o-${cle}`).textContent = ecrire(valeur);
    champ<HTMLButtonElement>(`z-${cle}`).disabled = valeur === reglagesDuSite(session.role)[cle];
  }
}
