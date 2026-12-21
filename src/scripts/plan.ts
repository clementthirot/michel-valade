// Le plan de l'accueil (components/Plan.astro) : quadrillage, planche de la chaise et du sac, puis zoom sur les portraits
// jusqu'à l'espace des artisans. Section épinglée, pilotée par le scroll ; le tracé des deux pièces se joue dans le temps
// (drive), pour qu'on voie la main dessiner même à la molette, et les textes suivent le scroll à vitesse limitée (follow).
import { gsap, ScrollTrigger } from './gsap';
import { reduce, mobile, fontsReady } from './env';

type R = { x: number; y: number; w: number; h: number };
const SVGNS = 'http://www.w3.org/2000/svg';

// Un texte qui apparaît avec le scroll, mais jamais d'un bloc : tl avance vers la progression du scroll (from → to), au
// plus vite en `sec` secondes (trois fois plus vite en remontant). Renvoie son avancée (0 → 1). tl garde l'état de départ (fromTo rendu dès sa création) : rien n'est visible avant from.
export const follow = (tl: gsap.core.Timeline, from: number, to: number, sec: number) => {
  let d = 0;
  tl.pause(0);
  return (time: number, dt: number, hidden = false) => {
    const goal = Math.min(1, Math.max(0, (time - from) / (to - from))),
      max = dt / sec;
    const n = hidden ? goal : d + Math.min(max, Math.max(-3 * max, goal - d));
    if (n !== d) tl.progress((d = n));
    return d;
  };
};

const ZOOM_BAG = 1.5; // le sac est dessiné 1,5 fois plus grand que la chaise (indiqué dans sa légende)

export function initPlan(root: HTMLElement | null) {
  if (!root) return;
  const $ = <T extends Element = HTMLElement>(s: string) => root.querySelector(s) as T;
  const $$ = <T extends Element = HTMLElement>(s: string) => [...root.querySelectorAll(s)] as T[];

  const stage = $('.plan-stage'),
    zoom = $('.plan-zoom'),
    grid = $<SVGSVGElement>('.plan-grid');
  const [pzM, pzH] = $$('.pz');
  const txt = $('.plan-txt'),
    eyebrow = $('.plan-txt > .eyebrow'),
    chs = $$('.plan-ch');
  const bp = $('.plan-bp'),
    part = (id: string) => $<SVGGElement>(`[data-p="${id}"]`);
  const art = $('#artisans');
  const ph = art.querySelector<HTMLElement>('.art-ph')!; // la place des deux portraits dans la section artisans
  const artKids = [...art.querySelectorAll<HTMLElement>('.art-txt > *')];

  /* ---------- grille et placement (px, repère de la scène) ---------- */
  let W = 0,
    H = 0,
    c = 80,
    x0 = 0,
    y0 = 0,
    cols = 0,
    rows = 0;
  let small: R[] = [],
    target: R[] = [],
    k = 3,
    cell = { a: 2, b: 2 };
  const gx = (i: number) => x0 + i * c,
    gy = (j: number) => y0 + j * c;
  // la planche : l'origine de chaque vue (0, 0 = le sol, à gauche) posée sur un nœud de la grille, s px par cm ;
  // les légendes et les traits gardent la même taille à l'écran quelle que soit l'échelle
  const view = (id: string, x: number, y: number, s: number) => {
    const g = $<SVGGElement>(`[data-v="${id}"]`);
    g.setAttribute('transform', `translate(${x} ${y}) scale(${s})`);
    g.style.setProperty('--fs', `${(mobile ? 10 : 11) / s}px`);
    g.style.setProperty('--sw', `${1.2 / s}px`);
  };
  const ground = (id: string, xa: number, xb: number, y: number) =>
    $(`[data-p="${id}"] .bp-sol`).setAttribute('d', `M${xa} ${y} L${xb} ${y}`);
  // la légende d'une pièce : nom, nature, cotes ; sur ordinateur, une case du cartouche (w × h)
  const cart = (id: string, x: number, y: number, w: number, h: number) => {
    const g = part(id).querySelector('.bp-cart')!,
      pad = mobile ? 0 : 14;
    g.querySelector('path')!.setAttribute(
      'd',
      `M${x} ${y} L${x + w} ${y} L${x + w} ${y + h} L${x} ${y + h} Z`,
    );
    g.querySelectorAll('text').forEach((t, i) => {
      t.setAttribute('x', String(x + pad));
      t.setAttribute('y', String(y + (mobile ? [14, 31, 46] : [h * 0.36, h * 0.62, h * 0.83])[i]));
    });
  };
  const placeSheet = () => {
    const gut = parseFloat(getComputedStyle(txt).paddingRight); // .wrap : var(--gutter) en px
    if (!mobile) {
      // quatre vues sur une même ligne de sol, le dessus du sac sous sa face, le cartouche sous la chaise
      const s = c / 20,
        b = Math.floor((W - gut - x0) / c - 2.15),
        j = Math.round((H / c + 2.55) / 2 + 0.3),
        y = gy(j);
      view('chair-face', gx(b - 6), y, s);
      view('chair-profil', gx(b - 3), y, s);
      view('bag-face', gx(b), y, s * ZOOM_BAG);
      view('bag-dessus', gx(b), gy(j + 2), s * ZOOM_BAG);
      ground('chair', gx(b - 6) - c * 0.2, gx(b) - c * 0.5, y);
      ground('bag', gx(b) - c * 0.5, gx(b) + c * 2.3, y);
      cart('chair', gx(b - 6), gy(j + 1), c * 2, c);
      cart('bag', gx(b - 4), gy(j + 1), c * 3, c);
      txt.style.width = `${gx(b - 6) - c * 0.75 + gut}px`;
      return;
    }
    // mobile : la chaise au-dessus, le sac en dessous, les légendes dans la place libre à droite (au-dessus de l'assise,
    // au-dessus du sac vu de dessus) ; 34 et 62 px : les étiquettes des vues et les cotes du dessous
    const x = gx(1),
      y2 = H - 36,
      top = txt.offsetTop + txt.offsetHeight + 34;
    const s = Math.min((W - gut - x) / 109, (y2 - top - 62) / (85 + 56 * ZOOM_BAG)),
      y1 = top + 85 * s,
      xb = x + 60 * s;
    view('chair-face', x, y1, s);
    view('chair-profil', xb, y1, s);
    view('bag-face', x, y2, s * ZOOM_BAG);
    view('bag-dessus', xb, y2, s * ZOOM_BAG);
    ground('chair', x - 10 * s, xb + 49 * s, y1);
    ground('bag', x - 10 * s, x + 30 * s * ZOOM_BAG, y2);
    cart('chair', xb, y1 - 85 * s, 0, 0);
    cart('bag', xb, y2 - 56 * s * ZOOM_BAG, 0, 0);
  };
  const rel = (el: Element): R => {
    const a = el.getBoundingClientRect(),
      b = root.getBoundingClientRect();
    return { x: a.left - b.left, y: a.top - b.top, w: a.width, h: a.height };
  };
  const measure = () => {
    W = stage.clientWidth;
    H = stage.clientHeight;
    c = mobile ? W / 6 : Math.max(56, Math.min(W / 16, H / 9)); // 9 rangées au moins : la planche tient en hauteur
    cols = Math.ceil(W / c) + 1;
    rows = Math.ceil(H / c) + 1;
    x0 = (W - Math.floor(W / c) * c) / 2;
    y0 = (H - Math.floor(H / c) * c) / 2;
    // lignes de la grille (une sur quatre un peu plus marquée)
    grid.replaceChildren();
    for (let i = -1; i < cols; i++) {
      const l = document.createElementNS(SVGNS, 'line');
      const x = gx(i);
      l.setAttribute('x1', String(x));
      l.setAttribute('x2', String(x));
      l.setAttribute('y1', '0');
      l.setAttribute('y2', String(H));
      l.dataset.len = String(H);
      if (i % 4 === 0) l.classList.add('mj');
      grid.append(l);
    }
    for (let j = -1; j < rows; j++) {
      const l = document.createElementNS(SVGNS, 'line');
      const y = gy(j);
      l.setAttribute('y1', String(y));
      l.setAttribute('y2', String(y));
      l.setAttribute('x1', '0');
      l.setAttribute('x2', String(W));
      l.dataset.len = String(W);
      if (j % 4 === 0) l.classList.add('mj');
      grid.append(l);
    }
    placeSheet();
    // le zoom : chaque portrait occupe exactement une case (Michel, puis Armonie une case plus bas et à droite) ;
    // agrandie, la grille pose ces deux cases sur la place .art-ph de la section artisans (deux carrés en quinconce)
    zoom.style.transform = 'none';
    cell = mobile ? { a: 1, b: Math.floor(H / c) - 4 } : { a: 2, b: Math.floor(H / c / 2) - 1 };
    small = [0, 1].map((i) => ({ x: gx(cell.a + i), y: gy(cell.b + i), w: c, h: c }));
    const P = rel(ph),
      T = P.w / 2;
    target = [
      { x: P.x, y: P.y, w: T, h: T },
      { x: P.x + T, y: P.y + T, w: T, h: T },
    ];
    k = T / c;
    [pzM, pzH].forEach((el, i) => {
      el.style.left = `${small[i].x}px`;
      el.style.top = `${small[i].y}px`;
      el.style.width = el.style.height = `${c}px`;
    });
  };

  const z = { v: 0 }; // avancée du zoom
  const applyZoom = () => {
    const s = Math.pow(k, z.v);
    const c0 = { x: small[0].x + small[0].w / 2, y: small[0].y + small[0].h / 2 };
    const c1 = { x: target[0].x + target[0].w / 2, y: target[0].y + target[0].h / 2 };
    const e = (s - 1) / (k - 1); // le centre suit l'échelle : il arrive pile quand l'échelle arrive
    const cx = c0.x + (c1.x - c0.x) * e,
      cy = c0.y + (c1.y - c0.y) * e;
    zoom.style.transform = `translate(${cx - s * c0.x}px, ${cy - s * c0.y}px) scale(${s})`;
  };
  // mouvement réduit : pas de pin, l'état final (portraits en place, grille et plans masqués)
  if (reduce) {
    root.classList.add('is-static');
    const fit = () => {
      measure();
      z.v = 1;
      applyZoom();
      gsap.set([pzM, pzH], { opacity: 1 });
    };
    fontsReady.then(fit);
    addEventListener('resize', fit);
    return;
  }

  /* ---------- le tracé des deux pièces, dans le temps ---------- */
  // un trait après l'autre, avec un léger recouvrement : le sol, la structure, les détails (sangles, coutures), les cotes
  // (le trait, ses deux repères, la valeur), puis la légende. autoRound: false est indispensable : GSAP arrondit les px à
  // l'entier, et avec pathLength = 1 le décalage sauterait de 1 à 0 (le trait apparaîtrait d'un bloc).
  const drawing = (b: Element) => {
    const t = gsap.timeline({ paused: true }),
      q = (s: string) => [...b.querySelectorAll<SVGGeometryElement>(s)];
    const line = (el: Element, dur: number, at: number) =>
      t.fromTo(
        el,
        { strokeDashoffset: 1.05, autoRound: false },
        { strokeDashoffset: 0, duration: dur, ease: 'power2.inOut', autoRound: false },
        at,
      );
    const show = (el: Element | Element[], at: number) =>
      t.fromTo(el, { opacity: 0 }, { opacity: 1, duration: 0.35, stagger: 0.12 }, at);
    let at = 0.25;
    line(q('.bp-sol')[0], 0.7, 0);
    q('.bp-m').forEach((el) => {
      const d = 0.3 + 0.045 * Math.sqrt(el.getTotalLength());
      line(el, d, at);
      at += d * 0.3;
    });
    show(q('.bp-v'), at);
    q('.bp-d').forEach((el) => {
      const d = 0.2 + 0.04 * Math.sqrt(el.getTotalLength());
      line(el, d, at);
      at += d * 0.16;
    });
    q('.bp-r').forEach((el) => line(el, 0.4, at));
    at += 0.15;
    q('.bp-dim').forEach((g) => {
      const [l, r1, r2] = g.querySelectorAll('.bp-l');
      line(l, 0.6, at);
      line(r1, 0.2, at + 0.45);
      line(r2, 0.2, at + 0.55);
      show(g.querySelector('text')!, at + 0.65);
      at += 0.35;
    });
    line(q('.bp-cart .bp-l')[0], 0.8, at);
    show(q('.bp-cart text'), at + 0.3);
    return t;
  };

  /* ---------- pin et timeline ---------- */
  // temps de la timeline en écrans de scroll (TOTAL = 400 % ; sur mobile la même chose sur 360 %)
  const TOTAL = 4,
    OUT = 2.45; // OUT : la planche s'efface
  // la chaise se trace dès from ; le sac attend que la chaise soit finie ; by : scroll où le tracé doit être terminé
  const PLANS = [
    { id: 'chair', from: 0.35, by: 1.5, sec: 2.5 },
    { id: 'bag', from: 1.3, by: 2.35, sec: 2 },
  ].map((o) => ({ ...o, d: 0, t: drawing(part(o.id)) }));
  // avance les tracés (d : 0 → 1) à leur rythme ; en retard sur le scroll, jusqu'à 3,5 fois plus vite ; en remontant, ils
  // se rembobinent, le sac d'abord
  const drive = (time: number, dt: number) =>
    PLANS.forEach((p, i) => {
      let d = p.d;
      if (time < p.from) {
        if (!PLANS[i + 1]?.d) d -= (dt / p.sec) * 4;
      } else if (!i || PLANS[i - 1].d === 1)
        d +=
          (dt / p.sec) *
          Math.min(3.5, 1 + 8 * Math.max(0, Math.min(1, (time - p.from) / (p.by - p.from)) - d));
      d = Math.min(1, Math.max(0, d));
      if (d !== p.d) {
        p.d = d;
        p.t.progress(d);
      }
    });
  // les textes : le conteneur (.plan-ch, .plan-txt) porte la sortie, ses enfants l'entrée
  const blurIn = (els: Element[], stagger: number) =>
    gsap
      .timeline({ paused: true })
      .fromTo(
        els,
        { opacity: 0, filter: 'blur(10px)', y: 26 },
        { opacity: 1, filter: 'blur(0px)', y: 0, duration: 0.5, stagger, ease: 'power2.out' },
      );
  const texts = [
    follow(blurIn([eyebrow, ...chs[0].children], 0.14), 0.15, 0.6, 0.9),
    follow(blurIn([...chs[1].children], 0.14), 1.2, 1.55, 0.8),
    follow(blurIn(artKids, 0.08), 3.4, 3.8, 0.9),
  ];
  let target_p = 0,
    cur = 0;
  ScrollTrigger.create({
    trigger: root,
    pin: true,
    start: 'top top',
    end: `+=${mobile ? 360 : 400}%`,
    anticipatePin: 1,
    onUpdate: (s) => (target_p = s.progress),
  });
  let tl: gsap.core.Timeline;
  const iv = { immediateRender: false };
  const build = () => {
    // au resize, on rembobine avant de reconstruire : sinon l'état courant deviendrait l'état de départ
    const p = tl ? tl.progress() : 0;
    tl?.progress(0).kill();
    measure();
    const lines = [...grid.querySelectorAll('line')];
    gsap.set([pzM, pzH], { opacity: 0, clipPath: 'none' });
    tl = gsap.timeline({ paused: true });
    // 1 · la grille se dessine
    lines.forEach((l) => {
      l.style.strokeDasharray = `${l.dataset.len}`;
    });
    tl.fromTo(
      lines,
      { opacity: 1, strokeDashoffset: (_: number, l: Element) => +(l as HTMLElement).dataset.len! },
      {
        opacity: 1,
        strokeDashoffset: 0,
        duration: 0.25,
        stagger: { each: 0.25 / lines.length, from: 'start' },
        ease: 'power2.out',
        ...iv,
      },
      0,
    );
    // 2 · la chaise puis le sac (drive) ; sur mobile le texte d'Armonie remplace celui de Michel
    if (mobile)
      tl.to(
        chs[0],
        { opacity: 0, filter: 'blur(10px)', y: -20, duration: 0.15, ease: 'power1.in' },
        1.03,
      );
    // 3 · la planche et les textes s'effacent
    tl.fromTo(
      [txt, bp],
      { opacity: 1, filter: 'blur(0px)' },
      { opacity: 0, filter: 'blur(10px)', duration: 0.16, ease: 'power1.in', ...iv },
      OUT,
    )
      // 4 · les portraits dans leurs cases, puis le zoom ; la grille s'efface. L'opacité est dans les deux états : posée
      // au seul départ, GSAP l'annule en remontant et ne la remet jamais (portraits absents au second passage)
      .fromTo(
        [pzM, pzH],
        { opacity: 1, clipPath: 'inset(100% 0 0 0)' },
        {
          opacity: 1,
          clipPath: 'inset(0% 0 0 0)',
          duration: 0.24,
          stagger: 0.1,
          ease: 'power3.out',
          ...iv,
        },
        2.56,
      )
      .fromTo(
        z,
        { v: 0 },
        { v: 1, duration: 0.85, ease: 'power2.inOut', onUpdate: applyZoom, ...iv },
        2.8,
      )
      .fromTo(grid, { opacity: 1 }, { opacity: 0, duration: 0.55, ease: 'power1.in', ...iv }, 2.97)
      // 5 · le texte des artisans arrive à droite des portraits (texts)
      .set({}, {}, TOTAL);
    tl.progress(p);
  };
  fontsReady.then(() => {
    build();
    addEventListener('resize', build);
    gsap.ticker.add((_t, ms) => {
      const dt = Math.min(ms, 100) / 1000;
      // scroll rapide : la planche attend que le dessin soit fini avant de s'effacer (une seconde au plus), sauf si on a
      // déjà quitté la section
      const hold = cur * TOTAL <= OUT && target_p < 1 && PLANS[1].d < 1;
      const goal = hold ? Math.min(target_p, OUT / TOTAL) : target_p;
      cur += (goal - cur) * 0.12;
      if (Math.abs(goal - cur) < 1e-4) cur = goal;
      if (tl.progress() !== cur) tl.progress(cur);
      const time = cur * TOTAL;
      drive(time, dt);
      texts.forEach((f) => f(time, dt));
      const on = time > 3.6 ? 'auto' : 'none';
      if (art.style.pointerEvents !== on) art.style.pointerEvents = on;
    });
  });
  // inspection : setP(p) place le scroll, PLANS[i].d donne l'avancée d'un tracé
  if (new URLSearchParams(location.search).has('debug'))
    (window as any).__plan = {
      PLANS,
      setP: (p: number) => {
        target_p = cur = p;
      },
      get cur() {
        return cur;
      },
      get tl() {
        return tl;
      },
    };
}
