// « Copier ma sélection » : le texte à envoyer, avec le bloc à coller dans src/data/typo.ts.
import { typo } from '../../data/typo';
import {
  ROLES,
  type Fichier,
  type Police,
  type Reglages,
  type Role,
  type Typo,
} from '../../lib/typo/config';
import { NOMS_DES_ROLES } from './roles';
import { essaiCourant, etat, session, type ReglagesComplets } from './state';

export function texteDeLaSelection() {
  const essai = essaiCourant();
  const polices = Object.fromEntries(ROLES.map((role) => [role, policeChoisie(role)])) as Typo;
  const aJoindre = new Set(
    ROLES.filter((role) => essai.roles[role].choix?.type === 'fichiers').flatMap((role) =>
      fichiersDe(polices[role]).map(({ fichier }) => fichier),
    ),
  );
  const aFournir = ROLES.filter(
    (role) => essai.roles[role].choix?.type !== 'google' && essai.roles[role].choix,
  )
    .map((role) => polices[role])
    .filter((police) => !fichiersDe(police).length);

  return [
    `Sélection typo « ${essai.nom} »`,
    ...ROLES.map(
      (role) =>
        `- ${NOMS_DES_ROLES[role]} : ${[decrirePolice(role, polices[role]), decrireReglages(essai.roles[role].reg)].filter(Boolean).join(' ; ')}`,
    ),
    '',
    ...(aJoindre.size
      ? [
          `Fichiers à joindre (dossier public/fonts/) : ${[...aJoindre].join(', ')}`,
          'Licence web à vérifier pour ces fichiers.',
          '',
        ]
      : []),
    ...aFournir.map(
      ({ famille }) =>
        `Attention, ${famille} : il faut encore les fichiers web de cette police, sinon les visiteurs ne la verront pas.`,
    ),
    ...(aFournir.length ? [''] : []),
    'À coller dans src/data/typo.ts :',
    '',
    'export const typo: Typo = {',
    ...ROLES.map((role) => `  ${role}: ${ecrireValeur(polices[role])},`),
    '};',
    '',
  ].join('\n');
}

const fichiersDe = (police: Police) => (police.source === 'fichiers' ? police.fichiers : []);

/** La police d'un rôle, telle qu'elle s'écrit dans src/data/typo.ts. */
function policeChoisie(role: Role): Police {
  const { choix, reg } = essaiCourant().roles[role];
  const actuelle = typo[role];
  const commun = { repli: actuelle.repli, reglages: reglagesUtiles(reg) };
  if (!choix) return { ...actuelle, ...commun };
  const { famille } = choix;
  if (choix.type === 'google') {
    const { graisses, italique } = etat.google[famille];
    return {
      famille,
      source: 'google',
      graisses: graissesAPrendre(role, reg.graisse, graisses),
      italique,
      ...commun,
    };
  }
  const fichiers: Fichier[] = session.depots
    .filter((depot) => choix.type === 'fichiers' && depot.famille === famille)
    .map(({ nom, graisse, italique }) => ({ fichier: nom, graisse, italique }));
  return { famille, source: 'fichiers', fichiers, ...commun };
}

function graissesAPrendre(role: Role, imposee: number | null, disponibles: number[]) {
  const habituelles = role === 'texte' ? [300, 400, 500] : [300, 400];
  const voulues = imposee ? [Math.round(imposee / 100) * 100] : habituelles;
  const prises = new Set(voulues.map((graisse) => graisseProche(graisse, disponibles)));
  return [...prises].sort((a, b) => a - b);
}

/** Graisse que le navigateur prendrait parmi celles disponibles (règle CSS). */
function graisseProche(voulue: number, disponibles: number[]) {
  if (disponibles.includes(voulue)) return voulue;
  const plusFines = disponibles.filter((graisse) => graisse < voulue).reverse();
  const plusGrasses = disponibles.filter((graisse) => graisse > voulue);
  let ordre = [...plusGrasses, ...plusFines];
  if (voulue < 400) ordre = [...plusFines, ...plusGrasses];
  else if (voulue <= 500)
    ordre = [...plusGrasses.filter((graisse) => graisse <= 500), ...plusFines, ...plusGrasses];
  return ordre[0] ?? 400;
}

/** Seulement les réglages qui changent quelque chose. */
function reglagesUtiles(reg: ReglagesComplets): Reglages {
  const utiles: Reglages = {};
  if (reg.taille !== 1) utiles.taille = reg.taille;
  if (reg.interlettrage) utiles.interlettrage = reg.interlettrage;
  if (reg.interligne !== 1) utiles.interligne = reg.interligne;
  if (reg.graisse) utiles.graisse = reg.graisse;
  if (reg.italique !== 'site') utiles.italique = reg.italique;
  return utiles;
}

function decrirePolice(role: Role, police: Police) {
  const { choix } = essaiCourant().roles[role];
  if (!choix) return `${police.famille} (inchangée)`;
  if (choix.type === 'google') return `${police.famille} (Google Fonts)`;
  const fichiers = fichiersDe(police).map(({ fichier }) => fichier);
  return fichiers.length
    ? `${police.famille} (fichiers : ${fichiers.join(', ')})`
    : `${police.famille} (installée sur mon ordinateur)`;
}

function decrireReglages(reg: ReglagesComplets) {
  const { taille, interlettrage, interligne, graisse, italique } = reglagesUtiles(reg);
  return [
    taille && `taille × ${taille}`,
    interlettrage && `interlettrage ${interlettrage > 0 ? '+' : ''}${interlettrage} em`,
    interligne && `interligne × ${interligne}`,
    graisse && `graisse ${graisse}`,
    italique && `italique ${italique}`,
  ]
    .filter(Boolean)
    .join(', ');
}

/** Écrit une valeur comme on l'écrirait à la main en TypeScript : { famille: "Geist", graisses: [300, 400] }. */
function ecrireValeur(valeur: unknown): string {
  if (Array.isArray(valeur)) return `[${valeur.map(ecrireValeur).join(', ')}]`;
  if (!valeur || typeof valeur !== 'object') return JSON.stringify(valeur);
  const champs = Object.entries(valeur).map(([cle, v]) => `${cle}: ${ecrireValeur(v)}`);
  return champs.length ? `{ ${champs.join(', ')} }` : '{}';
}
