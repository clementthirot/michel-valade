// Le plan de l'accueil (components/Plan.astro) : quadrillage, plans de la chaise et du sac, puis zoom sur les
// portraits jusqu'à l'espace des artisans. Section épinglée, pilotée par le scroll (progression 0 → 1).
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
  // les plans : l'origine du dessin (0, 0 = le sol, à gauche) posée sur un nœud de la grille
  const placeBp = (el: HTMLElement, col: number, row: number, unit: number) => {
    const vb = JSON.parse(el.dataset.vb!), s = c / unit; // px par cm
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
    if (mobile) { placeBp(bps[0], 1.3, fl - 1, 30); placeBp(bps[1], 0.9, fl - 1, 20); }
    else { const R0 = Math.floor(W / c / 2) + 1; placeBp(bps[0], R0 + 0.9, fl - 2, 20); placeBp(bps[1], R0 + 1, fl - 2, 15); }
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

  /* ---------- pin et timeline ---------- */
  let target_p = 0, cur = 0;
  ScrollTrigger.create({ trigger: root, pin: true, start: 'top top', end: mobile ? '+=520%' : '+=600%', anticipatePin: 1, onUpdate: (s) => (target_p = s.progress) });
  let tl: gsap.core.Timeline;
  const iv = { immediateRender: false };
  const build = () => {
    const p = tl ? tl.progress() : 0; tl?.kill();
    measure();
    const lines = [...grid.querySelectorAll('line')];
    // un plan se trace en trois passes, trait après trait : la structure, les détails (sangles, coutures), puis les
    // cotes ; les légendes (vues, cotes) apparaissent après leur trait
    const parts = (b: HTMLElement) => ({
      main: [...b.querySelectorAll('.bp-l:not(.bp-f)')], fine: [...b.querySelectorAll('.bp-f:not(.bp-d)')],
      dims: [...b.querySelectorAll('.bp-d')], txt: [...b.querySelectorAll('.bp-t, figcaption')],
    });
    const draw = (b: HTMLElement, at: number, span: number) => {
      const q = parts(b), seq = (els: Element[], t0: number, len: number) => {
        if (!els.length) return;
        const each = Math.min(len * 0.45, len / Math.max(1, els.length) * 2.2);
        tl.fromTo(els, { strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: each, stagger: (len - each) / Math.max(1, els.length - 1), ease: 'power1.inOut', ...iv }, t0);
      };
      tl.set(b, { opacity: 1, filter: 'blur(0px)', y: 0 }, at);
      seq(q.main, at, span * 0.5);
      seq(q.fine, at + span * 0.38, span * 0.3);
      seq(q.dims, at + span * 0.62, span * 0.22);
      tl.fromTo(q.txt, { opacity: 0, y: 4 }, { opacity: 1, y: 0, duration: span * 0.1, stagger: span * 0.18 / q.txt.length, ...iv }, at + span * 0.7);
    };
    const chK = chs.map((ch) => [...ch.children]);
    tl = gsap.timeline({ paused: true });
    // 1 · la grille se dessine
    lines.forEach((l) => { l.style.strokeDasharray = `${l.dataset.len}`; });
    tl.fromTo(lines, { opacity: 1, strokeDashoffset: (_: number, l: Element) => +(l as HTMLElement).dataset.len! }, { opacity: 1, strokeDashoffset: 0, duration: 0.08, stagger: { each: 0.1 / lines.length, from: 'start' }, ease: 'power2.out', ...iv }, 0)
    // 2 · Michel + la chaise
      .fromTo(eyebrow, { opacity: 0, filter: 'blur(8px)', y: 16 }, { opacity: 1, filter: 'blur(0px)', y: 0, duration: 0.04, ...iv }, 0.08)
      .fromTo(chK[0], { opacity: 0, filter: 'blur(10px)', y: 26 }, { opacity: 1, filter: 'blur(0px)', y: 0, duration: 0.05, stagger: 0.015, ease: 'power2.out', ...iv }, 0.1);
    draw(bps[0], 0.11, 0.24);
    tl.to([...chK[0], bps[0]], { opacity: 0, filter: 'blur(10px)', y: -20, duration: 0.03, ease: 'power1.in' }, 0.37)
    // 3 · Harmonie + le sac
      .fromTo(chK[1], { opacity: 0, filter: 'blur(10px)', y: 26 }, { opacity: 1, filter: 'blur(0px)', y: 0, duration: 0.05, stagger: 0.015, ease: 'power2.out', ...iv }, 0.4);
    draw(bps[1], 0.41, 0.2);
    tl.to([eyebrow, ...chK[1], bps[1]], { opacity: 0, filter: 'blur(10px)', y: -20, duration: 0.03, ease: 'power1.in' }, 0.63)
    // 4 · les portraits dans leurs cases, puis le zoom ; la grille s'efface
      .fromTo([pzM, pzH], { opacity: 1, clipPath: 'inset(100% 0 0 0)' }, { clipPath: 'inset(0% 0 0 0)', duration: 0.06, stagger: 0.025, ease: 'power3.out', ...iv }, 0.64)
      .fromTo(z, { v: 0 }, { v: 1, duration: 0.2, ease: 'power2.inOut', onUpdate: applyZoom, ...iv }, 0.72)
      .fromTo(grid, { opacity: 1 }, { opacity: 0, duration: 0.14, ease: 'power1.in', ...iv }, 0.76)
    // 5 · le texte des artisans arrive à droite des portraits
      .fromTo(artKids, { opacity: 0, filter: 'blur(10px)', y: 24 }, { opacity: 1, filter: 'blur(0px)', y: 0, duration: 0.05, stagger: 0.01, ease: 'power2.out', ...iv }, 0.9)
      .set({}, {}, 1);
    tl.progress(p);
  };
  gsap.set(artKids, { opacity: 0 });
  fontsReady.then(() => {
    build();
    addEventListener('resize', build);
    gsap.ticker.add(() => {
      cur += (target_p - cur) * 0.12; if (Math.abs(target_p - cur) < 1e-4) cur = target_p;
      if (tl.progress() !== cur) tl.progress(cur);
      const on = cur > 0.95 ? 'auto' : 'none'; if (art.style.pointerEvents !== on) art.style.pointerEvents = on;
    });
  });
  if (new URLSearchParams(location.search).has('debug')) (window as any).__plan = { setP: (p: number) => { target_p = cur = p; }, get tl() { return tl; } };
}
