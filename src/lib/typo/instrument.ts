/**
 * Branche les réglages sur les styles déjà chargés, sans toucher aux pages : chaque règle CSS qui pose une taille,
 * un interlettrage, un interligne, une graisse ou un italique est multipliée ou complétée par les variables du rôle
 * (--ty-…) en vigueur à cet endroit. Sans variable, le calcul redonne exactement la valeur d'origine.
 *
 * Fonction autonome : Base.astro et typo-debut.js l'écrivent telle quelle dans la page. Tout doit rester à l'intérieur
 * (ni import, ni constante du module).
 */
export function instrumenter() {
  const ROLE_PAR_VARIABLE = { '--serif': 'titres', '--sans': 'texte', '--mono': 'mono' };
  const REGLAGES = ['fz', 'ls', 'lsd', 'lh', 'fw', 'fst'];
  const page = window as any;
  const dejaVues: WeakSet<CSSRule> = (page.__typoVus = page.__typoVus || new WeakSet());
  let defauts = '';

  const instrumenterRegle = ({ style, selectorText }: CSSStyleRule) => {
    /** Remplace une valeur chiffrée ; renvoie celle d'origine. */
    const completer = (propriete: string, calcul: (valeur: string) => string) => {
      const valeur = style.getPropertyValue(propriete).trim();
      if (valeur && !/^(inherit|initial|unset|revert|revert-layer|normal)$/.test(valeur))
        style.setProperty(propriete, calcul(valeur), style.getPropertyPriority(propriete));
      return valeur;
    };
    const famille = style.getPropertyValue('font-family');
    const role = Object.entries(ROLE_PAR_VARIABLE).find(([nom]) => famille.includes(nom))?.[1];

    // taille en em ou % : elle suit déjà son parent, ne pas multiplier deux fois
    if (!/[\d.]+(em|%)/.test(style.getPropertyValue('font-size')))
      completer('font-size', (v) => `calc(${v} * var(--ty-fz, 1))`);
    const interlettrage = completer('letter-spacing', (v) => `calc(${v} + var(--ty-ls, 0em))`);
    completer('line-height', (v) => `calc(${v} * var(--ty-lh, 1))`);
    const graisse = completer('font-weight', (v) => `var(--ty-fw, ${v})`);
    const italique = style.getPropertyValue('font-style').trim();
    if (italique)
      style.setProperty(
        'font-style',
        `var(--ty-fst, ${italique})`,
        style.getPropertyPriority('font-style'),
      );
    if (!role) return;

    for (const reglage of REGLAGES)
      style.setProperty(`--ty-${reglage}`, `var(--ty-${role}-${reglage})`);
    if (selectorText.includes('::')) return;
    const manquants =
      (interlettrage ? '' : 'letter-spacing:var(--ty-lsd, revert);') +
      (graisse ? '' : 'font-weight:var(--ty-fw, revert);') +
      (italique ? '' : 'font-style:var(--ty-fst, revert);');
    if (manquants) defauts += `:where(${selectorText}){${manquants}}`;
  };

  const parcourir = (regles: CSSRuleList) => {
    for (const regle of Array.from(regles)) {
      if (regle instanceof CSSKeyframesRule) continue;
      if (regle instanceof CSSStyleRule && !dejaVues.has(regle)) {
        dejaVues.add(regle);
        instrumenterRegle(regle);
      }
      const imbriquees = (regle as CSSGroupingRule).cssRules;
      if (imbriquees?.length) parcourir(imbriquees);
    }
  };

  for (const feuille of Array.from(document.styleSheets)) {
    const id = (feuille.ownerNode as Element | null)?.id || '';
    if (id.startsWith('typo-')) continue;
    try {
      parcourir(feuille.cssRules);
    } catch {
      /* feuille d'un autre domaine (Google Fonts) : rien à régler dedans */
    }
  }

  let feuilleDesDefauts = document.getElementById('typo-defauts');
  if (!feuilleDesDefauts) {
    feuilleDesDefauts = document.createElement('style');
    feuilleDesDefauts.id = 'typo-defauts';
    feuilleDesDefauts.textContent = ':where(em,i,cite){font-style:var(--ty-fst, revert)}';
    document.head.prepend(feuilleDesDefauts);
  }
  if (defauts) feuilleDesDefauts.append(defauts);
}
