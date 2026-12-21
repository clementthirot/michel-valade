// Moteur des typographies : de src/data/typo.ts vers les balises et variables CSS de Base.astro.
// Partagé avec le labo typo (scripts/typo-lab.ts), pour que l'essai et le site publié donnent le même rendu.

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
const VAR: Record<Role, string> = { titres: '--serif', texte: '--sans', mono: '--mono' };
export const cite = (nom: string) => `"${nom.replace(/["\\\n\r<>{};]/g, '')}"`;

/** Adresse de la feuille Google Fonts (null si aucune police Google). */
export function urlGoogle(t: Typo): string | null {
  const familles = new Map<string, { graisses: Set<number>; italique: boolean }>();
  for (const r of ROLES) {
    const p = t[r];
    if (p.source !== 'google') continue;
    const f = familles.get(p.famille) ?? { graisses: new Set<number>(), italique: false };
    p.graisses.forEach((g) => f.graisses.add(g));
    f.italique ||= p.italique;
    familles.set(p.famille, f);
  }
  if (!familles.size) return null;
  const q = [...familles]
    .sort(([a], [b]) => (a < b ? -1 : 1))
    .map(([nom, f]) => {
      const g = [...f.graisses].sort((a, b) => a - b);
      const seul = g.length === 1 && g[0] === 400;
      const axes = f.italique
        ? seul
          ? ':ital@0;1'
          : ':ital,wght@' + [0, 1].flatMap((i) => g.map((x) => `${i},${x}`)).join(';')
        : seul
          ? ''
          : ':wght@' + g.join(';');
      return `family=${nom.trim().replace(/\s+/g, '+')}${axes}`;
    });
  return `https://fonts.googleapis.com/css2?${q.join('&')}&display=swap`;
}

/** Variables d'un rôle. `complet` : écrit aussi les valeurs neutres (le labo passe par-dessus les réglages publiés). */
export function variables(
  role: Role,
  famille: string,
  repli: string,
  r: Reglages,
  complet = false,
) {
  const v = [`${VAR[role]}:${cite(famille)}, ${repli}`];
  const pose = (nom: string, valeur: string | null) => {
    if (valeur !== null || complet) v.push(`--ty-${role}-${nom}:${valeur ?? 'initial'}`);
  };
  const ls = r.interlettrage || 0;
  pose('fz', r.taille && r.taille !== 1 ? `${r.taille}` : null);
  pose('ls', ls ? `${ls}em` : null);
  pose('lsd', ls ? `calc(.15px + ${ls}em)` : null); // éléments sans interlettrage propre : celui du body (0,15 px) + le réglage
  pose('lh', r.interligne && r.interligne !== 1 ? `${r.interligne}` : null);
  pose('fw', r.graisse ? `${r.graisse}` : null);
  pose('fst', r.italique === 'toujours' ? 'italic' : r.italique === 'jamais' ? 'normal' : null);
  return v.join(';');
}

/** Contenu du <style> de Base.astro : fichiers locaux et variables. */
export function cssTypo(t: Typo, u: (p: string) => string) {
  const FORMAT: Record<string, string> = {
    woff2: 'woff2',
    woff: 'woff',
    ttf: 'truetype',
    otf: 'opentype',
  };
  const faces = new Set<string>();
  for (const r of ROLES) {
    const p = t[r];
    if (p.source !== 'fichiers') continue;
    for (const f of p.fichiers) {
      const ext = f.fichier.split('.').pop()!.toLowerCase();
      faces.add(
        `@font-face{font-family:${cite(p.famille)};font-style:${f.italique ? 'italic' : 'normal'};font-weight:${f.graisse};font-display:swap;src:url("${u('/fonts/' + encodeURIComponent(f.fichier))}") format("${FORMAT[ext] ?? ext}")}`,
      );
    }
  }
  return (
    [...faces].join('') +
    `html:root{${ROLES.map((r) => variables(r, t[r].famille, t[r].repli, t[r].reglages)).join(';')}}`
  );
}

/** Vrai si un réglage au moins s'écarte des valeurs des pages. */
export const aReglages = (t: Typo) =>
  ROLES.some((r) => variables(r, t[r].famille, t[r].repli, t[r].reglages).includes('--ty-'));

/**
 * Branche les réglages sur les styles déjà chargés, sans toucher aux pages : chaque règle CSS qui pose une taille,
 * un interlettrage, un interligne, une graisse ou un italique est multipliée / complétée par les variables du rôle
 * (--ty-…) en vigueur à cet endroit. Sans variable, le calcul redonne exactement la valeur d'origine.
 * Fonction autonome : Base.astro et typo-debut.js l'écrivent telle quelle dans la page (pas d'import ici).
 */
export function instrumenter() {
  const w = window as any;
  const vus: WeakSet<CSSRule> = (w.__typoVus = w.__typoVus || new WeakSet());
  const roles = [
    ['--serif', 'titres'],
    ['--sans', 'texte'],
    ['--mono', 'mono'],
  ];
  let defauts = '';
  const regle = (r: CSSStyleRule) => {
    const s = r.style;
    const change = (p: string, f: (v: string) => string) => {
      const v = s.getPropertyValue(p).trim();
      if (v && !/^(inherit|initial|unset|revert|revert-layer|normal)$/.test(v))
        s.setProperty(p, f(v), s.getPropertyPriority(p));
      return v;
    };
    const famille = s.getPropertyValue('font-family');
    const role = roles.find((x) => famille.includes(x[0]));
    // taille en em ou % : elle suit déjà son parent, ne pas multiplier deux fois
    if (!/[\d.]+(em|%)/.test(s.getPropertyValue('font-size')))
      change('font-size', (v) => `calc(${v} * var(--ty-fz, 1))`);
    const ls = change('letter-spacing', (v) => `calc(${v} + var(--ty-ls, 0em))`);
    if (!/\.ctr-/.test(r.selectorText))
      change('line-height', (v) => `calc(${v} * var(--ty-lh, 1))`); // compteur : masque calé sur 1.2
    const fw = change('font-weight', (v) => `var(--ty-fw, ${v})`);
    const fst = s.getPropertyValue('font-style').trim();
    if (fst)
      s.setProperty('font-style', `var(--ty-fst, ${fst})`, s.getPropertyPriority('font-style'));
    if (!role) return;
    for (const n of ['fz', 'ls', 'lsd', 'lh', 'fw', 'fst'])
      s.setProperty(`--ty-${n}`, `var(--ty-${role[1]}-${n})`);
    if (r.selectorText.includes('::')) return;
    const d =
      (ls ? '' : 'letter-spacing:var(--ty-lsd, revert);') +
      (fw ? '' : 'font-weight:var(--ty-fw, revert);') +
      (fst ? '' : 'font-style:var(--ty-fst, revert);');
    if (d) defauts += `:where(${r.selectorText}){${d}}`;
  };
  const visite = (regles: CSSRuleList) => {
    for (const r of Array.from(regles)) {
      if (r instanceof CSSKeyframesRule) continue;
      if (r instanceof CSSStyleRule && !vus.has(r)) {
        vus.add(r);
        regle(r);
      }
      const dedans = (r as any).cssRules;
      if (dedans && dedans.length) visite(dedans);
    }
  };
  for (const f of Array.from(document.styleSheets)) {
    const id = (f.ownerNode as Element | null)?.id || '';
    if (id.startsWith('typo-')) continue;
    try {
      visite(f.cssRules);
    } catch {
      /* feuille d'un autre domaine (Google Fonts) : rien à régler dedans */
    }
  }
  let el = document.getElementById('typo-defauts');
  if (!el) {
    el = document.createElement('style');
    el.id = 'typo-defauts';
    el.textContent = ':where(em,i,cite){font-style:var(--ty-fst, revert)}';
    document.head.prepend(el);
  }
  if (defauts) el.append(defauts);
}

/**
 * Labo typo, tout début de page (typo-debut.js, seulement quand le labo est actif) : remet la sélection en place
 * avant le premier affichage, y compris les fichiers déposés (IndexedDB de ce navigateur), et fait patienter
 * document.fonts.ready pour que les découpes SplitText se calent sur la bonne police. Fonction autonome.
 */
export function debutLabo(instr: () => void) {
  const d = document,
    h = d.documentElement,
    fonts = d.fonts as any;
  const lire = () => {
    try {
      return JSON.parse(localStorage.getItem('typo-rendu') || '{}');
    } catch {
      return {};
    }
  };
  const rendu = lire();
  const style = d.createElement('style');
  style.id = 'typo-labo-css';
  style.textContent = rendu.css || '';
  d.head.append(style);
  const cache = d.createElement('style');
  cache.id = 'typo-attente';
  cache.textContent = 'body{visibility:hidden}';
  d.head.append(cache);

  const base = () =>
    new Promise<IDBDatabase>((ok, ko) => {
      const q = indexedDB.open('typo-labo', 1);
      q.onupgradeneeded = () => q.result.createObjectStore('fichiers', { keyPath: 'id' });
      q.onsuccess = () => ok(q.result);
      q.onerror = () => ko(q.error);
    });
  const faces = new Map<string, FontFace>();
  // pose les fichiers déposés dans document.fonts (une seule fois chacun)
  const poser = (liste: any[]) =>
    Promise.all(
      liste.map((f) => {
        faces.get(f.id) && fonts.delete(faces.get(f.id));
        const face = new FontFace(f.alias, f.donnees, {
          weight: String(f.graisse),
          style: f.italique ? 'italic' : 'normal',
        });
        faces.set(f.id, face);
        fonts.add(face);
        return face.load();
      }),
    );
  const oter = (id: string) => {
    const f = faces.get(id);
    if (f) {
      fonts.delete(f);
      faces.delete(id);
    }
  };
  const tous = async (): Promise<any[]> => {
    const b = await base();
    return new Promise((ok, ko) => {
      const q = b.transaction('fichiers').objectStore('fichiers').getAll();
      q.onsuccess = () => {
        b.close();
        ok(q.result);
      };
      q.onerror = () => ko(q.error);
    });
  };

  const feuilles = new Promise<void>((ok) => {
    const voir = () => {
      const l = Array.from(d.querySelectorAll<HTMLLinkElement>('link[rel=stylesheet]')).filter(
        (x) => !x.sheet,
      );
      Promise.all(
        l.map(
          (x) =>
            new Promise((r) => {
              x.addEventListener('load', r);
              x.addEventListener('error', r);
            }),
        ),
      ).then(() => {
        instr();
        ok();
      });
    };
    d.readyState === 'loading'
      ? d.addEventListener('readystatechange', voir, { once: true })
      : voir();
  });
  const fichiers = tous()
    .then(poser)
    .catch((e) => console.warn('Labo typo : fichiers non relus', e));
  const delai = new Promise((r) => setTimeout(r, 2500));
  const pret = Promise.race([
    Promise.all([
      feuilles,
      fichiers,
      ...(rendu.familles || []).map((f: string) => fonts.load(`400 20px "${f}"`).catch(() => {})),
    ]),
    delai,
  ]).then(() => {
    cache.remove();
  });
  // tant que la sélection n'est pas prête, « les polices sont prêtes » attend aussi
  const ready = pret.then(() => {
    delete fonts.ready;
    return fonts.ready;
  });
  Object.defineProperty(fonts, 'ready', { configurable: true, get: () => ready });
  // styles ajoutés plus tard (viewer 3D, serveur de dev)
  pret.then(() => new MutationObserver(instr).observe(d.head, { childList: true, subtree: true }));
  addEventListener('pageshow', (e) => {
    if (e.persisted) location.reload();
  }); // retour arrière : la sélection a pu changer
  h.dataset.typo = '';
  (window as any).__typo = { pret, style, base, tous, poser, oter, instr };
}
