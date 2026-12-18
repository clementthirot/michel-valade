// Le plan de l'accueil (components/Plan.astro) : quadrillage, plans de la chaise et du sac, puis zoom sur les
// portraits jusqu'à l'espace des artisans. Section épinglée, pilotée par le scroll (progression 0 → 1) ; seul le tracé
// des deux plans se joue dans le temps (drive), pour qu'on voie la main dessiner même à la molette.
import { gsap, ScrollTrigger } from './gsap';
import { reduce, mobile, fontsReady } from './env';

type R = { x: number; y: number; w: number; h: number };
const SVGNS = 'http://www.w3.org/2000/svg';

export function initPlan(root: HTMLElement | null) {
  if (!root) return;
  const $ = <T extends Element = HTMLElement>(s: string) => root.querySelector(s) as T;
  const $$ = <T extends Element = HTMLElement>(s: string) => [...root.querySelectorAll(s)] as T[];

  const stage = $('.plan-stage'), zoom = $('.plan-zoom'), grid = $<SVGSVGElement>('.plan-grid');
  const [pzM, pzH] = $$('.pz');
  const eyebrow = $('.plan-txt > .eyebrow'), chs = $$('.plan-ch');
  const bps = $$('.plan-bp');
  const art = $('#artisans');
  const ph = art.querySelector<HTMLElement>('.art-ph')!; // la place des deux portraits dans la section artisans
  const artKids = [...art.querySelectorAll<HTMLElement>('.art-txt > *')];

  /* ---------- grille et placement (px, repère de la scène) ---------- */
  let W = 0, H = 0, c = 80, x0 = 0, y0 = 0, cols = 0, rows = 0;
  let small: R[] = [], target: R[] = [], k = 3, cell = { a: 2, b: 2 };
  const gx = (i: number) => x0 + i * c, gy = (j: number) => y0 + j * c;
  // les plans : l'origine du dessin (0, 0 = le sol, à gauche) posée sur un nœud de la grille, le plus à droite possible
  // en laissant la gouttière. right : bord droit du dessin (cm), label : légende qui le dépasse (px), top : hauteur (cm)
  const placeBp = (el: HTMLElement, row: number, unit: number, o: { right: number; label: number; top: number }, minTop: number) => {
    const vb = JSON.parse(el.dataset.vb!);
    const s = Math.min(c / unit, (gy(row) - minTop) / o.top); // px par cm ; réduit si l'écran est trop bas
    const gut = parseFloat(getComputedStyle($('.plan-txt')).paddingRight); // .wrap : var(--gutter) en px
    const col = mobile ? 1 : Math.floor((W - gut - o.right * s - o.label - x0) / c);
    el.style.left = `${gx(col) + vb.x * s}px`; el.style.top = `${gy(row) + vb.y * s}px`; el.style.width = `${vb.w * s}px`;
    const svg = el.querySelector('svg')!;
    svg.style.setProperty('--fs', `${11 / s}px`); svg.style.setProperty('--sw', `${1.2 / s}px`);
  };
  const rel = (el: Element): R => { const a = el.getBoundingClientRect(), b = root.getBoundingClientRect(); return { x: a.left - b.left, y: a.top - b.top, w: a.width, h: a.height }; };
  const measure = () => {
    W = stage.clientWidth; H = stage.clientHeight;
    c = mobile ? W / 6 : Math.max(64, W / 16);
    cols = Math.ceil(W / c) + 1; rows = Math.ceil(H / c) + 1;
    x0 = (W - Math.floor(W / c) * c) / 2; y0 = (H - Math.floor(H / c) * c) / 2;
    // lignes de la grille (une sur quatre un peu plus marquée)
    grid.replaceChildren();
    for (let i = -1; i < cols; i++) { const l = document.createElementNS(SVGNS, 'line'); const x = gx(i); l.setAttribute('x1', String(x)); l.setAttribute('x2', String(x)); l.setAttribute('y1', '0'); l.setAttribute('y2', String(H)); l.dataset.len = String(H); if (i % 4 === 0) l.classList.add('mj'); grid.append(l); }
    for (let j = -1; j < rows; j++) { const l = document.createElementNS(SVGNS, 'line'); const y = gy(j); l.setAttribute('y1', String(y)); l.setAttribute('y2', String(y)); l.setAttribute('x1', '0'); l.setAttribute('x2', String(W)); l.dataset.len = String(W); if (j % 4 === 0) l.classList.add('mj'); grid.append(l); }
    const fl = Math.floor(H / c);
    const txt = $('.plan-txt'), row = mobile ? fl - 1 : fl - 2, minTop = mobile ? txt.offsetTop + txt.offsetHeight + 16 : 100;
    placeBp(bps[0], row, mobile ? 30 : 20, { right: 114, label: 0, top: 101 }, minTop);
    placeBp(bps[1], row, mobile ? 20 : 15, { right: 75, label: 50, top: 61 }, minTop);
    // le zoom : chaque portrait occupe exactement une case (Michel, puis Harmonie une case plus bas et à droite) ;
    // agrandie, la grille pose ces deux cases sur la place .art-ph de la section artisans (deux carrés en quinconce)
    zoom.style.transform = 'none';
    cell = mobile ? { a: 1, b: Math.floor(H / c) - 4 } : { a: 2, b: Math.floor(H / c / 2) - 1 };
    small = [0, 1].map((i) => ({ x: gx(cell.a + i), y: gy(cell.b + i), w: c, h: c }));
    const P = rel(ph), T = P.w / 2;
    target = [{ x: P.x, y: P.y, w: T, h: T }, { x: P.x + T, y: P.y + T, w: T, h: T }];
    k = T / c;
    [pzM, pzH].forEach((el, i) => { el.style.left = `${small[i].x}px`; el.style.top = `${small[i].y}px`; el.style.width = el.style.height = `${c}px`; });
  };

  const z = { v: 0 }; // avancée du zoom
  const applyZoom = () => {
    const s = Math.pow(k, z.v);
    const c0 = { x: small[0].x + small[0].w / 2, y: small[0].y + small[0].h / 2 };
    const c1 = { x: target[0].x + target[0].w / 2, y: target[0].y + target[0].h / 2 };
    const e = (s - 1) / (k - 1); // le centre suit l'échelle : il arrive pile quand l'échelle arrive
    const cx = c0.x + (c1.x - c0.x) * e, cy = c0.y + (c1.y - c0.y) * e;
    zoom.style.transform = `translate(${cx - s * c0.x}px, ${cy - s * c0.y}px) scale(${s})`;
  };
  // mouvement réduit : pas de pin, l'état final (portraits en place, grille et plans masqués)
  if (reduce) {
    root.classList.add('is-static');
    const fit = () => { measure(); z.v = 1; applyZoom(); gsap.set([pzM, pzH], { opacity: 1 }); };
    fontsReady.then(fit); addEventListener('resize', fit);
    return;
  }

  /* ---------- le tracé des plans, dans le temps ---------- */
  // un trait après l'autre, avec un léger recouvrement : la structure, les détails (sangles, coutures), puis les cotes
  // (le trait, ses deux repères, la valeur). autoRound: false est indispensable : GSAP arrondit les px à l'entier, et
  // avec pathLength = 1 le décalage sauterait de 1 à 0 (le trait apparaîtrait d'un bloc).
  const drawing = (b: HTMLElement) => {
    const t = gsap.timeline({ paused: true }), q = (s: string) => [...b.querySelectorAll<SVGGeometryElement>(s)];
    const line = (el: Element, dur: number, at: number) => t.fromTo(el, { strokeDashoffset: 1.05, autoRound: false }, { strokeDashoffset: 0, duration: dur, ease: 'power2.inOut', autoRound: false }, at);
    const show = (el: Element | Element[], at: number) => t.fromTo(el, { opacity: 0 }, { opacity: 1, duration: 0.35, stagger: 0.12 }, at);
    let at = 0;
    q('svg > .bp-l:not(.bp-f)').forEach((el) => { const d = 0.3 + 0.045 * Math.sqrt(el.getTotalLength()); line(el, d, at); at += d * 0.3; });
    show(q('.bp-v'), at);
    q('svg > .bp-f').forEach((el) => { const d = 0.2 + 0.04 * Math.sqrt(el.getTotalLength()); line(el, d, at); at += d * 0.16; });
    at += 0.15;
    q('.bp-dim').forEach((g) => {
      const [l, r1, r2] = g.querySelectorAll('.bp-l');
      line(l, 0.6, at); line(r1, 0.2, at + 0.45); line(r2, 0.2, at + 0.55); show(g.querySelector('text')!, at + 0.65);
      at += 0.4;
    });
    show(b.querySelector('figcaption')!, at + 0.3);
    return t;
  };

  /* ---------- pin et timeline ---------- */
  // temps de la timeline : 1 = 600 % d'écran (520 % sur mobile) ; les deux chapitres des plans sont allongés, la suite
  // (portraits, zoom, artisans) garde ses distances de scroll
  const EXT = 0.26, TOTAL = 1 + EXT;
  const PLANS = [{ el: bps[0], from: 0.11, to: 0.51, sec: 4 }, { el: bps[1], from: 0.55, to: 0.89, sec: 3.2 }].map((o) => ({ ...o, d: 0, t: drawing(o.el) }));
  // avance un tracé (d : 0 → 1) : il se joue pendant son chapitre, jamais plus lent que le scroll ; passé le chapitre il
  // finit en accéléré, avant le chapitre il se rembobine (ou s'efface d'un coup une fois invisible)
  const drive = (time: number, dt: number) => PLANS.forEach((p) => {
    let d = p.d;
    if (time <= p.from - 0.02) d = 0;
    else if (time < p.from) d -= dt / p.sec * 5;
    else {
      const min = Math.min(1, (time - p.from) / ((p.to - p.from) * 0.9));
      d = Math.max(d + dt / p.sec, d + (min - d) * (1 - Math.exp(-dt * (min < 1 ? 5 : 12))));
    }
    d = Math.min(1, Math.max(0, d));
    if (d !== p.d) { p.d = d; p.t.progress(d); }
  });
  let target_p = 0, cur = 0;
  ScrollTrigger.create({ trigger: root, pin: true, start: 'top top', end: `+=${(mobile ? 520 : 600) * TOTAL}%`, anticipatePin: 1, onUpdate: (s) => (target_p = s.progress) });
  let tl: gsap.core.Timeline;
  const iv = { immediateRender: false };
  const build = () => {
    const p = tl ? tl.progress() : 0; tl?.kill();
    measure();
    const lines = [...grid.querySelectorAll('line')];
    // le plan lui-même se trace dans drive() ; ici, son cadre paraît juste avant le chapitre et s'efface avec le texte
    const frame = (o: { el: HTMLElement; from: number }) => tl.fromTo(o.el, { opacity: 0 }, { opacity: 1, duration: 0.02, ...iv }, o.from - 0.02);
    const chK = chs.map((ch) => [...ch.children]);
    gsap.set([pzM, pzH], { opacity: 0, clipPath: 'none' }); // repart de zéro (build est rejoué au resize)
    tl = gsap.timeline({ paused: true });
    // 1 · la grille se dessine
    lines.forEach((l) => { l.style.strokeDasharray = `${l.dataset.len}`; });
    tl.fromTo(lines, { opacity: 1, strokeDashoffset: (_: number, l: Element) => +(l as HTMLElement).dataset.len! }, { opacity: 1, strokeDashoffset: 0, duration: 0.08, stagger: { each: 0.1 / lines.length, from: 'start' }, ease: 'power2.out', ...iv }, 0)
    // 2 · Michel + la chaise
      .fromTo(eyebrow, { opacity: 0, filter: 'blur(8px)', y: 16 }, { opacity: 1, filter: 'blur(0px)', y: 0, duration: 0.04, ...iv }, 0.08)
      .fromTo(chK[0], { opacity: 0, filter: 'blur(10px)', y: 26 }, { opacity: 1, filter: 'blur(0px)', y: 0, duration: 0.05, stagger: 0.015, ease: 'power2.out', ...iv }, 0.1);
    frame(PLANS[0]);
    tl.to([...chK[0], bps[0]], { opacity: 0, filter: 'blur(10px)', y: -20, duration: 0.03, ease: 'power1.in' }, PLANS[0].to)
    // 3 · Harmonie + le sac
      .fromTo(chK[1], { opacity: 0, filter: 'blur(10px)', y: 26 }, { opacity: 1, filter: 'blur(0px)', y: 0, duration: 0.05, stagger: 0.015, ease: 'power2.out', ...iv }, PLANS[0].to + 0.03);
    frame(PLANS[1]);
    tl.to([eyebrow, ...chK[1], bps[1]], { opacity: 0, filter: 'blur(10px)', y: -20, duration: 0.03, ease: 'power1.in' }, PLANS[1].to)
    // 4 · les portraits dans leurs cases, puis le zoom ; la grille s'efface. L'opacité est dans les deux états : posée
    // au seul départ, GSAP l'annule en remontant et ne la remet jamais (portraits absents au second passage)
      .fromTo([pzM, pzH], { opacity: 1, clipPath: 'inset(100% 0 0 0)' }, { opacity: 1, clipPath: 'inset(0% 0 0 0)', duration: 0.06, stagger: 0.025, ease: 'power3.out', ...iv }, 0.64 + EXT)
      .fromTo(z, { v: 0 }, { v: 1, duration: 0.2, ease: 'power2.inOut', onUpdate: applyZoom, ...iv }, 0.72 + EXT)
      .fromTo(grid, { opacity: 1 }, { opacity: 0, duration: 0.14, ease: 'power1.in', ...iv }, 0.76 + EXT)
    // 5 · le texte des artisans arrive à droite des portraits
      .fromTo(artKids, { opacity: 0, filter: 'blur(10px)', y: 24 }, { opacity: 1, filter: 'blur(0px)', y: 0, duration: 0.05, stagger: 0.01, ease: 'power2.out', ...iv }, 0.9 + EXT)
      .set({}, {}, TOTAL);
    tl.progress(p);
  };
  gsap.set(artKids, { opacity: 0 });
  fontsReady.then(() => {
    build();
    addEventListener('resize', build);
    gsap.ticker.add((_t, ms) => {
      cur += (target_p - cur) * 0.12; if (Math.abs(target_p - cur) < 1e-4) cur = target_p;
      if (tl.progress() !== cur) tl.progress(cur);
      drive(cur * TOTAL, Math.min(ms, 100) / 1000);
      const on = cur * TOTAL > 0.95 + EXT ? 'auto' : 'none'; if (art.style.pointerEvents !== on) art.style.pointerEvents = on;
    });
  });
  // inspection : setP(p) place le scroll, PLANS[i].d donne l'avancée d'un tracé
  if (new URLSearchParams(location.search).has('debug')) (window as any).__plan = { PLANS, setP: (p: number) => { target_p = cur = p; }, get tl() { return tl; } };
}
