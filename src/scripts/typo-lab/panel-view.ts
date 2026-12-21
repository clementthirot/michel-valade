// Affiche l'état du labo dans le panneau. Les champs ne sont pas recréés : le clavier garde sa place.
import { typo } from '../../data/typo';
import { ROLES } from '../../lib/typo/config';
import { appliquer } from './apply';
import { amorce } from './boot';
import { ecrireEnBase } from './font-files';
import { boutonsDeSource, champ, dire, racine } from './panel-dom';
import { placerPanneau } from './panel-position';
import { NOMS_DES_ROLES, SUGGESTIONS } from './roles';
import { afficherCurseurs } from './sliders';
import {
  essaiCourant,
  etat,
  copierEssai,
  roleCourant,
  session,
  type Choix,
  type Depot,
} from './state';

const GRAISSES = ['100', '200', '300', '400', '500', '600', '700', '800', '900', '100 900'];

export const option = (valeur: string, texte = valeur) => new Option(texte, valeur);

const estSuggeree = (choix: Choix) =>
  choix?.type === 'google' && SUGGESTIONS[session.role].includes(choix.famille);

/** L'onglet où retrouver la police du rôle affiché. */
export function ouvrirSourceDuChoix() {
  const { choix } = roleCourant();
  session.source = !choix || estSuggeree(choix) ? 'idees' : choix.type;
}

export function afficher() {
  afficherEntete();
  garderLeFocus(() => {
    champ('essais').replaceChildren(...boutonsDesEssais());
    champ('roles').replaceChildren(...boutonsDesRoles());
  });
  const nom = champ<HTMLInputElement>('nom');
  if (racine.activeElement !== nom) nom.value = essaiCourant().nom;
  champ<HTMLButtonElement>('suppr').disabled = etat.essais.length < 2;
  afficherPolice();
  afficherSources();
  afficherSuggestions();
  afficherFichiers();
  afficherCurseurs();
  champ('italiques').hidden = session.role !== 'titres';
  champ<HTMLSelectElement>('it').value = roleCourant().reg.italique;
  champ('texte').hidden = true;
  placerPanneau();
}

function afficherEntete() {
  champ('poignee').textContent = `Typo · ${essaiCourant().nom}`;
  champ('av').textContent = etat.apres ? 'Après' : 'Avant';
  champ('av').setAttribute('aria-pressed', String(etat.apres));
  champ('av').setAttribute(
    'aria-label',
    etat.apres
      ? 'Après : ma sélection est affichée. Voir avant'
      : 'Avant : le site publié est affiché. Voir après',
  );
  champ('plier').textContent = etat.plie ? '▴' : '▾';
  champ('plier').setAttribute(
    'aria-label',
    etat.plie ? 'Déplier le panneau' : 'Replier le panneau',
  );
  champ('plier').setAttribute('aria-expanded', String(!etat.plie));
  champ('corps').hidden = etat.plie;
}

/** Ces deux rangées de boutons sont recréées : le focus revient au bouton de même rang. */
function garderLeFocus(recreer: () => void) {
  const actif = racine.activeElement;
  const rangee = actif?.parentElement;
  const rang = rangee ? [...rangee.children].indexOf(actif!) : -1;
  recreer();
  if (rangee === champ('essais') || rangee === champ('roles'))
    (rangee.children[rang] as HTMLElement | undefined)?.focus();
}

function boutonsDesEssais() {
  const essais = etat.essais.map(({ nom }, index) =>
    creerBouton(nom, index === etat.courant, () => {
      etat.courant = index;
      ouvrirSourceDuChoix();
      etat.apres = true;
      appliquer();
    }),
  );
  const nouveau = document.createElement('button');
  nouveau.textContent = '+ Nouvel essai';
  nouveau.title = 'Part d’une copie de l’essai affiché';
  nouveau.onclick = () => {
    copierEssai();
    appliquer();
    champ<HTMLInputElement>('nom').select();
  };
  return [...essais, nouveau];
}

const boutonsDesRoles = () =>
  ROLES.map((role) =>
    creerBouton(NOMS_DES_ROLES[role], role === session.role, () => {
      session.role = role;
      ouvrirSourceDuChoix();
      dire('');
      afficher();
    }),
  );

function creerBouton(texte: string, actif: boolean, onclick: () => void) {
  const bouton = document.createElement('button');
  bouton.textContent = texte;
  bouton.setAttribute('aria-pressed', String(actif));
  bouton.onclick = onclick;
  return bouton;
}

const nomPoliceDuSite = () => `${typo[session.role].famille} (actuelle)`;

function afficherPolice() {
  const { choix } = roleCourant();
  champ('famille').textContent = choix ? choix.famille : nomPoliceDuSite();
  champ('detail').textContent = decrireChoix(choix);
}

function decrireChoix(choix: Choix) {
  if (!choix) return 'La police du site aujourd’hui.';
  if (choix.type === 'systeme') return 'Police installée sur cet ordinateur.';
  const { graisses, italique } =
    choix.type === 'google' ? etat.google[choix.famille] : resumerFichiers();
  if (!graisses.length) return 'Fichiers absents de ce navigateur : déposez-les à nouveau.';
  const liste = new Set(graisses.map((graisse) => String(graisse).replace(' ', ' à ')));
  return `Graisses ${[...liste].join(', ')}. ${italique ? 'Avec italique.' : 'Sans italique : le navigateur penche les lettres.'}`;
}

/** Les fichiers de la police choisie, si elle a été déposée. */
function fichiersChoisis() {
  const { choix } = roleCourant();
  if (choix?.type !== 'fichiers') return [];
  return session.depots.filter(({ famille }) => famille === choix.famille);
}

function resumerFichiers() {
  const fichiers = fichiersChoisis();
  return {
    graisses: fichiers.map(({ graisse }) => graisse),
    italique: fichiers.some(({ italique }) => italique),
  };
}

function afficherSources() {
  for (const bouton of boutonsDeSource)
    bouton.setAttribute('aria-pressed', String(bouton.dataset.s === session.source));
  for (const volet of racine.querySelectorAll<HTMLElement>('[data-v]'))
    volet.hidden = volet.dataset.v !== session.source;
}

function afficherSuggestions() {
  const { choix } = roleCourant();
  const horsListe = choix && !estSuggeree(choix);
  const idees = champ<HTMLSelectElement>('idees');
  idees.replaceChildren(
    option('', nomPoliceDuSite()),
    ...SUGGESTIONS[session.role].map((famille) => option(famille)),
    ...(horsListe ? [option('=', choix.famille)] : []),
  );
  idees.value = horsListe ? '=' : (choix?.famille ?? '');
}

function afficherFichiers() {
  const familles = [...new Set(session.depots.map(({ famille }) => famille))];
  const choisis = fichiersChoisis();
  const liste = champ<HTMLSelectElement>('mesfam');
  liste.hidden = !familles.length;
  liste.replaceChildren(
    option('', 'Choisir une de mes polices'),
    ...familles.map((famille) => option(famille)),
  );
  liste.value = choisis[0]?.famille ?? '';
  champ('liste').replaceChildren(...choisis.map(creerLigneDeFichier));
}

/** Un fichier déposé : graisse et italique corrigeables si la lecture s'est trompée. */
function creerLigneDeFichier(depot: Depot) {
  const ligne = document.createElement('div');
  ligne.className = 'f';
  ligne.innerHTML =
    '<span></span><select aria-label="Graisse"></select><label><input type="checkbox"> ital.</label><button aria-label="Retirer ce fichier" title="Retirer">✕</button>';
  const nom = ligne.querySelector('span')!;
  const graisse = ligne.querySelector('select')!;
  const italique = ligne.querySelector('input')!;
  nom.textContent = nom.title = depot.nom;
  const graisses = new Set([...GRAISSES, String(depot.graisse)]);
  graisse.append(...[...graisses].map((valeur) => option(valeur, valeur.replace(' ', ' à '))));
  graisse.value = String(depot.graisse);
  italique.checked = depot.italique;
  graisse.onchange = italique.onchange = async () => {
    depot.graisse = graisse.value.includes(' ') ? graisse.value : Number(graisse.value);
    depot.italique = italique.checked;
    await amorce.ajouterPolices([depot]);
    await ecrireEnBase((fichiers) => fichiers.put(depot));
    appliquer();
  };
  ligne.querySelector('button')!.onclick = async () => {
    amorce.retirerPolice(depot.id);
    session.depots = session.depots.filter((autre) => autre !== depot);
    await ecrireEnBase((fichiers) => fichiers.delete(depot.id));
    appliquer();
    champ('parcourir').focus();
  };
  return ligne;
}
