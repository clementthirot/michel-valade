// Lit la famille, la graisse et l'italique d'un fichier de police : dans la police (.ttf, .otf), sinon dans son nom.

export type PoliceLue = {
  famille: string;
  /** Une valeur, ou une plage (« 100 900 ») pour une police variable. */
  graisse: number | string;
  italique: boolean;
};

/** Du plus précis au plus général : « Semi Bold » avant « Bold ». */
const GRAISSES: [RegExp, number][] = [
  [/extra ?light|ultra ?light|xlight/i, 200],
  [/semi ?bold|demi ?bold|\bdemi\b/i, 600],
  [/extra ?bold|ultra ?bold|xbold/i, 800],
  [/thin|hairline/i, 100],
  [/light/i, 300],
  [/medium/i, 500],
  [/black|heavy|ultra/i, 900],
  [/bold/i, 700],
];
/** Mots d'un nom de fichier qui décrivent le style, pas la famille. */
const MOTS_DE_STYLE =
  /\b(extra|ultra|semi|demi|x)? ?(light|bold)\b|\b(thin|hairline|medium|black|heavy|regular|book|roman|normal|italic|oblique|ital|it|slanted|variable|vf|font|webfont|demi|wght|opsz|wdth|slnt|soft|wonk)\b/gi;
const PLAGE_COMPLETE = '100 900';

/** Début d'un fichier de police : TrueType (deux écritures), OpenType, WOFF2. */
const SIGNATURES_SFNT = [0x00010000, 0x74727565, 0x4f54544f];
const SIGNATURE_WOFF2 = 0x774f4632;

export function lirePolice(nomDuFichier: string, donnees: ArrayBuffer): PoliceLue {
  const { variable, ...duNom } = lireNom(nomDuFichier);
  const selonLeNom = { ...duNom, graisse: variable ? PLAGE_COMPLETE : duNom.graisse };
  try {
    const signature = new DataView(donnees).getUint32(0);
    if (SIGNATURES_SFNT.includes(signature)) return { ...duNom, ...lireSfnt(donnees) };
    if (signature === SIGNATURE_WOFF2 && woff2EstVariable(donnees))
      return { ...duNom, graisse: PLAGE_COMPLETE };
  } catch {
    /* structure inattendue : le nom du fichier suffit */
  }
  return selonLeNom;
}

function lireNom(nomDuFichier: string) {
  const mots = nomDuFichier
    .replace(/\.[^.]+$/, '')
    .replace(/\[.*?\]/g, ' Variable ')
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/[-_.,+]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return {
    famille: mots.replace(MOTS_DE_STYLE, ' ').replace(/\s+/g, ' ').trim() || mots,
    graisse: GRAISSES.find(([motif]) => motif.test(mots))?.[1] ?? 400,
    italique: /\b(italic|oblique|ital|it|slanted)\b/i.test(mots),
    variable: /\bvariable|\bVF\b/i.test(mots),
  };
}

/** .ttf et .otf : ce que la police dit d'elle-même. */
function lireSfnt(donnees: ArrayBuffer): Partial<PoliceLue> {
  const vue = new DataView(donnees);
  const tables = positionsDesTables(vue);
  const lu: Partial<PoliceLue> = {};
  if (tables['OS/2']) {
    lu.italique = (vue.getUint16(tables['OS/2'] + 62) & 1) === 1;
    const graisse = vue.getUint16(tables['OS/2'] + 4);
    if (graisse) lu.graisse = graisse;
  }
  const famille = tables.name && lireFamille(vue, tables.name);
  if (famille) lu.famille = famille;
  const plage = tables.fvar && lirePlageDeGraisses(vue, tables.fvar);
  if (plage) lu.graisse = plage;
  return lu;
}

function positionsDesTables(vue: DataView) {
  const positions: Record<string, number> = {};
  for (let i = 0; i < vue.getUint16(4); i++) {
    const entree = 12 + i * 16;
    const nom = String.fromCharCode(...new Uint8Array(vue.buffer, entree, 4));
    positions[nom] = vue.getUint32(entree + 8);
  }
  return positions;
}

/** Table « name » : nom de famille typographique (16), sinon nom de famille (1) ; l'anglais est préféré. */
function lireFamille(vue: DataView, table: number) {
  const WINDOWS = 3;
  const ANGLAIS = 0x409;
  const textes = table + vue.getUint16(table + 4);
  const noms: Record<number, string> = {};
  for (let i = 0; i < vue.getUint16(table + 2); i++) {
    const entree = table + 6 + i * 12;
    const id = vue.getUint16(entree + 6);
    if (vue.getUint16(entree) !== WINDOWS || (id !== 1 && id !== 16)) continue;
    if (noms[id] && vue.getUint16(entree + 4) !== ANGLAIS) continue;
    const longueur = vue.getUint16(entree + 8);
    const debut = textes + vue.getUint16(entree + 10);
    noms[id] = new TextDecoder('utf-16be').decode(new Uint8Array(vue.buffer, debut, longueur));
  }
  return noms[16] || noms[1];
}

/** Table « fvar » : bornes de l'axe de graisse, si la police en a un. */
function lirePlageDeGraisses(vue: DataView, table: number) {
  const AXE_WGHT = 0x77676874;
  const axes = table + vue.getUint16(table + 4);
  const borne = (position: number) => Math.round(vue.getInt32(position) / 65536); // écrit en 16.16
  for (let i = 0; i < vue.getUint16(table + 8); i++) {
    const axe = axes + i * vue.getUint16(table + 10);
    if (vue.getUint32(axe) === AXE_WGHT) return `${borne(axe + 4)} ${borne(axe + 12)}`;
  }
}

/** Le contenu d'un .woff2 est compressé, mais la liste de ses tables se lit : « fvar » = police variable. */
function woff2EstVariable(donnees: ArrayBuffer) {
  const [GLYF, LOCA, FVAR, AUTRE] = [10, 11, 47, 63];
  const vue = new DataView(donnees);
  const octets = new Uint8Array(donnees);
  let position = 48;
  const sauterNombre = () => {
    while (octets[position++] & 128);
  };
  for (let i = 0; i < vue.getUint16(12); i++) {
    const drapeaux = octets[position++];
    const table = drapeaux & 63;
    const transformation = drapeaux >> 6;
    if (table === FVAR) return true;
    if (table === AUTRE) position += 4;
    sauterNombre();
    const transformee =
      table === GLYF || table === LOCA ? transformation !== 3 : transformation !== 0;
    if (transformee) sauterNombre();
  }
  return false;
}
