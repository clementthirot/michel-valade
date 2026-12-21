// Labo typo (?typo) : panneau pour essayer des polices sur le vrai site. Mode d'emploi : docs/typographies.md.
// Chargé seulement quand le labo est actif. Les réglages passent par les variables de src/lib/typo.ts,
// les fichiers déposés restent dans ce navigateur (IndexedDB), rien n'est envoyé.
import { typo } from '../data/typo';
import {
  ROLES,
  cite,
  variables,
  type Fichier,
  type Police,
  type Reglages,
  type Role,
  type Typo,
} from '../lib/typo';
import { ScrollTrigger } from './gsap';

type Choix = { type: 'google' | 'fichiers' | 'systeme'; famille: string } | null;
type Reg = Required<Reglages>;
interface Essai {
  nom: string;
  roles: Record<Role, { choix: Choix; reg: Reg }>;
}
interface Etat {
  essais: Essai[];
  courant: number;
  apres: boolean;
  plie: boolean;
  pos: [number, number] | null;
  google: Record<string, { css: string; graisses: number[]; italique: boolean }>;
}
interface Depot {
  id: string;
  famille: string;
  alias: string;
  nom: string;
  graisse: number | string;
  italique: boolean;
  donnees: ArrayBuffer;
}

const labo = (window as any).__typo as {
  pret: Promise<void>;
  style: HTMLStyleElement;
  base(): Promise<IDBDatabase>;
  tous(): Promise<Depot[]>;
  poser(l: Depot[]): Promise<unknown>;
  oter(id: string): void;
  instr(): void;
};
const NOMS: Record<Role, string> = { titres: 'Titres', texte: 'Texte', mono: 'Petites capitales' };
const SUGGESTIONS: Record<Role, string[]> = {
  titres: [
    'Fraunces',
    'Cormorant Garamond',
    'Bodoni Moda',
    'Newsreader',
    'Playfair Display',
    'Gloock',
    'Young Serif',
    'Italiana',
    'Syne',
    'Bricolage Grotesque',
  ],
  texte: [
    'Instrument Sans',
    'Hanken Grotesk',
    'Figtree',
    'Manrope',
    'Work Sans',
    'Spectral',
    'EB Garamond',
  ],
  mono: [
    'DM Mono',
    'IBM Plex Mono',
    'JetBrains Mono',
    'Space Mono',
    'Martian Mono',
    'Fragment Mono',
  ],
};
const CLE = 'typo-etat';

/* ---------- État ---------- */
const regDe = (r: Role): Reg => ({
  taille: 1,
  interlettrage: 0,
  interligne: 1,
  graisse: null,
  italique: 'site',
  ...typo[r].reglages,
});
const neuf = (nom: string): Essai => ({
  nom,
  roles: Object.fromEntries(
    ROLES.map((r) => [r, { choix: null, reg: regDe(r) }]),
  ) as Essai['roles'],
});
let etat: Etat = {
  essais: [neuf('A')],
  courant: 0,
  apres: true,
  plie: innerWidth < 900,
  pos: null,
  google: {},
};
try {
  const lu = JSON.parse(localStorage.getItem(CLE) || 'null');
  if (lu?.essais?.length) etat = { ...etat, ...lu };
} catch {
  /* état illisible : on repart de zéro */
}
let depots: Depot[] = [];
let role: Role = 'titres';
const essai = () => etat.essais[etat.courant] ?? etat.essais[0];
const cur = () => essai().roles[role];
const nomCss = (c: NonNullable<Choix>) => (c.type === 'fichiers' ? `Labo ${c.famille}` : c.famille);
const choisies = () =>
  ROLES.map((r) => essai().roles[r].choix).filter((c): c is NonNullable<Choix> => c !== null);

/* ---------- Application à la page ---------- */
function css() {
  if (!etat.apres) return '';
  const google = new Set(
    choisies()
      .filter((c) => c.type === 'google')
      .map((c) => c.famille),
  );
  const vars = ROLES.map((r) => {
    const { choix, reg } = essai().roles[r];
    return variables(r, choix ? nomCss(choix) : typo[r].famille, typo[r].repli, reg, true);
  });
  return (
    [...google].map((g) => etat.google[g]?.css ?? '').join('') + `html:root:root{${vars.join(';')}}`
  );
}
function enregistrer(texte = css()) {
  try {
    localStorage.setItem(CLE, JSON.stringify(etat));
    localStorage.setItem(
      'typo-rendu',
      JSON.stringify({ css: texte, familles: etat.apres ? choisies().map(nomCss) : [] }),
    );
  } catch {
    dire(
      'Mémoire du navigateur pleine : les derniers réglages ne seront pas gardés au rechargement.',
    );
  }
}
let minuteur = 0;
function appliquer() {
  const texte = css();
  labo.style.textContent = texte;
  labo.instr();
  enregistrer(texte);
  afficher();
  clearTimeout(minuteur);
  minuteur = window.setTimeout(recaler, 220);
}
/** Recalcule la mise en page : lignes découpées par SplitText, sections épinglées, viewer 3D. */
async function recaler() {
  const fonts = document.fonts;
  await Promise.all(
    choisies().map((c) => fonts.load(`400 20px ${cite(nomCss(c))}`).catch(() => {})),
  );
  await fonts.ready;
  fonts.dispatchEvent(new Event('loadingdone')); // SplitText (autoSplit) redécoupe ses lignes sur ce signal
  dispatchEvent(new Event('resize'));
  ScrollTrigger.refresh();
}

/* ---------- Google Fonts ---------- */
async function google(nom: string) {
  nom = nom.trim().replace(/\s+/g, ' ');
  if (!nom) return;
  if (!etat.google[nom]) {
    dire(`Chargement de ${nom}…`);
    // l'ancienne API accepte une liste large de graisses et ne renvoie que celles qui existent
    const g = [100, 200, 300, 400, 500, 600, 700, 800, 900];
    let texte: string;
    try {
      const rep = await fetch(
        `https://fonts.googleapis.com/css?family=${encodeURIComponent(nom)}:${[...g, ...g.map((v) => v + 'i')].join(',')}&display=swap`,
      );
      if (!rep.ok)
        return dire(
          `« ${nom} » est introuvable sur Google Fonts. Vérifiez l'orthographe et les majuscules.`,
        );
      texte = await rep.text();
    } catch {
      return dire(
        'Google Fonts ne répond pas, ou ne connaît pas ce nom. Vérifiez l’orthographe et la connexion.',
      );
    }
    const blocs = texte.match(/(\/\*[^*]*\*\/\s*)?@font-face\s*{[^}]*}/g) ?? [];
    const latins = blocs.filter((b) => /\/\* latin(-ext)? \*\//.test(b));
    const gardes = latins.length ? latins : blocs;
    etat.google[nom] = {
      css: gardes.join('\n').replace(/\s*\n\s*/g, ''),
      graisses: [
        ...new Set(gardes.map((b) => Number(/font-weight:\s*(\d+)/.exec(b)?.[1] ?? 400))),
      ].sort((a, b) => a - b),
      italique: gardes.some((b) => /font-style:\s*italic/.test(b)),
    };
  }
  choisir({ type: 'google', famille: nom });
}

/* ---------- Fichiers déposés ---------- */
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
const MOTS =
  /\b(extra|ultra|semi|demi|x)? ?(light|bold)\b|\b(thin|hairline|medium|black|heavy|regular|book|roman|normal|italic|oblique|ital|it|slanted|variable|vf|font|webfont|demi|wght|opsz|wdth|slnt|soft|wonk)\b/gi;
/** Lit famille, graisse et italique : dans la police (.ttf, .otf), sinon dans le nom du fichier. */
function lire(nom: string, buf: ArrayBuffer) {
  const mots = nom
    .replace(/\.[^.]+$/, '')
    .replace(/\[.*?\]/g, ' Variable ')
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/[-_.,+]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  let famille = mots.replace(MOTS, ' ').replace(/\s+/g, ' ').trim() || mots;
  let graisse: number | string = GRAISSES.find(([r]) => r.test(mots))?.[1] ?? 400;
  let italique = /\b(italic|oblique|ital|it|slanted)\b/i.test(mots);
  let variable = /\bvariable|\bVF\b/i.test(mots);
  try {
    const v = new DataView(buf),
      o = new Uint8Array(buf),
      sig = v.getUint32(0);
    if (sig === 0x00010000 || sig === 0x4f54544f || sig === 0x74727565) {
      const t: Record<string, number> = {};
      for (let i = 0; i < v.getUint16(4); i++) {
        const p = 12 + i * 16;
        t[String.fromCharCode(...o.subarray(p, p + 4))] = v.getUint32(p + 8);
      }
      if (t['OS/2']) {
        graisse = v.getUint16(t['OS/2'] + 4) || graisse;
        italique = (v.getUint16(t['OS/2'] + 62) & 1) === 1;
      }
      if (t.name) {
        const n = t.name,
          textes = n + v.getUint16(n + 4),
          noms: Record<number, string> = {};
        for (let i = 0; i < v.getUint16(n + 2); i++) {
          const p = n + 6 + i * 12,
            id = v.getUint16(p + 6);
          if (
            v.getUint16(p) !== 3 ||
            (id !== 1 && id !== 16) ||
            (noms[id] && v.getUint16(p + 4) !== 0x409)
          )
            continue;
          const d = textes + v.getUint16(p + 10);
          noms[id] = new TextDecoder('utf-16be').decode(o.subarray(d, d + v.getUint16(p + 8)));
        }
        famille = noms[16] || noms[1] || famille;
      }
      variable = false;
      if (t.fvar) {
        const a = t.fvar + v.getUint16(t.fvar + 4);
        for (let i = 0; i < v.getUint16(t.fvar + 8); i++) {
          const p = a + i * v.getUint16(t.fvar + 10); // axe « wght » : bornes en 16.16
          if (v.getUint32(p) === 0x77676874)
            return {
              famille,
              italique,
              graisse: `${Math.round(v.getInt32(p + 4) / 65536)} ${Math.round(v.getInt32(p + 12) / 65536)}`,
            };
        }
      }
    } else if (sig === 0x774f4632) {
      // woff2 : la liste des tables est lisible ; « fvar » (n° 47) = police variable
      let p = 48;
      const b128 = () => {
        while (o[p++] & 128);
      };
      for (let i = 0; i < v.getUint16(12); i++) {
        const f = o[p++],
          tag = f & 63,
          tr = f >> 6;
        if (tag === 47) variable = true;
        if (tag === 63) p += 4;
        b128();
        if (tag === 10 || tag === 11 ? tr !== 3 : tr !== 0) b128();
      }
    }
  } catch {
    /* structure inattendue : le nom du fichier suffit */
  }
  return { famille, graisse: variable ? '100 900' : graisse, italique };
}
async function ecrire(f: (s: IDBObjectStore) => void) {
  const b = await labo.base();
  await new Promise<void>((ok, ko) => {
    const t = b.transaction('fichiers', 'readwrite');
    f(t.objectStore('fichiers'));
    t.oncomplete = () => ok();
    t.onerror = t.onabort = () => ko(t.error);
  });
  b.close();
}
async function deposer(liste: File[]) {
  const bons = liste.filter((f) => /\.(woff2?|ttf|otf)$/i.test(f.name));
  if (!bons.length)
    return dire('Formats acceptés : .woff2, .woff, .ttf, .otf (décompressez d’abord un .zip).');
  const ajoutes: Depot[] = [],
    rates: string[] = [];
  let gardes = true;
  for (const f of bons) {
    const donnees = await f.arrayBuffer(),
      lu = lire(f.name, donnees);
    const d: Depot = { id: f.name, nom: f.name, alias: `Labo ${lu.famille}`, donnees, ...lu };
    try {
      await labo.poser([d]);
    } catch {
      labo.oter(d.id);
      rates.push(f.name);
      continue;
    }
    ajoutes.push(d);
    try {
      await ecrire((s) => s.put(d));
    } catch {
      gardes = false;
    }
  }
  depots = [...depots.filter((d) => !ajoutes.some((a) => a.id === d.id)), ...ajoutes];
  if (ajoutes.length) choisir({ type: 'fichiers', famille: ajoutes[0].famille });
  const s = ajoutes.length > 1 ? 's' : '';
  dire(
    [
      ajoutes.length && `${ajoutes.length} fichier${s} ajouté${s}.`,
      rates.length && `Illisible : ${rates.join(', ')}.`,
      !gardes && 'Stockage refusé par le navigateur : à redéposer après un rechargement.',
    ]
      .filter(Boolean)
      .join(' '),
  );
}

/* ---------- Polices installées ---------- */
function installee(nom: string) {
  const c = document.createElement('canvas').getContext('2d')!;
  const l = (f: string) => {
    c.font = `72px ${f}`;
    return c.measureText('mmMWlli0Og&').width;
  };
  return ['monospace', 'serif'].some((b) => l(`${cite(nom)}, ${b}`) !== l(b));
}

/* ---------- Actions ---------- */
function choisir(c: Choix) {
  cur().choix = c;
  etat.apres = true;
  dire('');
  appliquer();
}
function basculer() {
  etat.apres = !etat.apres;
  appliquer();
}
function fermer() {
  sessionStorage.removeItem('typo');
  const url = new URL(location.href);
  url.searchParams.delete('typo');
  history.replaceState(history.state, '', url);
  location.reload();
}
/** Graisse que le navigateur prendrait parmi celles disponibles (règle CSS). */
function proche(v: number, dispo: number[]) {
  if (dispo.includes(v)) return v;
  const bas = dispo.filter((g) => g < v).reverse(),
    haut = dispo.filter((g) => g > v);
  return (
    (v >= 400 && v <= 500
      ? [...haut.filter((g) => g <= 500), ...bas, ...haut]
      : v < 400
        ? [...bas, ...haut]
        : [...haut, ...bas])[0] ?? 400
  );
}
function reglages(r: Reg): Reglages {
  const s: Reglages = {};
  if (r.taille !== 1) s.taille = r.taille;
  if (r.interlettrage) s.interlettrage = r.interlettrage;
  if (r.interligne !== 1) s.interligne = r.interligne;
  if (r.graisse) s.graisse = r.graisse;
  if (r.italique !== 'site') s.italique = r.italique;
  return s;
}
function selection() {
  const joindre = new Set<string>(),
    notes: string[] = [],
    t = {} as Typo;
  const resume = ROLES.map((r) => {
    const { choix, reg } = essai().roles[r],
      base = typo[r],
      commun = { repli: base.repli, reglages: reglages(reg) };
    let p: Police, d: string;
    if (!choix) {
      p = { ...base, ...commun };
      d = `${base.famille} (inchangée)`;
    } else if (choix.type === 'google') {
      const g = etat.google[choix.famille];
      const voulues = reg.graisse
        ? [Math.round(reg.graisse / 100) * 100]
        : r === 'texte'
          ? [300, 400, 500]
          : [300, 400];
      p = {
        famille: choix.famille,
        source: 'google',
        graisses: [...new Set(voulues.map((v) => proche(v, g.graisses)))].sort((a, b) => a - b),
        italique: g.italique,
        ...commun,
      };
      d = `${choix.famille} (Google Fonts)`;
    } else {
      const fichiers: Fichier[] =
        choix.type === 'fichiers'
          ? depots
              .filter((f) => f.famille === choix.famille)
              .map((f) => ({ fichier: f.nom, graisse: f.graisse, italique: f.italique }))
          : [];
      p = { famille: choix.famille, source: 'fichiers', fichiers, ...commun };
      fichiers.forEach((f) => joindre.add(f.fichier));
      d = fichiers.length
        ? `${choix.famille} (fichiers : ${fichiers.map((f) => f.fichier).join(', ')})`
        : `${choix.famille} (installée sur mon ordinateur)`;
      if (!fichiers.length)
        notes.push(
          `Attention, ${choix.famille} : il faut encore les fichiers web de cette police, sinon les visiteurs ne la verront pas.`,
        );
    }
    t[r] = p;
    const l = [
      reg.taille !== 1 && `taille × ${reg.taille}`,
      reg.interlettrage &&
        `interlettrage ${reg.interlettrage > 0 ? '+' : ''}${reg.interlettrage} em`,
      reg.interligne !== 1 && `interligne × ${reg.interligne}`,
      reg.graisse && `graisse ${reg.graisse}`,
      reg.italique !== 'site' && `italique ${reg.italique}`,
    ].filter(Boolean);
    return `- ${NOMS[r]} : ${d}${l.length ? ' ; ' + l.join(', ') : ''}`;
  });
  const ecrit = (v: unknown): string =>
    Array.isArray(v)
      ? `[${v.map(ecrit).join(', ')}]`
      : v && typeof v === 'object'
        ? Object.keys(v).length
          ? `{ ${Object.entries(v)
              .map(([k, e]) => `${k}: ${ecrit(e)}`)
              .join(', ')} }`
          : '{}'
        : JSON.stringify(v);
  return [
    `Sélection typo « ${essai().nom} »`,
    ...resume,
    '',
    ...(joindre.size
      ? [
          `Fichiers à joindre (dossier public/fonts/) : ${[...joindre].join(', ')}`,
          'Licence web à vérifier pour ces fichiers.',
          '',
        ]
      : []),
    ...(notes.length ? [...notes, ''] : []),
    'À coller dans src/data/typo.ts :',
    '',
    'export const typo: Typo = {',
    ...ROLES.map((r) => `  ${r}: ${ecrit(t[r])},`),
    '};',
    '',
  ].join('\n');
}

/* ---------- Panneau ---------- */
const hote = document.createElement('div');
hote.id = 'typo-labo';
hote.setAttribute('data-lenis-prevent', '');
hote.style.cssText = 'all:initial;position:fixed;z-index:2147483000;right:8px;bottom:8px;';
const racine = hote.attachShadow({ mode: 'open' });
racine.innerHTML = `<style>
:host{color-scheme:light}
*{box-sizing:border-box;font-family:system-ui,-apple-system,'Segoe UI',sans-serif;letter-spacing:0}
[hidden]{display:none!important}
.p{width:min(340px,calc(100vw - 16px));max-height:min(680px,calc(100dvh - 16px));display:flex;flex-direction:column;background:#fff;color:#1a1a1a;border:1px solid #c9c9c9;border-radius:10px;box-shadow:0 8px 30px rgba(0,0,0,.18);font-size:13px;line-height:1.4;overflow:hidden}
.b{display:flex;align-items:center;gap:4px;padding:6px;flex:none}
.c{overflow:auto;overscroll-behavior:contain;padding:4px 12px 12px;border-top:1px solid #e3e3e3;flex:0 1 auto}
button,select,input[type=text]{font-size:13px;color:inherit;background:#fff;border:1px solid #c9c9c9;border-radius:6px;min-height:32px;padding:4px 9px}
button{cursor:pointer}button:hover{background:#f1f1f1}button:disabled{opacity:.35;cursor:default}
button[aria-pressed=true],.plein{background:#1a1a1a;color:#fff;border-color:#1a1a1a}
button[aria-pressed=true]:hover,.plein:hover{background:#3a3a3a}
.poignee{flex:1;min-width:0;text-align:left;cursor:grab;touch-action:none;border-color:transparent;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
:focus-visible{outline:2px solid #1f5fd0;outline-offset:1px}
select,input[type=text]{width:100%;min-width:0}
.l{display:flex;flex-wrap:wrap;gap:4px;margin:8px 0}.l.u{flex-wrap:nowrap}
.seg button{flex:1 1 auto;padding-inline:6px}
.t{margin:14px 0 0;font-weight:600}
.r{display:grid;grid-template-columns:84px 1fr 52px 28px;align-items:center;gap:6px;min-height:30px}
.r input[type=range]{width:100%;margin:0;accent-color:#1a1a1a}
.r output{text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap}
.r button{min-height:28px;padding:0;border-color:transparent}
.r.s{grid-template-columns:84px 1fr}
.n{margin:6px 0;color:#555;font-size:12px}
.depot{border:1px dashed #9a9a9a;border-radius:8px;padding:12px;text-align:center;margin:8px 0}
.vise .p{outline:3px solid #1f5fd0}
.f{display:grid;grid-template-columns:1fr 84px auto 30px;gap:6px;align-items:center;margin:4px 0;font-size:12px}
.f span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.f select{padding:2px 4px;font-size:12px}.f label{display:flex;align-items:center;gap:3px}.f button{padding:0}
textarea{width:100%;height:150px;font:11px/1.45 ui-monospace,Consolas,monospace;border:1px solid #c9c9c9;border-radius:6px;padding:8px;resize:vertical;white-space:pre}
@media (pointer:coarse){button,select,input[type=text],.r button{min-height:40px}input[type=text],select{font-size:16px}.p{max-height:min(62dvh,620px)}}
</style>
<div class="x"><section class="p" role="region" aria-label="Labo typo">
 <div class="b">
  <button class="poignee" id="poignee" title="Glisser pour déplacer (ou flèches du clavier)"></button>
  <button id="av" title="Avant / Après (touche T)"></button>
  <button id="plier"></button>
  <button id="fermer" aria-label="Fermer le labo typo" title="Fermer">✕</button>
 </div>
 <div class="c" id="corps">
  <div class="l" id="essais" role="group" aria-label="Essais"></div>
  <div class="l u"><input type="text" id="nom" aria-label="Nom de l'essai" maxlength="30"><button id="suppr">Supprimer</button></div>
  <div class="l seg" id="roles" role="group" aria-label="Texte à régler"></div>
  <p class="t" id="famille"></p><p class="n" id="detail"></p>
  <div class="l seg" id="sources" role="group" aria-label="Origine de la police">
   <button data-s="idees">Idées</button><button data-s="google">Google</button><button data-s="fichiers">Mes fichiers</button><button data-s="systeme">Installées</button></div>
  <div data-v="idees"><select id="idees" aria-label="Suggestions"></select></div>
  <form data-v="google" class="l u" id="fg"><input type="text" id="ng" placeholder="Nom exact, ex. Cormorant" aria-label="Nom d'une police Google Fonts" autocomplete="off" spellcheck="false"><button>Essayer</button></form>
  <div data-v="fichiers">
   <div class="depot"><button id="parcourir">Choisir des fichiers</button><input type="file" id="fichier" multiple accept=".woff2,.woff,.ttf,.otf" hidden>
    <p class="n">ou glissez-les n'importe où sur la page.<br>.woff2 .woff .ttf .otf, plusieurs à la fois.</p></div>
   <p class="n">Vos fichiers restent sur cet ordinateur, dans ce navigateur. Rien n'est envoyé.</p>
   <select id="mesfam" aria-label="Mes polices"></select><div id="liste"></div></div>
  <form data-v="systeme" id="fs"><div class="l u"><input type="text" id="ns" list="dl" placeholder="Nom de la police" aria-label="Nom d'une police installée" autocomplete="off" spellcheck="false"><datalist id="dl"></datalist><button>Essayer</button></div>
   <button type="button" id="lister">Lister mes polices</button><p class="n">Pratique pour essayer. Pour publier, il faudra les fichiers web de la police.</p></form>
  <p class="t">Réglages</p><div id="regs"></div>
  <p class="n" id="msg" role="status"></p>
  <div class="l"><button class="plein" id="copier">Copier ma sélection</button><button id="recharger" title="Rejoue les animations avec cette typo">Recharger la page</button><button id="zero">Réinitialiser l'essai</button></div>
  <textarea id="texte" readonly hidden aria-label="Ma sélection"></textarea>
 </div></section></div>`;
const $ = <T extends HTMLElement = HTMLElement>(id: string) => racine.getElementById(id) as T;
const cadre = racine.querySelector<HTMLElement>('.x')!;
const sources = [...racine.querySelectorAll<HTMLElement>('#sources button')];
const dire = (m: string) => {
  $('msg').textContent = m;
};
const bouton = (texte: string, actif: boolean, f: () => void) => {
  const b = document.createElement('button');
  b.textContent = texte;
  b.setAttribute('aria-pressed', String(actif));
  b.onclick = f;
  return b;
};
const option = (valeur: string, texte = valeur) => new Option(texte, valeur);
const idee = (c: Choix) => c?.type === 'google' && SUGGESTIONS[role].includes(c.famille);
const sourceDe = () => {
  const c = cur().choix;
  return !c || idee(c) ? 'idees' : c.type;
};
let source: string = 'idees';

// réglages : libellé, clé, min, max, pas, écriture
const CURSEURS: [
  string,
  'taille' | 'interlettrage' | 'interligne' | 'graisse',
  number,
  number,
  number,
  (v: number | null) => string,
][] = [
  ['Taille', 'taille', 0.6, 1.6, 0.01, (v) => `× ${v}`],
  ['Interlettrage', 'interlettrage', -0.1, 0.2, 0.005, (v) => `${v! > 0 ? '+' : ''}${v}`],
  ['Interligne', 'interligne', 0.7, 1.6, 0.01, (v) => `× ${v}`],
  ['Graisse', 'graisse', 100, 900, 10, (v) => (v ? String(v) : 'du site')],
];
for (const [nom, cle, min, max, pas] of CURSEURS) {
  const d = document.createElement('div');
  d.className = 'r';
  d.innerHTML = `<label for="r-${cle}">${nom}</label><input type="range" id="r-${cle}" min="${min}" max="${max}" step="${pas}"><output id="o-${cle}"></output><button id="z-${cle}" aria-label="${nom} : valeur du site" title="Valeur du site">↺</button>`;
  $('regs').append(d);
  const i = $<HTMLInputElement>(`r-${cle}`);
  i.oninput = () => {
    cur().reg[cle] = Number(i.value);
    etat.apres = true;
    appliquer();
  };
  $(`z-${cle}`).onclick = () => {
    (cur().reg as any)[cle] = regDe(role)[cle];
    appliquer();
    i.focus();
  };
}
$('regs').insertAdjacentHTML(
  'beforeend',
  '<div class="r s" id="lit"><label for="it">Italique</label><select id="it"><option value="site">Comme sur le site</option><option value="toujours">Tout en italique</option><option value="jamais">Jamais d\'italique</option></select></div>',
);

/** Met le panneau à jour d'après l'état (les champs ne sont pas recréés : le clavier garde sa place). */
function afficher() {
  const e = essai(),
    { choix, reg } = cur();
  $('poignee').textContent = `Typo · ${e.nom}`;
  $('av').textContent = etat.apres ? 'Après' : 'Avant';
  $('av').setAttribute('aria-pressed', String(etat.apres));
  $('av').setAttribute(
    'aria-label',
    etat.apres
      ? 'Après : ma sélection est affichée. Voir avant'
      : 'Avant : le site publié est affiché. Voir après',
  );
  $('plier').textContent = etat.plie ? '▴' : '▾';
  $('plier').setAttribute('aria-label', etat.plie ? 'Déplier le panneau' : 'Replier le panneau');
  $('plier').setAttribute('aria-expanded', String(!etat.plie));
  $('corps').hidden = etat.plie;
  const groupe = racine.activeElement?.parentElement,
    rang = groupe ? [...groupe.children].indexOf(racine.activeElement!) : -1;
  $('essais').replaceChildren(
    ...etat.essais.map((s, i) =>
      bouton(s.nom, i === etat.courant, () => {
        etat.courant = i;
        source = sourceDe();
        etat.apres = true;
        appliquer();
      }),
    ),
    Object.assign(document.createElement('button'), {
      textContent: '+ Nouvel essai',
      title: 'Part d’une copie de l’essai affiché',
      onclick: nouvel,
    }),
  );
  $('roles').replaceChildren(
    ...ROLES.map((r) =>
      bouton(NOMS[r], r === role, () => {
        role = r;
        source = sourceDe();
        dire('');
        afficher();
      }),
    ),
  );
  if (groupe === $('essais') || groupe === $('roles'))
    (groupe.children[rang] as HTMLElement | undefined)?.focus();
  const nom = $<HTMLInputElement>('nom');
  if (racine.activeElement !== nom) nom.value = e.nom;
  $<HTMLButtonElement>('suppr').disabled = etat.essais.length < 2;
  // police en cours
  $('famille').textContent = choix ? choix.famille : `${typo[role].famille} (actuelle)`;
  const miens = choix?.type === 'fichiers' ? depots.filter((d) => d.famille === choix.famille) : [];
  const info =
    choix?.type === 'google'
      ? etat.google[choix.famille]
      : choix?.type === 'fichiers'
        ? { graisses: miens.map((d) => d.graisse), italique: miens.some((d) => d.italique) }
        : null;
  $('detail').textContent = !choix
    ? 'La police du site aujourd’hui.'
    : !info
      ? 'Police installée sur cet ordinateur.'
      : !info.graisses.length
        ? 'Fichiers absents de ce navigateur : déposez-les à nouveau.'
        : `Graisses ${[...new Set(info.graisses.map((g) => String(g).replace(' ', ' à ')))].join(', ')}. ${info.italique ? 'Avec italique.' : 'Sans italique : le navigateur penche les lettres.'}`;
  sources.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.s === source)));
  racine
    .querySelectorAll<HTMLElement>('[data-v]')
    .forEach((v) => (v.hidden = v.dataset.v !== source));
  const idees = $<HTMLSelectElement>('idees');
  idees.replaceChildren(
    option('', `${typo[role].famille} (actuelle)`),
    ...SUGGESTIONS[role].map((n) => option(n)),
    ...(choix && !idee(choix) ? [option('=', choix.famille)] : []),
  );
  idees.value = !choix ? '' : idee(choix) ? choix.famille : '=';
  const fams = [...new Set(depots.map((d) => d.famille))],
    mes = $<HTMLSelectElement>('mesfam');
  mes.hidden = !fams.length;
  mes.replaceChildren(option('', 'Choisir une de mes polices'), ...fams.map((n) => option(n)));
  mes.value = miens.length ? miens[0].famille : '';
  $('liste').replaceChildren(...miens.map(ligne));
  // réglages
  for (const [, cle, , , , ecrit] of CURSEURS) {
    $<HTMLInputElement>(`r-${cle}`).value = String(reg[cle] ?? 400);
    $(`o-${cle}`).textContent = ecrit(reg[cle]);
    $<HTMLButtonElement>(`z-${cle}`).disabled = reg[cle] === regDe(role)[cle];
  }
  $('lit').hidden = role !== 'titres';
  $<HTMLSelectElement>('it').value = reg.italique;
  $('texte').hidden = true;
  placer();
}
/** Un fichier déposé : graisse et italique corrigeables si la lecture s'est trompée. */
function ligne(d: Depot) {
  const l = document.createElement('div');
  l.className = 'f';
  l.innerHTML =
    '<span></span><select aria-label="Graisse"></select><label><input type="checkbox"> ital.</label><button aria-label="Retirer ce fichier" title="Retirer">✕</button>';
  const nom = l.querySelector('span')!,
    s = l.querySelector('select')!,
    c = l.querySelector('input')!;
  nom.textContent = nom.title = d.nom;
  const g = ['100', '200', '300', '400', '500', '600', '700', '800', '900', '100 900'];
  if (!g.includes(String(d.graisse))) g.push(String(d.graisse));
  s.append(...g.map((v) => option(v, v.replace(' ', ' à '))));
  s.value = String(d.graisse);
  c.checked = d.italique;
  s.onchange = c.onchange = async () => {
    d.graisse = s.value.includes(' ') ? s.value : Number(s.value);
    d.italique = c.checked;
    await labo.poser([d]);
    await ecrire((m) => m.put(d));
    appliquer();
  };
  l.querySelector('button')!.onclick = async () => {
    labo.oter(d.id);
    depots = depots.filter((y) => y !== d);
    await ecrire((m) => m.delete(d.id));
    appliquer();
    $('parcourir').focus();
  };
  return l;
}
function nouvel() {
  const pris = etat.essais.map((s) => s.nom),
    nom =
      [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'].find((l) => !pris.includes(l)) ??
      `Essai ${pris.length + 1}`;
  etat.essais.push({ ...structuredClone(essai()), nom });
  etat.courant = etat.essais.length - 1;
  etat.apres = true;
  appliquer();
  $<HTMLInputElement>('nom').select();
}

/* position : coin bas droit par défaut, puis là où on l'a laissé, toujours dans l'écran */
function placer() {
  if (!etat.pos) return;
  const r = hote.getBoundingClientRect();
  const l = Math.max(8, Math.min(etat.pos[0], innerWidth - r.width - 8)),
    t = Math.max(8, Math.min(etat.pos[1], innerHeight - r.height - 8));
  Object.assign(hote.style, { left: `${l}px`, top: `${t}px`, right: 'auto', bottom: 'auto' });
}
const poignee = $('poignee');
poignee.onpointerdown = (e) => {
  const r = hote.getBoundingClientRect(),
    dx = e.clientX - r.left,
    dy = e.clientY - r.top;
  poignee.setPointerCapture(e.pointerId);
  poignee.onpointermove = (m) => {
    etat.pos = [m.clientX - dx, m.clientY - dy];
    placer();
  };
  poignee.onpointerup = poignee.onpointercancel = () => {
    poignee.onpointermove = null;
    enregistrer();
  };
};
poignee.onkeydown = (e) => {
  const d = (
    { ArrowLeft: [-24, 0], ArrowRight: [24, 0], ArrowUp: [0, -24], ArrowDown: [0, 24] } as Record<
      string,
      number[]
    >
  )[e.key];
  if (!d) return;
  e.preventDefault();
  const r = hote.getBoundingClientRect();
  etat.pos = [r.left + d[0], r.top + d[1]];
  placer();
  enregistrer();
};

$('av').onclick = basculer;
$('plier').onclick = () => {
  etat.plie = !etat.plie;
  afficher();
  enregistrer();
};
$('fermer').onclick = fermer;
$('nom').oninput = () => {
  const v = $<HTMLInputElement>('nom').value.trim();
  if (v) {
    essai().nom = v;
    afficher();
    enregistrer();
  }
};
$('suppr').onclick = () => {
  etat.essais.splice(etat.courant, 1);
  etat.courant = Math.max(0, etat.courant - 1);
  source = sourceDe();
  appliquer();
};
$('zero').onclick = () => {
  essai().roles = neuf('').roles;
  source = 'idees';
  dire('Essai remis aux typographies du site.');
  appliquer();
};
$('recharger').onclick = () => location.reload();
sources.forEach(
  (b) =>
    (b.onclick = () => {
      source = b.dataset.s!;
      dire('');
      afficher();
    }),
);
$('idees').onchange = () => {
  const v = $<HTMLSelectElement>('idees').value;
  if (v === '') choisir(null);
  else if (v !== '=') google(v);
};
$('mesfam').onchange = () => {
  const v = $<HTMLSelectElement>('mesfam').value;
  if (v) choisir({ type: 'fichiers', famille: v });
};
$('it').onchange = () => {
  cur().reg.italique = $<HTMLSelectElement>('it').value as Reg['italique'];
  etat.apres = true;
  appliquer();
};
$('fg').onsubmit = (e) => {
  e.preventDefault();
  google($<HTMLInputElement>('ng').value);
};
$('fs').onsubmit = (e) => {
  e.preventDefault();
  const n = $<HTMLInputElement>('ns').value.trim();
  if (!n) return;
  if (!installee(n))
    return dire(`« ${n} » n'est pas installée sur cet ordinateur (ou porte un autre nom).`);
  choisir({ type: 'systeme', famille: n });
};
$('lister').hidden = !('queryLocalFonts' in window);
$('lister').onclick = async () => {
  try {
    const l = [
      ...new Set<string>((await (window as any).queryLocalFonts()).map((f: any) => f.family)),
    ].sort();
    $('dl').replaceChildren(...l.map((n) => option(n)));
    $('ns').focus();
    dire(
      l.length
        ? `${l.length} polices trouvées : tapez les premières lettres.`
        : 'Accès refusé par le navigateur : tapez le nom à la main.',
    );
  } catch {
    dire('Accès refusé par le navigateur : tapez le nom à la main.');
  }
};
$('parcourir').onclick = () => $('fichier').click();
$('fichier').onchange = () => {
  const i = $<HTMLInputElement>('fichier'),
    l = [...(i.files ?? [])];
  i.value = '';
  deposer(l);
};
$('copier').onclick = async () => {
  const t = selection(),
    z = $<HTMLTextAreaElement>('texte');
  z.value = t;
  z.hidden = false;
  try {
    await navigator.clipboard.writeText(t);
    dire('Sélection copiée : collez-la dans un message.');
  } catch {
    z.focus();
    z.select();
    dire('Copie bloquée par le navigateur : le texte est sélectionné ci-dessous, faites Ctrl + C.');
  }
  z.scrollIntoView({ block: 'nearest' });
};
// dépôt n'importe où sur la page (sinon le navigateur ouvrirait le fichier à la place du site)
const fichierGlisse = (e: DragEvent) => e.dataTransfer?.types.includes('Files');
addEventListener('dragover', (e) => {
  if (fichierGlisse(e)) {
    e.preventDefault();
    cadre.classList.add('vise');
  }
});
addEventListener('dragleave', (e) => {
  if (!e.relatedTarget) cadre.classList.remove('vise');
});
addEventListener('drop', (e) => {
  if (!fichierGlisse(e)) return;
  e.preventDefault();
  cadre.classList.remove('vise');
  etat.plie = false;
  source = 'fichiers';
  deposer([...e.dataTransfer!.files]);
});
// clavier : T = avant / après (hors saisie), Échap dans le panneau = replier
addEventListener(
  'keydown',
  (e) => {
    const c = e.composedPath()[0] as HTMLElement;
    if (
      e.key?.toLowerCase() !== 't' ||
      e.ctrlKey ||
      e.metaKey ||
      e.altKey ||
      c.isContentEditable ||
      c.matches?.(
        'input:not([type=range]):not([type=checkbox]):not([type=radio]), select, textarea',
      )
    )
      return;
    basculer();
  },
  true,
);
racine.addEventListener('keydown', (e) => {
  if ((e as KeyboardEvent).key === 'Escape' && !etat.plie) {
    etat.plie = true;
    afficher();
    enregistrer();
    $('plier').focus();
  }
});
// la page n'entend rien de ce qui se passe dans le panneau (défilement doux, menu, flèches de la fiche)
for (const t of [
  'click',
  'pointerdown',
  'mousedown',
  'wheel',
  'touchstart',
  'touchmove',
  'keydown',
])
  hote.addEventListener(t, (e) => e.stopPropagation(), { passive: true });
addEventListener('resize', placer);

document.documentElement.append(hote);
labo.pret.then(async () => {
  depots = await labo.tous().catch(() => []);
  source = sourceDe();
  afficher();
});
