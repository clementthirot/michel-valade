// Effets « creative coding » v4 : voile de bruit fractal, cuir éclairé à la souris, reveals de texte,
// rideau entre sections et parallaxe d'image. WebGL brut (pas de three.js) pour rester léger.
// Règles de perf : résolution plafonnée, rendu coupé hors écran / onglet caché,
// une seule image fixe en prefers-reduced-motion.
import { gsap, SplitText } from './gsap';
import { reduce, coarse, fontsReady } from './env';
import { hexToRgb } from '../lib/color';
import { u } from '../lib/url';
import { COUTURE, HALF, PITCH } from './couture';

/* ---------- mini moteur WebGL ---------- */
const VERT = `attribute vec2 p; varying vec2 vUv; void main(){ vUv = p * .5 + .5; gl_Position = vec4(p, 0., 1.); }`;

type Gl = {
  gl: WebGLRenderingContext;
  prog: WebGLProgram;
  loc: (n: string) => WebGLUniformLocation | null;
};
function makeGl(
  canvas: HTMLCanvasElement,
  frag: string,
  opts: WebGLContextAttributes = {},
): Gl | null {
  const gl = canvas.getContext('webgl', {
    antialias: false,
    alpha: true,
    premultipliedAlpha: false,
    powerPreference: 'low-power',
    ...opts,
  });
  if (!gl) return null;
  const sh = (type: number, src: string) => {
    const s = gl.createShader(type)!;
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
      console.warn(gl.getShaderInfoLog(s));
      return null;
    }
    return s;
  };
  const v = sh(gl.VERTEX_SHADER, VERT),
    f = sh(gl.FRAGMENT_SHADER, 'precision highp float;\n' + frag);
  if (!v || !f) return null;
  const prog = gl.createProgram()!;
  gl.attachShader(prog, v);
  gl.attachShader(prog, f);
  gl.linkProgram(prog);
  gl.useProgram(prog);
  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const pl = gl.getAttribLocation(prog, 'p');
  gl.enableVertexAttribArray(pl);
  gl.vertexAttribPointer(pl, 2, gl.FLOAT, false, 0, 0);
  const cache = new Map<string, WebGLUniformLocation | null>();
  return {
    gl,
    prog,
    loc: (n) =>
      cache.has(n) ? cache.get(n)! : (cache.set(n, gl.getUniformLocation(prog, n)), cache.get(n)!),
  };
}
function fit(canvas: HTMLCanvasElement, gl: WebGLRenderingContext, scale: number) {
  const w = Math.max(1, Math.round(canvas.clientWidth * scale)),
    h = Math.max(1, Math.round(canvas.clientHeight * scale));
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
    gl.viewport(0, 0, w, h);
  }
  return [w, h] as const;
}

const NOISE = `
float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
vec2 h22(vec2 p){ float n = h21(p); return vec2(n, h21(p + n)); }
float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); vec2 u = f*f*(3.-2.*f);
  return mix(mix(h21(i), h21(i+vec2(1,0)), u.x), mix(h21(i+vec2(0,1)), h21(i+vec2(1,1)), u.x), u.y); }
float fbm(vec2 p){ float a = .5, s = 0.; mat2 m = mat2(1.6, 1.2, -1.2, 1.6); for (int i = 0; i < 5; i++){ s += a * vnoise(p); p = m * p; a *= .5; } return s; }
`;

/* ---------- 1 · Voile : bruit fractal à domaine déformé + grain filmique ---------- */
const VEIL =
  NOISE +
  `
varying vec2 vUv; uniform vec2 uRes; uniform float uTime, uScroll, uVel;
void main(){
  vec2 uv = vUv; vec2 p = uv * vec2(uRes.x / uRes.y, 1.) * 1.6;
  p.y += uScroll * .35;
  vec2 q = vec2(fbm(p + uTime * .03), fbm(p + vec2(5.2, 1.3) - uTime * .025));
  float f = fbm(p + 2.2 * q + uVel * .4);
  // voile : nappes très douces, plus présentes en haut et en bas de l'écran
  float edge = smoothstep(.0, .55, abs(uv.y - .5));
  float veil = smoothstep(.35, .95, f) * (.55 + .45 * edge);
  // grain : rafraîchi à ~12 i/s (uTime quantifié côté JS)
  float g = h21(gl_FragCoord.xy + floor(uTime * 12.) * 17.13) - .5;
  vec3 warm = mix(vec3(.93, .89, .83), vec3(.55, .35, .21), .25);
  float a = veil * .06 + abs(g) * .06;
  gl_FragColor = vec4(mix(warm, vec3(g + .5), .5), a);
}`;

export function initVeil() {
  if (document.getElementById('fx-veil')) return;
  const c = document.createElement('canvas');
  c.id = 'fx-veil';
  c.setAttribute('aria-hidden', 'true');
  document.body.appendChild(c);
  const g = makeGl(c, VEIL);
  if (!g) {
    c.remove();
    return;
  }
  document.documentElement.classList.add('has-veil');
  const { gl, loc } = g;
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
  let vel = 0,
    last = scrollY,
    t0 = performance.now(),
    raf = 0;
  const draw = () => {
    const [w, h] = fit(c, gl, Math.min(devicePixelRatio, 1.5) * 0.5); // demi-résolution
    const t = (performance.now() - t0) / 1000;
    const dy = scrollY - last;
    last = scrollY;
    vel += (Math.min(Math.abs(dy), 120) / 120 - vel) * 0.08;
    gl.uniform2f(loc('uRes'), w, h);
    gl.uniform1f(loc('uTime'), t);
    gl.uniform1f(loc('uScroll'), scrollY / innerHeight);
    gl.uniform1f(loc('uVel'), vel);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  if (reduce) {
    draw();
    addEventListener('resize', draw);
    return;
  }
  // ~30 i/s suffisent pour un voile lent
  let acc = 0,
    prev = performance.now();
  const loop = (now: number) => {
    raf = requestAnimationFrame(loop);
    acc += now - prev;
    prev = now;
    if (acc < 33) return;
    acc = 0;
    draw();
  };
  const start = () => {
    if (!raf) {
      prev = performance.now();
      raf = requestAnimationFrame(loop);
    }
  };
  const stop = () => {
    cancelAnimationFrame(raf);
    raf = 0;
  };
  document.addEventListener('visibilitychange', () => (document.hidden ? stop() : start()));
  start();
}

/* ---------- 2 · Cuir : grain photographié (carte de relief), lumière qui suit le pointeur ---------- */
// La texture vient des photos de Clément (tools/textures/relief.py) : R,G = normale, B = détail de teinte.
// Le drapé (grandes ondulations) est calculé dans le shader.
const LEATHER =
  NOISE +
  COUTURE +
  `
varying vec2 vUv; uniform sampler2D tMap; uniform vec2 uRes, uLight; uniform vec3 uColor;
uniform float uTile, uBump, uSheen, uStitch, uSweep, uDrape, uWeave, uSmooth; uniform vec3 uSeam; // uSeam : axe de la couture, ligne de l'ourlet (px), px par mm
float drape(vec2 p){ vec2 q = p + .6 * vec2(fbm(p * .5), fbm(p * .5 + 3.7)); return fbm(q * .7) + .35 * sin(q.x * 1.3 + q.y * .6); }
// couture du sac, en mm : m.x = distance au pli vertical, m.y = hauteur au-dessus de la ligne de l'ourlet
const float CH = ${HALF.toFixed(2)}, CP = ${PITCH.toFixed(2)};
float couture(vec2 m){
  float roule = m.y < 0. ? .9 * cPli(m.y, 11.) : 0.;                                    // ourlet roulé, lisse
  return cPli(m.x, CH) * step(abs(m.x), CH) + cLigne(abs(m.x) - CH, m.y / CP) + cLigne(m.y, m.x / CP + .5) + roule; }
void main(){
  vec2 px = vUv * uRes; vec2 asp = vec2(uRes.x / uRes.y, 1.);
  vec3 t = texture2D(tMap, px / uTile).rgb;
  // cuir lisse (uSmooth) : le grain photographié s'efface, il ne reste qu'un léger moiré
  vec2 nm = (t.xy * 2. - 1.) * (1. - uSmooth * .88);
  float tb = mix(t.b, .5, uSmooth * .75);
  // tressage (uWeave = largeur d'une lanière en px) : lanières croisées dessus-dessous, bords arrondis,
  // creux entre les lanières et là où l'une plonge sous l'autre
  vec2 wG = vec2(0.); float ao = 1., tone = 0.;
  if (uWeave > 0.){
    vec2 q = px / uWeave; vec2 c = floor(q), f = fract(q);
    bool hTop = mod(c.x + c.y, 2.) < 1.;
    float a = (hTop ? f.y : f.x) * 2. - 1., al = hTop ? f.x : f.y;
    float edge = smoothstep(.8, 1., abs(a));
    float gA = -sign(a) * edge * 1.8, gL = cos(al * 3.14159) * .3;
    wG = hTop ? vec2(gL, gA) : vec2(gA, gL);
    ao = (1. - smoothstep(.9, 1., abs(a)) * .75) * (1. - pow(1. - sin(al * 3.14159), 2.) * .35);
    tone = h21(hTop ? vec2(c.y, 7.) : vec2(c.x, 3.)) - .5;
  }
  // drapé : gradient du bruit fractal (amplitude réglable, nulle pour un panneau tendu)
  vec2 dM = vec2(0.);
  if (uDrape > 0.){ vec2 p = vUv * asp * 2.2; float E = .03;
    dM = vec2(drape(p + vec2(E, 0.)) - drape(p - vec2(E, 0.)), drape(p + vec2(0., E)) - drape(p - vec2(0., E))) / (2. * E) * uDrape; }
  vec2 slope = vec2(0.); float ombre = 1., fil = 0., lisse = 0.; vec2 m = (px - uSeam.xy) / uSeam.z;
  if (uStitch > .5 && (abs(m.x) < 9. || m.y < 6.)) {
    const float E = .06; float h0 = couture(m);
    slope = vec2(couture(m + vec2(E, 0.)) - h0, couture(m + vec2(0., E)) - h0) / E;
    lisse = max(1. - smoothstep(CH - .5, CH, abs(m.x)), 1. - smoothstep(-.6, 0., m.y));   // bourrelets et ourlet : presque sans grain
    vec2 d = vec2(cAxe(abs(m.x) - CH, m.y / CP), cAxe(m.y, m.x / CP + .5));              // distance aux deux fils
    vec2 f = fract(vec2(m.y / CP, m.x / CP + .5)); vec2 bout = smoothstep(vec2(0.), vec2(.1), min(f, 1. - f)); // le fil plonge dans chaque trou
    float aa = .6 / uSeam.z; vec2 ep = .13 + .13 * bout;
    vec2 k = 1. - smoothstep(ep - aa, ep + aa, abs(d)); fil = max(k.x, k.y);
    slope = mix(slope, k.x > k.y ? vec2(-d.x * 2.6 * sign(m.x), 0.) : vec2(0., -d.y * 2.6), fil);          // fil rond
    ombre = (1. - .6 * exp(-d.x * d.x / .22)) * (1. - .6 * exp(-d.y * d.y / .22)) * (1. - .6 * exp(-m.x * m.x / .07));
  }
  vec3 n = normalize(vec3(nm * uBump * (1. - .8 * lisse) - dM * .16 - wG * .55 - slope, 1.));
  // lumière ponctuelle au-dessus du cuir, à la position du pointeur
  vec3 Lp = vec3(uLight * uRes, uRes.y * .55); vec3 Lv = Lp - vec3(px, 0.);
  float dist = length(Lv.xy) / uRes.y; vec3 L = normalize(Lv);
  float att = 1. / (1. + dist * dist * 1.6);
  vec3 H = normalize(L + vec3(0., 0., 1.));
  float diff = max(dot(n, L), 0.);
  float spec = pow(max(dot(n, H), 0.), 36.) * uSheen;                       // satiné, jamais brillant
  float sweep = exp(-pow((vUv.x + vUv.y * .4 - uSweep) * 3.2, 2.)) * .25;  // balayage lié au scroll
  vec3 base = pow(uColor, vec3(2.2)) * (1. + (tb - .5) * .9 * (1. - .7 * lisse)) * (1. + tone * .14) * ombre;
  base = mix(base, vec3(.022, .022, .055), fil);                            // fil bleu nuit, comme sur le sac
  vec3 lin = base * (.5 + .72 * diff * att - .12 * (1. - att)) + mix(vec3(1., .97, .92), base * 2., .35) * spec * (att * att + sweep);
  vec3 col = pow(lin * ao, vec3(1. / 2.2));
  float vig = smoothstep(1.3, .3, length((vUv - .5) * vec2(1.2, 1.)));
  gl_FragColor = vec4(col * (.84 + .16 * vig), 1.);
}`;

/** Cartes de relief : une image par matière, chargée une fois et partagée. Petite version sur mobile. */
const RELIEF: Record<string, string> = { 'pleine-fleur': 'grain-pleine-fleur' };
const reliefImg = new Map<string, Promise<HTMLImageElement>>();
function loadRelief(name: string) {
  const file = `${RELIEF[name] || RELIEF['pleine-fleur']}-${coarse || innerWidth < 900 ? 512 : 1024}.webp`;
  if (!reliefImg.has(file))
    reliefImg.set(
      file,
      new Promise((ok, ko) => {
        const im = new Image();
        im.decoding = 'async';
        im.onload = () => ok(im);
        im.onerror = ko;
        im.src = u(`/textures/${file}`);
      }),
    );
  return reliefImg.get(file)!;
}

export type LeatherHandle = { setColor: (hex: string, d?: number) => void; el: HTMLCanvasElement };
/**
 * Cuir éclairé à la souris. Markup : `<canvas data-leather="#hex">` dans un hôte `[data-leather-host]`.
 * Options : data-tile (taille de la tuile en px CSS, 360 par défaut),
 * data-flat (pas de drapé : panneau tendu), data-stitch (couture verticale et ourlet du sac, avec leur relief : couture.ts), data-relief (nom de la matière),
 * data-smooth (0 à 1 : cuir lisse, grain effacé), data-weave (largeur d'une lanière en px : tressage).
 * Souris : la lumière suit le pointeur. Tactile : elle glisse avec le scroll (et suit le doigt au toucher).
 * Mouvement réduit : une seule image, lumière fixe.
 */
export function leather(canvas: HTMLCanvasElement): LeatherHandle | null {
  const g = makeGl(canvas, LEATHER, { alpha: false });
  if (!g) return null;
  const { gl, loc } = g;
  const ds = canvas.dataset;
  const col = { v: hexToRgb(ds.leather || '#8b5a36') };
  const rest = { x: Number(ds.lightX ?? 0.3), y: Number(ds.lightY ?? 0.72) };
  const light = { x: rest.x, y: rest.y, tx: rest.x, ty: rest.y };
  const sweep = { v: reduce ? 0.7 : -0.6 };
  const tile = Number(ds.tile || 360);
  let visible = false,
    ready = false,
    raf = 0,
    dirty = true;
  const tex = gl.createTexture();
  loadRelief(ds.relief || 'pleine-fleur')
    .then((im) => {
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, im);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
      gl.uniform1i(loc('tMap'), 0);
      ready = true;
      canvas.classList.add('is-ready');
      kick();
    })
    .catch(() => {});
  const draw = () => {
    const k = Math.min(devicePixelRatio, coarse ? 1.25 : 1.5);
    const [w, h] = fit(canvas, gl, k);
    light.x += (light.tx - light.x) * 0.08;
    light.y += (light.ty - light.y) * 0.08;
    gl.uniform2f(loc('uRes'), w, h);
    gl.uniform2f(loc('uLight'), light.x, light.y);
    gl.uniform3fv(loc('uColor'), col.v);
    gl.uniform1f(loc('uTile'), tile * k);
    gl.uniform1f(loc('uSheen'), Number(ds.sheen ?? 0.16));
    gl.uniform1f(loc('uBump'), Number(ds.bump ?? 0.75));
    gl.uniform1f(loc('uStitch'), ds.stitch ? 1 : 0);
    const mm = (canvas.clientWidth < 900 ? 7 : 9) * k; // px par mm
    gl.uniform3f(
      loc('uSeam'),
      Math.round(w * (canvas.clientWidth < 900 ? 0.9 : 0.8)),
      5.5 * mm,
      mm,
    );
    gl.uniform1f(loc('uDrape'), ds.flat !== undefined ? 0 : 1);
    gl.uniform1f(loc('uSmooth'), Number(ds.smooth ?? 0));
    gl.uniform1f(loc('uWeave'), Number(ds.weave ?? 0) * k);
    gl.uniform1f(loc('uSweep'), sweep.v);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  const loop = () => {
    raf = 0;
    if (!visible || !ready) return;
    const moving = Math.abs(light.tx - light.x) + Math.abs(light.ty - light.y) > 0.001;
    if (moving || dirty) {
      draw();
      dirty = false;
    }
    if (moving) raf = requestAnimationFrame(loop);
  };
  function kick() {
    dirty = true;
    if (!raf && visible) raf = requestAnimationFrame(loop);
  }
  new IntersectionObserver(
    ([e]) => {
      visible = e.isIntersecting;
      if (visible) kick();
    },
    { rootMargin: '100px' },
  ).observe(canvas);
  new ResizeObserver(kick).observe(canvas);
  const host = (canvas.closest('[data-leather-host]') as HTMLElement) || canvas;
  if (!reduce) {
    const follow = (e: PointerEvent) => {
      const r = canvas.getBoundingClientRect();
      light.tx = (e.clientX - r.left) / r.width;
      light.ty = 1 - (e.clientY - r.top) / r.height;
      kick();
    };
    host.addEventListener('pointermove', follow);
    host.addEventListener('pointerdown', follow);
    if (!coarse)
      host.addEventListener('pointerleave', () => {
        light.tx = rest.x;
        light.ty = rest.y;
        kick();
      });
    // la lumière balaie le cuir au scroll ; sur écran tactile, c'est elle qui fait vivre le relief
    gsap.fromTo(
      sweep,
      { v: -0.6 },
      {
        v: 1.9,
        ease: 'none',
        scrollTrigger: {
          trigger: canvas,
          start: 'top bottom',
          end: 'bottom top',
          scrub: true,
          onUpdate: (st) => {
            if (coarse) {
              light.tx = 0.15 + 0.7 * st.progress;
              light.ty = 0.85 - 0.35 * st.progress;
            }
            kick();
          },
        },
      },
    );
  }
  return {
    el: canvas,
    setColor: (hex, d = 0.9) => {
      const to = hexToRgb(hex);
      if (reduce) {
        col.v = to;
        kick();
        return;
      }
      const from = { r: col.v[0], g: col.v[1], b: col.v[2] };
      gsap.to(from, {
        r: to[0],
        g: to[1],
        b: to[2],
        duration: d,
        ease: 'expo.out',
        onUpdate: () => {
          col.v = [from.r, from.g, from.b];
          kick();
        },
      });
    },
  };
}

/* ---------- 3 · Texte ---------- */
/** Lettres qui sortent du flou, une à une (titres courts). */
export function chars(el: HTMLElement) {
  if (reduce) return;
  // masqué par global.css dès le premier affichage (sinon le titre apparaît net avant l'effet)
  fontsReady.then(() => {
    const s = SplitText.create(el, { type: 'chars,words', aria: 'auto', charsClass: 'fx-ch' });
    el.classList.add('is-split');
    gsap.from(s.chars, {
      opacity: 0,
      filter: 'blur(14px)',
      yPercent: 30,
      scale: 1.08,
      duration: 1.4,
      ease: 'expo.out',
      stagger: { each: 0.035, from: 'start' },
      scrollTrigger: { trigger: el, start: 'top 85%', once: true },
      clearProps: 'filter',
    });
  });
}

/**
 * Apparition en flou + translation combinées. `data-blur` sur un texte : ligne par ligne ;
 * `data-blur="el"` : l'élément entier (carte, image, bouton). `data-blur-delay` en secondes.
 */
export function blurIn(el: HTMLElement) {
  if (reduce) return;
  const delay = Number(el.dataset.blurDelay ?? 0);
  const st = { trigger: el, start: 'top 88%', once: true };
  if (el.dataset.blur === 'el') {
    gsap.from(el, {
      opacity: 0,
      filter: 'blur(16px)',
      y: 40,
      duration: 1.4,
      delay,
      ease: 'expo.out',
      scrollTrigger: st,
      clearProps: 'filter',
    });
    return;
  }
  el.style.visibility = 'hidden';
  fontsReady.then(() => {
    const s = SplitText.create(el, { type: 'lines', aria: 'auto', linesClass: 'fx-bl' });
    el.style.visibility = '';
    gsap.from(s.lines, {
      opacity: 0,
      filter: 'blur(12px)',
      yPercent: 60,
      duration: 1.3,
      delay,
      ease: 'expo.out',
      stagger: 0.09,
      scrollTrigger: st,
      clearProps: 'filter',
    });
  });
}

/** Paragraphe qui se « remplit » mot à mot avec le scroll (lecture guidée). */
export function wordsScrub(el: HTMLElement) {
  if (reduce) return;
  fontsReady.then(() => {
    const s = SplitText.create(el, { type: 'words', aria: 'auto', wordsClass: 'fx-w' });
    gsap.fromTo(
      s.words,
      { opacity: 0.14 },
      {
        opacity: 1,
        ease: 'none',
        stagger: 0.1,
        scrollTrigger: { trigger: el, start: 'top 80%', end: 'bottom 45%', scrub: true },
      },
    );
  });
}

/* ---------- 4 · Sections et images ---------- */
/** Rideau : la section monte par-dessus la précédente, qui s'assombrit et recule. */
function curtain(el: HTMLElement) {
  if (reduce) return;
  const prev = el.previousElementSibling as HTMLElement | null;
  gsap.fromTo(
    el,
    { clipPath: 'inset(8% 0 0 0)' },
    {
      clipPath: 'inset(0% 0 0 0)',
      ease: 'none',
      scrollTrigger: { trigger: el, start: 'top bottom', end: 'top 30%', scrub: true },
    },
  );
  if (prev && !prev.classList.contains('pin-spacer'))
    gsap.to(prev, {
      opacity: 0.35,
      scale: 0.97,
      ease: 'none',
      transformOrigin: '50% 100%',
      scrollTrigger: { trigger: el, start: 'top 90%', end: 'top 10%', scrub: true },
    });
}
/**
 * Parallaxe d'image : le cadre `[data-parallax]` reste fixe, l'image glisse dedans au scroll.
 * La marge (image agrandie) et le glissement passent par `scale` / `translate` (global.css) : `transform` reste libre pour le survol.
 */
function parallax(frame: HTMLElement) {
  if (reduce) return;
  const a = Number(frame.dataset.parallax) || 5; // amplitude en % de la hauteur de l'image ; la marge du CSS doit la couvrir
  gsap.fromTo(
    frame,
    { '--py': `-${a}%` },
    {
      '--py': `${a}%`,
      ease: 'none',
      scrollTrigger: { trigger: frame, start: 'top bottom', end: 'bottom top', scrub: true },
    },
  );
}

/** Branche tout ce qui est déclaré dans le markup. */
export function initFx(root: ParentNode = document) {
  initVeil();
  root.querySelectorAll<HTMLElement>('[data-chars]').forEach(chars);
  root.querySelectorAll<HTMLElement>('[data-words]').forEach(wordsScrub);
  root.querySelectorAll<HTMLElement>('[data-blur]').forEach(blurIn);
  root.querySelectorAll<HTMLElement>('[data-curtain]').forEach(curtain);
  root.querySelectorAll<HTMLElement>('[data-parallax]').forEach(parallax);
  const handles = new Map<HTMLCanvasElement, LeatherHandle>();
  root.querySelectorAll<HTMLCanvasElement>('canvas[data-leather]').forEach((c) => {
    const h = leather(c);
    if (h) handles.set(c, h);
  });
  leathers = handles;
  (window as any).__leather = handles; // inspection (captures)
}

let leathers = new Map<HTMLCanvasElement, LeatherHandle>();
/** Poignée du cuir procédural d'un canvas[data-leather] (pour changer sa teinte depuis une page). */
export const leatherOf = (canvas: HTMLCanvasElement | null) =>
  canvas ? leathers.get(canvas) : undefined;
