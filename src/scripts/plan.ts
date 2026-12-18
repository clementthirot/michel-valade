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
  if (reduce) { root.classList.add('is-static'); return; }

  const stage = $('.plan-stage'), zoom = $('.plan-zoom'), grid = $<SVGSVGElement>('.plan-grid');
  const [pzM, pzH] = $$('.pz');
  const eyebrow = $('.plan-txt > .eyebrow'), chs = $$('.plan-ch');
  const bps = $$('.plan-bp');
  const art = $('#artisans');
  const arches = [...art.querySelectorAll<HTMLElement>('.arch')];
  const artKids = [...art.querySelectorAll<HTMLElement>('.art-txt > *')];
  const figs = [...art.querySelectorAll<HTMLElement>('.arches figure')];

  /* ---------- grille et placement (px, repère de la scène) ---------- */
  let W = 0, H = 0, c = 80, x0 = 0, y0 = 0, cols = 0, rows = 0;
  let small: R[] = [], target: R[] = [], k = 3;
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
    if (mobile) { placeBp(bps[0], 1.3, fl - 1, 30); placeBp(bps[1], 0.8, fl - 1, 20); }
    else { const R0 = Math.floor(W / c / 2) + 1; placeBp(bps[0], R0 + 0.9, fl - 2, 20); placeBp(bps[1], R0 + 1, fl - 2, 14); }
    // le zoom : les portraits (petits, dans la grille) deviennent les arches de la section artisans
    gsap.set(zoom, { x: 0, y: 0, scale: 1 });
    target = arches.map(rel);
    const sw = c; k = target[0].w / sw;
    const base = mobile ? { x: gx(1), y: gy(Math.floor(H / c) - 4) } : { x: gx(2), y: gy(2) };
    small = target.map((t) => ({ x: base.x + (t.x - target[0].x) / k, y: base.y + (t.y - target[0].y) / k, w: t.w / k, h: t.h / k }));
    [pzM, pzH].forEach((el, i) => gsap.set(el, { x: small[i].x, y: small[i].y, width: small[i].w, height: small[i].h }));
  };

  /* ---------- pin et timeline ---------- */
  let target_p = 0, cur = 0;
  ScrollTrigger.create({ trigger: root, pin: true, start: 'top top', end: mobile ? '+=420%' : '+=460%', anticipatePin: 1, onUpdate: (s) => (target_p = s.progress) });
  const z = { v: 0 }; // avancée du zoom
  const applyZoom = () => {
    const s = Math.pow(k, z.v);
    const c0 = { x: small[0].x + small[0].w / 2, y: small[0].y + small[0].h / 2 };
    const c1 = { x: target[0].x + target[0].w / 2, y: target[0].y + target[0].h / 2 };
    const e = (s - 1) / (k - 1); // le centre suit l'échelle : il arrive pile quand l'échelle arrive
    const cx = c0.x + (c1.x - c0.x) * e, cy = c0.y + (c1.y - c0.y) * e;
    zoom.style.transform = `translate(${cx - s * c0.x}px, ${cy - s * c0.y}px) scale(${s})`;
    const r = (small[0].w / 2) * z.v; // les cases deviennent des arches
    [pzM, pzH].forEach((el) => (el.style.borderRadius = `${r}px ${r}px 0 0`));
  };
  let tl: gsap.core.Timeline;
  const iv = { immediateRender: false };
  const build = () => {
    const p = tl ? tl.progress() : 0; tl?.kill();
    measure();
    const lines = [...grid.querySelectorAll('line')];
    const [chairL, bagL] = bps.map((b) => [...b.querySelectorAll('.bp-l')]);
    const [chairT, bagT] = bps.map((b) => [...b.querySelectorAll('.bp-t, figcaption')]);
    const chK = chs.map((ch) => [...ch.children]);
    tl = gsap.timeline({ paused: true });
    // 1 · la grille se dessine
    lines.forEach((l) => { l.style.strokeDasharray = `${l.dataset.len}`; });
    tl.fromTo(lines, { opacity: 1, strokeDashoffset: (_: number, l: Element) => +(l as HTMLElement).dataset.len! }, { opacity: 1, strokeDashoffset: 0, duration: 0.08, stagger: { each: 0.1 / lines.length, from: 'start' }, ease: 'power2.out', ...iv }, 0)
    // 2 · Michel + la chaise
      .fromTo(eyebrow, { opacity: 0, filter: 'blur(8px)', y: 16 }, { opacity: 1, filter: 'blur(0px)', y: 0, duration: 0.04, ...iv }, 0.08)
      .fromTo(chK[0], { opacity: 0, filter: 'blur(10px)', y: 26 }, { opacity: 1, filter: 'blur(0px)', y: 0, duration: 0.05, stagger: 0.015, ease: 'power2.out', ...iv }, 0.1)
      .set(bps[0], { opacity: 1 }, 0.12)
      .fromTo(chairL, { strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: 0.08, stagger: 0.1 / chairL.length, ease: 'power1.inOut', ...iv }, 0.12)
      .fromTo(chairT, { opacity: 0 }, { opacity: 1, duration: 0.03, stagger: 0.005, ...iv }, 0.26)
      .to([...chK[0], bps[0]], { opacity: 0, filter: 'blur(10px)', y: -20, duration: 0.04, ease: 'power1.in' }, 0.36)
    // 3 · Harmonie + le sac
      .fromTo(chK[1], { opacity: 0, filter: 'blur(10px)', y: 26 }, { opacity: 1, filter: 'blur(0px)', y: 0, duration: 0.05, stagger: 0.015, ease: 'power2.out', ...iv }, 0.4)
      .set(bps[1], { opacity: 1 }, 0.41)
      .fromTo(bagL, { strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: 0.08, stagger: 0.08 / bagL.length, ease: 'power1.inOut', ...iv }, 0.41)
      .fromTo(bagT, { opacity: 0 }, { opacity: 1, duration: 0.03, stagger: 0.005, ...iv }, 0.53)
      .to([eyebrow, ...chK[1], bps[1]], { opacity: 0, filter: 'blur(10px)', y: -20, duration: 0.04, ease: 'power1.in' }, 0.6)
    // 4 · les portraits dans leurs cases, puis le zoom ; la grille s'efface
      .fromTo([pzM, pzH], { opacity: 1, clipPath: 'inset(100% 0 0 0)' }, { clipPath: 'inset(0% 0 0 0)', duration: 0.06, stagger: 0.025, ease: 'power3.out', ...iv }, 0.64)
      .fromTo(z, { v: 0 }, { v: 1, duration: 0.2, ease: 'power2.inOut', onUpdate: applyZoom, ...iv }, 0.72)
      .fromTo(grid, { opacity: 1 }, { opacity: 0, duration: 0.12, ease: 'power1.in', ...iv }, 0.74)
    // 5 · relais : les vraies arches, le texte des artisans
      .fromTo(figs, { opacity: 0 }, { opacity: 1, duration: 0.01, ...iv }, 0.92)
      .fromTo(zoom, { opacity: 1 }, { opacity: 0, duration: 0.02, ...iv }, 0.93)
      .fromTo(artKids, { opacity: 0, filter: 'blur(10px)', y: 24 }, { opacity: 1, filter: 'blur(0px)', y: 0, duration: 0.05, stagger: 0.01, ease: 'power2.out', ...iv }, 0.93)
      .set({}, {}, 1);
    tl.progress(p);
  };
  gsap.set([...figs, ...artKids], { opacity: 0 });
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
