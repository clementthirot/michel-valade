// Les commandes du panneau : boutons, listes, dépôt de fichiers et raccourcis clavier.
import { appliquer, basculer, choisir, enregistrer } from './apply';
import { deposerFichiers } from './font-files';
import { essayerGoogle } from './google-fonts';
import { boutonsDeSource, champ, dire, hote, racine } from './panel-dom';
import { afficher, option, ouvrirSourceDuChoix } from './panel-view';
import { texteDeLaSelection } from './selection';
import {
  essaiCourant,
  etat,
  nouvelEssai,
  roleCourant,
  session,
  type ReglagesComplets,
} from './state';
import { estInstallee } from './system-fonts';

const valeurDe = (id: string) => champ<HTMLInputElement | HTMLSelectElement>(id).value;

export function brancherActions() {
  brancherEntete();
  brancherEssais();
  brancherChoixDePolice();
  brancherFichiers();
  brancherClavier();
  champ('copier').onclick = copierSelection;
  champ('recharger').onclick = () => location.reload();
  isolerDeLaPage();
}

function brancherEntete() {
  champ('av').onclick = basculer;
  champ('fermer').onclick = fermer;
  champ('plier').onclick = () => {
    etat.plie = !etat.plie;
    afficher();
    enregistrer();
  };
}

function fermer() {
  sessionStorage.removeItem('typo');
  const url = new URL(location.href);
  url.searchParams.delete('typo');
  history.replaceState(history.state, '', url);
  location.reload();
}

function brancherEssais() {
  champ('nom').oninput = () => {
    const nom = valeurDe('nom').trim();
    if (!nom) return;
    essaiCourant().nom = nom;
    afficher();
    enregistrer();
  };
  champ('suppr').onclick = () => {
    etat.essais.splice(etat.courant, 1);
    etat.courant = Math.max(0, etat.courant - 1);
    ouvrirSourceDuChoix();
    appliquer();
  };
  champ('zero').onclick = () => {
    essaiCourant().roles = nouvelEssai('').roles;
    session.source = 'idees';
    dire('Essai remis aux typographies du site.');
    appliquer();
  };
}

function brancherChoixDePolice() {
  for (const bouton of boutonsDeSource)
    bouton.onclick = () => {
      session.source = bouton.dataset.s!;
      dire('');
      afficher();
    };
  champ('idees').onchange = () => {
    const famille = valeurDe('idees');
    if (famille === '') choisir(null);
    else if (famille !== '=') essayerGoogle(famille);
  };
  champ('it').onchange = () => {
    roleCourant().reg.italique = valeurDe('it') as ReglagesComplets['italique'];
    etat.apres = true;
    appliquer();
  };
  champ('fg').onsubmit = (event) => {
    event.preventDefault();
    essayerGoogle(valeurDe('ng'));
  };
  champ('fs').onsubmit = (event) => {
    event.preventDefault();
    const famille = valeurDe('ns').trim();
    if (!famille) return;
    if (estInstallee(famille)) choisir({ type: 'systeme', famille });
    else dire(`« ${famille} » n'est pas installée sur cet ordinateur (ou porte un autre nom).`);
  };
  champ('lister').hidden = !('queryLocalFonts' in window);
  champ('lister').onclick = listerPolicesInstallees;
}

async function listerPolicesInstallees() {
  let familles: string[] = [];
  try {
    const polices: { family: string }[] = await (window as any).queryLocalFonts();
    familles = [...new Set(polices.map(({ family }) => family))].sort();
    champ('dl').replaceChildren(...familles.map((famille) => option(famille)));
    champ('ns').focus();
  } catch {
    /* refus : traité comme une liste vide */
  }
  dire(
    familles.length
      ? `${familles.length} polices trouvées : tapez les premières lettres.`
      : 'Accès refusé par le navigateur : tapez le nom à la main.',
  );
}

/** Les fichiers se choisissent, ou se déposent n'importe où sur la page. */
function brancherFichiers() {
  champ('mesfam').onchange = () => {
    const famille = valeurDe('mesfam');
    if (famille) choisir({ type: 'fichiers', famille });
  };
  const selecteur = champ<HTMLInputElement>('fichier');
  champ('parcourir').onclick = () => selecteur.click();
  selecteur.onchange = () => {
    const fichiers = [...(selecteur.files ?? [])];
    selecteur.value = '';
    deposerFichiers(fichiers);
  };

  const cadre = racine.querySelector('.x')!;
  const transporteDesFichiers = (event: DragEvent) => event.dataTransfer?.types.includes('Files');
  addEventListener('dragover', (event) => {
    if (!transporteDesFichiers(event)) return;
    event.preventDefault();
    cadre.classList.add('vise');
  });
  addEventListener('dragleave', (event) => {
    if (!event.relatedTarget) cadre.classList.remove('vise');
  });
  addEventListener('drop', (event) => {
    if (!transporteDesFichiers(event)) return;
    event.preventDefault(); // sinon le navigateur ouvrirait le fichier à la place du site
    cadre.classList.remove('vise');
    etat.plie = false;
    session.source = 'fichiers';
    deposerFichiers([...event.dataTransfer!.files]);
  });
}

async function copierSelection() {
  const zone = champ<HTMLTextAreaElement>('texte');
  zone.value = texteDeLaSelection();
  zone.hidden = false;
  try {
    await navigator.clipboard.writeText(zone.value);
    dire('Sélection copiée : collez-la dans un message.');
  } catch {
    zone.focus();
    zone.select();
    dire('Copie bloquée par le navigateur : le texte est sélectionné ci-dessous, faites Ctrl + C.');
  }
  zone.scrollIntoView({ block: 'nearest' });
}

/** T : avant / après, hors saisie de texte. Échap dans le panneau : le replier. */
function brancherClavier() {
  const CHAMPS_DE_SAISIE =
    'input:not([type=range]):not([type=checkbox]):not([type=radio]), select, textarea';
  addEventListener(
    'keydown',
    (event) => {
      const cible = event.composedPath()[0] as HTMLElement;
      const avecModificateur = event.ctrlKey || event.metaKey || event.altKey;
      if (event.key?.toLowerCase() !== 't' || avecModificateur) return;
      if (cible.isContentEditable || cible.matches?.(CHAMPS_DE_SAISIE)) return;
      basculer();
    },
    true,
  );
  racine.addEventListener('keydown', (event) => {
    if ((event as KeyboardEvent).key !== 'Escape' || etat.plie) return;
    etat.plie = true;
    afficher();
    enregistrer();
    champ('plier').focus();
  });
}

/** La page n'entend rien de ce qui se passe dans le panneau (défilement doux, menu, flèches de la fiche). */
function isolerDeLaPage() {
  const evenements = 'click pointerdown mousedown wheel touchstart touchmove keydown'.split(' ');
  for (const type of evenements)
    hote.addEventListener(type, (event) => event.stopPropagation(), { passive: true });
}
