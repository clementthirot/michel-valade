// Le récit de l'accueil : trois temps épinglés au scroll, dessinés dans un canvas 2D.
//   I   Michel, le trait : le profil d'Aplomb se trace comme sur une planche, puis devient de l'acier poli
//       (le reflet suit le pointeur).
//   II  Harmonie, la peau : une peau de cuir, forme organique qui respire et se déforme vers le pointeur ;
//       le trait de coupe s'y dessine, les sangles s'en détachent.
//   III Ensemble, la pièce : vue de dessus de l'assise, le cadre d'acier puis les sangles tressées une à une
//       (dessus, dessous) ; la photo de l'assise prend le relais.
// Markup : Recit.astro. Mouvement réduit : pas de pin, état final et textes empilés.
import { gsap, ScrollTrigger } from './gsap';
import { reduce, mobile, coarse } from './env';
import { u } from '../lib/url';

const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const seg = (p: number, a: number, b: number) => clamp((p - a) / (b - a));
const ease = (x: number) => 1 - Math.pow(1 - x, 3);
const inOut = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);

// Découpage du scroll (0 → 1) en trois chapitres.
const CH = [[0, 0.34], [0.34, 0.66], [0.66, 1]] as const;

// Profil d'Aplomb en cm (x : de l'avant vers l'arrière, y : vers le haut). Cotes provisoires 45 × 85 × 45.
const PROFILE: [number, number][][] = [
  [[0, 0], [0, 45]],                 // pied avant
  [[0, 45], [42.7, 45]],             // longeron d'assise
  [[39, 0], [46, 85]],               // pied arrière et montant du dossier, d'un seul trait
  [[0, 6], [39.5, 6]],               // entretoise basse
  [[43.6, 66], [46, 85]],            // le dossier (doublé)
];
const LEATHER = '#5a3320';

export function initRecit(root: HTMLElement) {
  const canvas = root.querySelector<HTMLCanvasElement>('.recit-canvas')!;
  const ctx = canvas.getContext('2d')!;
  const chapters = [...root.querySelectorAll<HTMLElement>('.recit-ch')];
  const steps = [...root.querySelectorAll<HTMLElement>('.recit-step')];
  const bar = root.querySelector<HTMLElement>('.recit-bar i');
  const photo = root.querySelector<HTMLElement>('.recit-photo');
  const note = root.querySelector<HTMLElement>('.recit-note');

  // relief du cuir : la carte de normales du site, convertie une fois en niveaux de gris éclairés de biais
  let grain: CanvasPattern | null = null;
  const img = new Image();
  img.src = u('/textures/grain-pleine-fleur-512.webp');
  img.onload = () => {
    const o = document.createElement('canvas'); o.width = o.height = 512;
    const g = o.getContext('2d')!; g.drawImage(img, 0, 0);
    const d = g.getImageData(0, 0, 512, 512); const a = d.data;
    for (let i = 0; i < a.length; i += 4) {
      const nx = a[i] / 255 - 0.5, ny = a[i + 1] / 255 - 0.5, det = a[i + 2] / 255 - 0.5;
      const v = clamp(0.5 + (nx * 0.9 - ny * 0.9) * 1.6 + det * 0.35);
      a[i] = a[i + 1] = a[i + 2] = v * 255; a[i + 3] = 255;
    }
    g.putImageData(d, 0, 0);
    grain = ctx.createPattern(o, 'repeat');
    draw();
  };

  let W = 0, H = 0, dpr = 1;
  const resize = () => {
    dpr = Math.min(devicePixelRatio || 1, coarse ? 1.5 : 2);
    W = canvas.clientWidth; H = canvas.clientHeight;
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    draw();
  };

  // pointeur (lissé) ; sans souris, la lumière glisse avec le scroll
  const ptr = { x: 0.62, y: 0.3, tx: 0.62, ty: 0.3, on: 0 };
  root.addEventListener('pointermove', (e) => {
    const r = canvas.getBoundingClientRect();
    ptr.tx = (e.clientX - r.left) / r.width; ptr.ty = (e.clientY - r.top) / r.height; ptr.on = 1;
  });
  root.addEventListener('pointerleave', () => (ptr.on = 0));

  let target = reduce ? 1 : 0, p = target, time = 0;

  /* ---------- dessin ---------- */
  // une boîte carrée centrée, en unités 0..100
  const box = () => { const s = Math.min(W, H); return { s: s / 100, ox: (W - s) / 2, oy: (H - s) / 2 }; };

  const steel = () => {
    // dégradé d'acier poli dont le point de lumière suit le pointeur
    const lx = ptr.x * W * dpr, ly = ptr.y * H * dpr, k = Math.max(W, H) * dpr * 0.42;
    const g = ctx.createLinearGradient(lx - k, ly - k * 0.6, lx + k, ly + k * 0.6);
    g.addColorStop(0, '#5f6368'); g.addColorStop(0.42, '#b9bdc1'); g.addColorStop(0.5, '#fbfbfa');
    g.addColorStop(0.58, '#a9adb2'); g.addColorStop(1, '#55595e');
    return g;
  };

  const leatherFill = (alpha = 1, base = LEATHER) => {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = base; ctx.fill();
    if (grain) {
      ctx.globalCompositeOperation = 'overlay'; ctx.globalAlpha = alpha * 0.55;
      const m = new DOMMatrix().scaleSelf(0.42 * dpr, 0.42 * dpr);
      grain.setTransform(m); ctx.fillStyle = grain; ctx.fill();
    }
    // lumière douce qui suit le pointeur
    ctx.globalCompositeOperation = 'soft-light'; ctx.globalAlpha = alpha;
    const r = ctx.createRadialGradient(ptr.x * W * dpr, ptr.y * H * dpr, 0, ptr.x * W * dpr, ptr.y * H * dpr, Math.max(W, H) * dpr * 0.55);
    r.addColorStop(0, 'rgba(255,236,214,.95)'); r.addColorStop(1, 'rgba(0,0,0,.55)');
    ctx.fillStyle = r; ctx.fill();
    ctx.restore();
  };

  function chapterOne(t: number, fade: number) {
    if (fade <= 0) return;
    const { s, ox, oy } = box();
    const sc = s * 0.98; // 1 cm ≈ 0,98 unité
    const X = (x: number) => (ox + (50 + (x - 23) * sc / s) * s) * dpr;
    const Y = (y: number) => (oy + (93 - y * sc / s) * s) * dpr;
    ctx.save(); ctx.globalAlpha = fade;
    // planche : grille de 10 cm et ligne de sol
    const gridA = seg(t, 0, 0.15) * (1 - seg(t, 0.55, 0.85));
    if (gridA > 0) {
      ctx.strokeStyle = `rgba(20,20,20,${0.08 * gridA})`; ctx.lineWidth = dpr;
      ctx.beginPath();
      for (let x = -20; x <= 70; x += 10) { ctx.moveTo(X(x), Y(-4)); ctx.lineTo(X(x), Y(92)); }
      for (let y = 0; y <= 90; y += 10) { ctx.moveTo(X(-20), Y(y)); ctx.lineTo(X(70), Y(y)); }
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(20,20,20,.35)'; ctx.lineWidth = dpr;
    ctx.beginPath(); ctx.moveTo(X(-24), Y(0)); ctx.lineTo(X(24 + 46 * seg(t, 0, 0.12)), Y(0)); ctx.stroke();

    // le trait se dessine (0 → 0,5), puis s'épaissit en barre d'acier (0,5 → 0,8)
    const draw = ease(seg(t, 0.04, 0.5));
    const solid = inOut(seg(t, 0.48, 0.8));
    const lens = PROFILE.map(([[a, b], [c, d]]) => Math.hypot(c - a, d - b));
    const total = lens.reduce((x, y) => x + y, 0);
    let left = draw * total;
    ctx.lineCap = 'square';
    PROFILE.forEach(([[a, b], [c, d]], i) => {
      if (left <= 0) return;
      const k = Math.min(1, left / lens[i]); left -= lens[i];
      const ex = a + (c - a) * k, ey = b + (d - b) * k;
      // trait d'encre
      ctx.strokeStyle = `rgba(20,20,20,${0.85 * (1 - solid)})`; ctx.lineWidth = 1.2 * dpr;
      ctx.beginPath(); ctx.moveTo(X(a), Y(b)); ctx.lineTo(X(ex), Y(ey)); ctx.stroke();
      if (solid > 0) {
        ctx.strokeStyle = steel(); ctx.globalAlpha = fade * solid;
        ctx.lineWidth = 1.6 * s * dpr * (i === 4 ? 0.7 : 1);
        ctx.beginPath(); ctx.moveTo(X(a), Y(b)); ctx.lineTo(X(ex), Y(ey)); ctx.stroke();
        ctx.globalAlpha = fade;
      }
      // la plume, au bout du trait
      if (k < 1 && draw < 1) { ctx.fillStyle = '#141414'; ctx.beginPath(); ctx.arc(X(ex), Y(ey), 2.6 * dpr, 0, 7); ctx.fill(); }
    });
    // cotes
    const cote = seg(t, 0.3, 0.45) * (1 - seg(t, 0.75, 0.95));
    if (cote > 0) {
      ctx.fillStyle = `rgba(20,20,20,${0.6 * cote})`; ctx.font = `${10 * dpr}px "Geist Mono", monospace`;
      ctx.textAlign = 'left'; ctx.fillText('H 85', X(50), Y(84)); ctx.fillText('ASSISE 45', X(-21), Y(47.5)); ctx.fillText('P 45', X(18), Y(-6));
    }
    ctx.restore();
  }

  // la peau : un contour organique (somme d'harmoniques qui respirent), attiré par le pointeur
  function hidePath(cx: number, cy: number, R: number, t: number, grow: number) {
    const n = 140; const pa = Math.atan2(ptr.y * H * dpr - cy, ptr.x * W * dpr - cx);
    ctx.beginPath();
    for (let i = 0; i <= n; i++) {
      const a = (i / n) * Math.PI * 2;
      let r = 1 + 0.1 * Math.sin(2 * a + 0.6 + t * 0.4) + 0.07 * Math.sin(3 * a - 1.1 + t * 0.55)
        + 0.05 * Math.sin(5 * a + 2 + t * 0.7) + 0.025 * Math.sin(9 * a + t);
      // quatre « pattes » de la peau, comme une peau tannée posée à plat
      r += 0.09 * Math.pow(Math.abs(Math.cos(2 * (a - 0.78))), 6);
      let da = Math.abs(((a - pa + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
      r += 0.08 * ptr.on * Math.exp(-(da * da) / 0.25);
      const rr = R * r * grow;
      const x = cx + Math.cos(a) * rr * 1.12, y = cy + Math.sin(a) * rr * 0.92;
      i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
    }
    ctx.closePath();
  }

  function chapterTwo(t: number, fade: number) {
    if (fade <= 0) return;
    const { s, ox, oy } = box();
    const cx = (ox + 50 * s) * dpr, cy = (oy + 52 * s) * dpr, R = 30 * s * dpr;
    const grow = inOut(seg(t, 0, 0.35));
    ctx.save(); ctx.globalAlpha = fade;
    // ombre portée très douce
    ctx.save(); hidePath(cx + 6 * dpr, cy + 14 * dpr, R, time, grow * 0.98);
    ctx.filter = `blur(${18 * dpr}px)`; ctx.fillStyle = 'rgba(40,30,20,.18)'; ctx.fill(); ctx.restore();
    hidePath(cx, cy, R, time, grow);
    leatherFill(fade);
    // trait de coupe : six sangles tracées à la craie
    const cut = seg(t, 0.4, 0.7), lift = inOut(seg(t, 0.72, 1));
    if (cut > 0) {
      ctx.save(); hidePath(cx, cy, R, time, grow); ctx.clip();
      ctx.setLineDash([5 * dpr, 5 * dpr]); ctx.lineWidth = 1 * dpr; ctx.strokeStyle = `rgba(245,236,224,${0.8 * (1 - lift)})`;
      for (let i = 0; i < 6; i++) {
        const y = cy + (i - 2.5) * R * 0.26, k = clamp(cut * 6 - i);
        ctx.beginPath(); ctx.moveTo(cx - R * 1.3, y - R * 0.11); ctx.lineTo(cx - R * 1.3 + R * 2.6 * k, y - R * 0.11 + 0); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(cx - R * 1.3, y + R * 0.11); ctx.lineTo(cx - R * 1.3 + R * 2.6 * k, y + R * 0.11); ctx.stroke();
      }
      ctx.restore();
    }
    // les sangles se détachent et glissent vers la droite
    if (lift > 0) {
      for (let i = 0; i < 6; i++) {
        const y = cy + (i - 2.5) * R * 0.26, dx = lift * (R * 0.12 + i * R * 0.03), dy = -lift * R * 0.05 * (i - 2.5);
        ctx.save();
        ctx.beginPath(); ctx.rect(cx - R * 1.1 + dx, y - R * 0.11 + dy, R * 2.2, R * 0.22);
        ctx.shadowColor = 'rgba(30,20,10,.25)'; ctx.shadowBlur = 12 * dpr * lift; ctx.shadowOffsetY = 6 * dpr * lift;
        ctx.fillStyle = LEATHER; ctx.fill(); ctx.shadowColor = 'transparent';
        leatherFill(1);
        ctx.restore();
      }
    }
    ctx.restore();
  }

  function chapterThree(t: number, fade: number) {
    if (fade <= 0) return;
    const { s, ox, oy } = box();
    const L = (ox + 16 * s) * dpr, T = (oy + 16 * s) * dpr, S = 68 * s * dpr; // le cadre d'assise, vu de dessus
    const N = 6, w = S / N, sw = w * 0.9;
    ctx.save(); ctx.globalAlpha = fade;
    // le cadre d'acier se trace
    const fr = ease(seg(t, 0, 0.22));
    ctx.lineCap = 'square'; ctx.lineWidth = 2.2 * s * dpr;
    ctx.strokeStyle = steel();
    ctx.beginPath();
    const per = 4 * S, len = fr * per;
    const corners: [number, number][] = [[L, T], [L + S, T], [L + S, T + S], [L, T + S], [L, T]];
    let rest = len; ctx.moveTo(L, T);
    for (let i = 1; i < 5 && rest > 0; i++) {
      const [ax, ay] = corners[i - 1], [bx, by] = corners[i], k = Math.min(1, rest / S); rest -= S;
      ctx.lineTo(ax + (bx - ax) * k, ay + (by - ay) * k);
    }
    ctx.stroke();

    // sangles horizontales (chaîne), puis verticales (trame) qui passent dessus, dessous
    const strap = (x: number, y: number, ww: number, hh: number, base = LEATHER) => {
      ctx.save(); ctx.beginPath(); ctx.rect(x, y, ww, hh);
      ctx.shadowColor = 'rgba(25,15,8,.35)'; ctx.shadowBlur = 6 * dpr; ctx.shadowOffsetY = 2 * dpr;
      ctx.fillStyle = base; ctx.fill(); ctx.shadowColor = 'transparent';
      leatherFill(1, base);
      ctx.strokeStyle = 'rgba(0,0,0,.18)'; ctx.lineWidth = dpr; ctx.stroke();
      ctx.restore();
    };
    const ov = w * 0.14; // débord replié sur le cadre
    const hK = (i: number) => ease(seg(t, 0.2 + i * 0.045, 0.36 + i * 0.045));
    const vK = (j: number) => ease(seg(t, 0.46 + j * 0.045, 0.62 + j * 0.045));
    for (let i = 0; i < N; i++) {
      const k = hK(i); if (!k) continue;
      const y = T + i * w + (w - sw) / 2;
      strap(L - ov - (1 - k) * S * 0.6, y, (S + ov * 2) * k, sw);
    }
    for (let j = 0; j < N; j++) {
      const k = vK(j); if (!k) continue;
      const x = L + j * w + (w - sw) / 2, h = (S + ov * 2) * k;
      strap(x, T - ov - (1 - k) * S * 0.6, sw, h, '#7a4a2e');
      // tressage : là où la chaîne passe dessus, on la redessine par-dessus la trame
      for (let i = 0; i < N; i++) {
        if ((i + j) % 2) continue;
        const y = T + i * w + (w - sw) / 2, top = T - ov - (1 - k) * S * 0.6;
        if (y + sw < top || y > top + h || !hK(i)) continue;
        strap(x - 2 * dpr, y, sw + 4 * dpr, sw);
      }
    }
    ctx.restore();
  }

  function draw() {
    if (!W) return;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const t1 = seg(p, CH[0][0], CH[0][1]), t2 = seg(p, CH[1][0], CH[1][1]), t3 = seg(p, CH[2][0], CH[2][1]);
    // fondus enchaînés entre chapitres
    const f1 = 1 - seg(p, 0.29, 0.37), f2 = seg(p, 0.3, 0.38) * (1 - seg(p, 0.62, 0.69)), f3 = seg(p, 0.63, 0.7);
    chapterOne(t1, f1);
    chapterTwo(t2, f2);
    chapterThree(t3, f3);
    if (photo) {
      const ph = inOut(seg(p, 0.9, 0.99));
      photo.style.opacity = String(ph);
      if (note) note.style.opacity = String(1 - ph);
      photo.style.clipPath = `inset(${(1 - ph) * 18}% ${(1 - ph) * 18}% ${(1 - ph) * 18}% ${(1 - ph) * 18}%)`;
    }
  }

  function texts() {
    const idx = p < CH[1][0] ? 0 : p < CH[2][0] ? 1 : 2;
    chapters.forEach((c, i) => {
      const [a, b] = CH[i];
      // entrée puis sortie, en flou + translation
      const inK = i === 0 ? 1 : seg(p, a - 0.01, a + 0.06), outK = i === 2 ? 0 : seg(p, b - 0.06, b + 0.01);
      const v = inK * (1 - outK);
      c.style.opacity = String(v);
      c.style.filter = v > 0.99 ? '' : `blur(${(1 - v) * 10}px)`;
      c.style.transform = `translate3d(0, ${(outK ? -outK : 1 - inK) * 36}px, 0)`;
      c.style.visibility = v < 0.01 ? 'hidden' : 'visible';
      c.setAttribute('aria-hidden', String(i !== idx));
    });
    steps.forEach((s, i) => s.classList.toggle('is-on', i === idx));
    if (bar) bar.style.transform = `scaleX(${p})`;
  }

  if (reduce) {
    root.classList.add('is-static');
    resize(); addEventListener('resize', resize);
    return;
  }

  ScrollTrigger.create({
    trigger: root, pin: root.querySelector<HTMLElement>('.recit-pin')!, start: 'top top', end: mobile ? '+=260%' : '+=340%', anticipatePin: 1,
    onUpdate: (st) => (target = st.progress),
  });
  resize(); addEventListener('resize', resize);
  texts();

  // n'anime que quand la section est à l'écran
  let visible = false;
  new IntersectionObserver(([e]) => (visible = e.isIntersecting), { rootMargin: '10% 0px' }).observe(root);
  gsap.ticker.add((_, dt) => {
    if (!visible) return;
    time += dt / 1000;
    p += (target - p) * 0.12; if (Math.abs(target - p) < 1e-4) p = target;
    if (!ptr.on) { ptr.tx = 0.3 + p * 0.45; ptr.ty = 0.25 + 0.1 * Math.sin(time * 0.4); }
    ptr.x += (ptr.tx - ptr.x) * 0.08; ptr.y += (ptr.ty - ptr.y) * 0.08;
    draw(); texts();
  });
  if (new URLSearchParams(location.search).has('debug')) (window as any).__recit = { setP: (v: number) => { target = p = v; draw(); texts(); } };
}
