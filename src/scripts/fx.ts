// Effets « creative coding » v4 : voile de bruit fractal, cuir éclairé à la souris, reveals de texte,
// transitions de sections et plans d'architecte. WebGL brut (pas de three.js) pour rester léger.
// Règles de perf : résolution plafonnée, rendu coupé hors écran / onglet caché,
// une seule image fixe en prefers-reduced-motion.
import { gsap, SplitText } from './gsap';
import { reduce, coarse, fontsReady } from './env';
import { hexToRgb } from '../lib/color';
import { GLASS_GLSL } from './glass-glsl';
import { u } from '../lib/url';

/* ---------- mini moteur WebGL ---------- */
const VERT = `attribute vec2 p; varying vec2 vUv; void main(){ vUv = p * .5 + .5; gl_Position = vec4(p, 0., 1.); }`;

type Gl = { gl: WebGLRenderingContext; prog: WebGLProgram; loc: (n: string) => WebGLUniformLocation | null };
function makeGl(canvas: HTMLCanvasElement, frag: string, opts: WebGLContextAttributes = {}): Gl | null {
  const gl = canvas.getContext('webgl', { antialias: false, alpha: true, premultipliedAlpha: false, powerPreference: 'low-power', ...opts });
  if (!gl) return null;
  const sh = (type: number, src: string) => {
    const s = gl.createShader(type)!; gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { console.warn(gl.getShaderInfoLog(s)); return null; }
    return s;
  };
  const v = sh(gl.VERTEX_SHADER, VERT), f = sh(gl.FRAGMENT_SHADER, 'precision highp float;\n' + frag);
  if (!v || !f) return null;
  const prog = gl.createProgram()!; gl.attachShader(prog, v); gl.attachShader(prog, f); gl.linkProgram(prog);
  gl.useProgram(prog);
  const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const pl = gl.getAttribLocation(prog, 'p'); gl.enableVertexAttribArray(pl); gl.vertexAttribPointer(pl, 2, gl.FLOAT, false, 0, 0);
  const cache = new Map<string, WebGLUniformLocation | null>();
  return { gl, prog, loc: (n) => (cache.has(n) ? cache.get(n)! : (cache.set(n, gl.getUniformLocation(prog, n)), cache.get(n)!)) };
}
function fit(canvas: HTMLCanvasElement, gl: WebGLRenderingContext, scale: number) {
  const w = Math.max(1, Math.round(canvas.clientWidth * scale)), h = Math.max(1, Math.round(canvas.clientHeight * scale));
  if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; gl.viewport(0, 0, w, h); }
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
const VEIL = NOISE + `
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
  const c = document.createElement('canvas'); c.id = 'fx-veil'; c.setAttribute('aria-hidden', 'true');
  document.body.appendChild(c);
  const g = makeGl(c, VEIL); if (!g) { c.remove(); return; }
  document.documentElement.classList.add('has-veil');
  const { gl, loc } = g; gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
  let vel = 0, last = scrollY, t0 = performance.now(), raf = 0;
  const draw = () => {
    const [w, h] = fit(c, gl, Math.min(devicePixelRatio, 1.5) * 0.5); // demi-résolution
    const t = (performance.now() - t0) / 1000;
    const dy = scrollY - last; last = scrollY; vel += (Math.min(Math.abs(dy), 120) / 120 - vel) * 0.08;
    gl.uniform2f(loc('uRes'), w, h); gl.uniform1f(loc('uTime'), t);
    gl.uniform1f(loc('uScroll'), scrollY / innerHeight); gl.uniform1f(loc('uVel'), vel);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  if (reduce) { draw(); addEventListener('resize', draw); return; }
  // ~30 i/s suffisent pour un voile lent
  let acc = 0, prev = performance.now();
  const loop = (now: number) => { raf = requestAnimationFrame(loop); acc += now - prev; prev = now; if (acc < 33) return; acc = 0; draw(); };
  const start = () => { if (!raf) { prev = performance.now(); raf = requestAnimationFrame(loop); } };
  const stop = () => { cancelAnimationFrame(raf); raf = 0; };
  document.addEventListener('visibilitychange', () => (document.hidden ? stop() : start()));
  start();
}

/* ---------- 2 · Cuir : grain photographié (carte de relief), lumière qui suit le pointeur ---------- */
// La texture vient des photos de Clément (tools/textures/relief.py) : R,G = normale, B = détail de teinte.
// Le drapé (grandes ondulations) et les marquages à chaud (arches) sont calculés dans le shader.
const LEATHER = NOISE + `
varying vec2 vUv; uniform sampler2D tMap; uniform vec2 uRes, uLight; uniform vec3 uColor;
uniform float uTile, uBump, uSheen, uStitch, uSweep, uEmboss, uDrape;
float drape(vec2 p){ vec2 q = p + .6 * vec2(fbm(p * .5), fbm(p * .5 + 3.7)); return fbm(q * .7) + .35 * sin(q.x * 1.3 + q.y * .6); }
// arche (motif du site) : fût droit + demi-cercle, distance signée en pixels
float archSd(vec2 q, float r){ return q.y > 0. ? length(q) - r : max(abs(q.x) - r, -q.y - 4000.); }
// marquage à chaud : une arche creusée (sillon), une arche « à blanc » légèrement bombée
vec2 emboss(vec2 px){
  float H = uRes.y, W = uRes.x; bool narrow = W < H * 1.1;
  float r = H * (narrow ? .26 : .3);
  vec2 c1 = vec2(W * (narrow ? .5 : .56), H * .38), c2 = vec2(W * .8, H * .38);
  float d1 = archSd(px - c1, r), d2 = archSd(px - c2, r);
  float w = H * .012;
  float groove = exp(-pow(d1 / w, 2.)) + .55 * exp(-pow((d1 + w * 3.2) / (w * .7), 2.));
  float plate = narrow ? 0. : smoothstep(w * 1.2, -w * 1.2, d2) * .55;
  return vec2(plate - groove, groove);
}
void main(){
  vec2 px = vUv * uRes; vec2 asp = vec2(uRes.x / uRes.y, 1.);
  vec3 t = texture2D(tMap, px / uTile).rgb;
  vec2 nm = t.xy * 2. - 1.;
  // drapé : gradient du bruit fractal (amplitude réglable, nulle pour un panneau tendu)
  vec2 dM = vec2(0.);
  if (uDrape > 0.){ vec2 p = vUv * asp * 2.2; float E = .03;
    dM = vec2(drape(p + vec2(E, 0.)) - drape(p - vec2(E, 0.)), drape(p + vec2(0., E)) - drape(p - vec2(0., E))) / (2. * E) * uDrape; }
  vec2 dE = vec2(0.); float pressed = 0.;
  if (uEmboss > .5){ float e = uRes.y * .003; vec2 m = emboss(px); pressed = m.y;
    dE = vec2(emboss(px + vec2(e, 0.)).x - emboss(px - vec2(e, 0.)).x, emboss(px + vec2(0., e)).x - emboss(px - vec2(0., e)).x) / (2. * e) * uRes.y * .018; }
  // le cuir pressé au fer est plus lisse : le grain s'efface au fond du sillon
  vec3 n = normalize(vec3(nm * uBump * (1. - pressed * .7) - dM * .16 - dE, 1.));
  // lumière ponctuelle au-dessus du cuir, à la position du pointeur
  vec3 Lp = vec3(uLight * uRes, uRes.y * .55); vec3 Lv = Lp - vec3(px, 0.);
  float dist = length(Lv.xy) / uRes.y; vec3 L = normalize(Lv);
  float att = 1. / (1. + dist * dist * 1.6);
  vec3 H = normalize(L + vec3(0., 0., 1.));
  float diff = max(dot(n, L), 0.);
  float spec = pow(max(dot(n, H), 0.), 36.) * uSheen;                       // satiné, jamais brillant
  float sweep = exp(-pow((vUv.x + vUv.y * .4 - uSweep) * 3.2, 2.)) * .25;  // balayage lié au scroll
  vec3 base = pow(uColor, vec3(2.2)) * (1. + (t.b - .5) * .9) * (1. - pressed * .12);
  vec3 lin = base * (.5 + .72 * diff * att - .12 * (1. - att)) + mix(vec3(1., .97, .92), base * 2., .35) * spec * (att * att + sweep);
  vec3 col = pow(lin, vec3(1. / 2.2));
  // couture sellier optionnelle (points obliques en bas)
  if (uStitch > .5){ float y = vUv.y - .14; float line = smoothstep(.006, .0, abs(y));
    float dash = step(.45, fract((vUv.x * asp.x) * 26. + y * 40.)); col = mix(col, uColor * 1.25 + .08, line * dash * .9);
    col *= 1. - smoothstep(.02, .0, abs(y - .012)) * .12; }
  float vig = smoothstep(1.3, .3, length((vUv - .5) * vec2(1.2, 1.)));
  gl_FragColor = vec4(col * (.84 + .16 * vig), 1.);
}`;

/** Cartes de relief : une image par matière, chargée une fois et partagée. Petite version sur mobile. */
const RELIEF: Record<string, string> = { 'pleine-fleur': 'grain-pleine-fleur' };
const reliefImg = new Map<string, Promise<HTMLImageElement>>();
function loadRelief(name: string) {
  const file = `${RELIEF[name] || RELIEF['pleine-fleur']}-${coarse || innerWidth < 900 ? 512 : 1024}.webp`;
  if (!reliefImg.has(file)) reliefImg.set(file, new Promise((ok, ko) => {
    const im = new Image(); im.decoding = 'async'; im.onload = () => ok(im); im.onerror = ko; im.src = u(`/textures/${file}`); }));
  return reliefImg.get(file)!;
}

export type LeatherHandle = { setColor: (hex: string, d?: number) => void; el: HTMLCanvasElement };
/**
 * Cuir éclairé à la souris. Markup : `<canvas data-leather="#hex">` dans un hôte `[data-leather-host]`.
 * Options : data-tile (taille de la tuile en px CSS, 360 par défaut), data-emboss (arches marquées à chaud),
 * data-flat (pas de drapé : panneau tendu), data-stitch (couture), data-relief (nom de la matière).
 * Souris : la lumière suit le pointeur. Tactile : elle glisse avec le scroll (et suit le doigt au toucher).
 * Mouvement réduit : une seule image, lumière fixe.
 */
export function leather(canvas: HTMLCanvasElement): LeatherHandle | null {
  const g = makeGl(canvas, LEATHER, { alpha: false }); if (!g) return null;
  const { gl, loc } = g;
  const ds = canvas.dataset;
  const col = { v: hexToRgb(ds.leather || '#8b5a36') };
  const rest = { x: Number(ds.lightX ?? 0.3), y: Number(ds.lightY ?? 0.72) };
  const light = { x: rest.x, y: rest.y, tx: rest.x, ty: rest.y };
  const sweep = { v: reduce ? 0.7 : -0.6 };
  const tile = Number(ds.tile || 360);
  let visible = false, ready = false, raf = 0, dirty = true;
  const tex = gl.createTexture();
  loadRelief(ds.relief || 'pleine-fleur').then((im) => {
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, im);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
    gl.uniform1i(loc('tMap'), 0); ready = true; canvas.classList.add('is-ready'); kick();
  }).catch(() => {});
  const draw = () => {
    const k = Math.min(devicePixelRatio, coarse ? 1.25 : 1.5);
    const [w, h] = fit(canvas, gl, k);
    light.x += (light.tx - light.x) * 0.08; light.y += (light.ty - light.y) * 0.08;
    gl.uniform2f(loc('uRes'), w, h); gl.uniform2f(loc('uLight'), light.x, light.y);
    gl.uniform3fv(loc('uColor'), col.v); gl.uniform1f(loc('uTile'), tile * k);
    gl.uniform1f(loc('uSheen'), Number(ds.sheen ?? 0.16)); gl.uniform1f(loc('uBump'), Number(ds.bump ?? 0.75)); gl.uniform1f(loc('uStitch'), ds.stitch ? 1 : 0);
    gl.uniform1f(loc('uEmboss'), ds.emboss !== undefined ? 1 : 0); gl.uniform1f(loc('uDrape'), ds.flat !== undefined ? 0 : 1);
    gl.uniform1f(loc('uSweep'), sweep.v);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  const loop = () => {
    raf = 0; if (!visible || !ready) return;
    const moving = Math.abs(light.tx - light.x) + Math.abs(light.ty - light.y) > 0.001;
    if (moving || dirty) { draw(); dirty = false; }
    if (moving) raf = requestAnimationFrame(loop);
  };
  function kick() { dirty = true; if (!raf && visible) raf = requestAnimationFrame(loop); }
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) kick(); }, { rootMargin: '100px' }).observe(canvas);
  new ResizeObserver(kick).observe(canvas);
  const host = (canvas.closest('[data-leather-host]') as HTMLElement) || canvas;
  if (!reduce) {
    const follow = (e: PointerEvent) => { const r = canvas.getBoundingClientRect(); light.tx = (e.clientX - r.left) / r.width; light.ty = 1 - (e.clientY - r.top) / r.height; kick(); };
    host.addEventListener('pointermove', follow);
    host.addEventListener('pointerdown', follow);
    if (!coarse) host.addEventListener('pointerleave', () => { light.tx = rest.x; light.ty = rest.y; kick(); });
    // la lumière balaie le cuir au scroll ; sur écran tactile, c'est elle qui fait vivre le relief
    gsap.fromTo(sweep, { v: -0.6 }, { v: 1.9, ease: 'none', scrollTrigger: { trigger: canvas, start: 'top bottom', end: 'bottom top', scrub: true,
      onUpdate: (st) => { if (coarse) { light.tx = 0.15 + 0.7 * st.progress; light.ty = 0.85 - 0.35 * st.progress; } kick(); } } });
  }
  return {
    el: canvas,
    setColor: (hex, d = 0.9) => { const to = hexToRgb(hex); if (reduce) { col.v = to; kick(); return; }
      const from = { r: col.v[0], g: col.v[1], b: col.v[2] };
      gsap.to(from, { r: to[0], g: to[1], b: to[2], duration: d, ease: 'expo.out', onUpdate: () => { col.v = [from.r, from.g, from.b]; kick(); } }); },
  };
}

/* ---------- 3 · Texte ---------- */
/** Lettres qui sortent du flou, une à une (titres courts). */
export function chars(el: HTMLElement) {
  if (reduce) return;
  el.style.visibility = 'hidden';
  fontsReady.then(() => {
    const s = SplitText.create(el, { type: 'chars,words', aria: 'auto', charsClass: 'fx-ch' });
    el.style.visibility = '';
    gsap.from(s.chars, { opacity: 0, filter: 'blur(14px)', yPercent: 30, scale: 1.08, duration: 1.4, ease: 'expo.out', stagger: { each: 0.035, from: 'start' },
      scrollTrigger: { trigger: el, start: 'top 85%', once: true }, clearProps: 'filter' });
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
    gsap.from(el, { opacity: 0, filter: 'blur(16px)', y: 40, duration: 1.4, delay, ease: 'expo.out', scrollTrigger: st, clearProps: 'filter' });
    return;
  }
  el.style.visibility = 'hidden';
  fontsReady.then(() => {
    const s = SplitText.create(el, { type: 'lines', aria: 'auto', linesClass: 'fx-bl' });
    el.style.visibility = '';
    gsap.from(s.lines, { opacity: 0, filter: 'blur(12px)', yPercent: 60, duration: 1.3, delay, ease: 'expo.out', stagger: 0.09, scrollTrigger: st, clearProps: 'filter' });
  });
}

/** Paragraphe qui se « remplit » mot à mot avec le scroll (lecture guidée). */
export function wordsScrub(el: HTMLElement) {
  if (reduce) return;
  fontsReady.then(() => {
    const s = SplitText.create(el, { type: 'words', aria: 'auto', wordsClass: 'fx-w' });
    gsap.fromTo(s.words, { opacity: 0.14 }, { opacity: 1, ease: 'none', stagger: 0.1,
      scrollTrigger: { trigger: el, start: 'top 80%', end: 'bottom 45%', scrub: true } });
  });
}

/* ---------- 4 · Transitions de sections ---------- */
/** Arche : la section suivante s'ouvre comme une baie cintrée (motif d'architecture). */
function arch(el: HTMLElement) {
  if (reduce) return;
  gsap.fromTo(el, { clipPath: 'inset(14% 22% 0% 22% round 50vw 50vw 0 0)' }, { clipPath: 'inset(0% 0% 0% 0% round 0vw 0vw 0 0)', ease: 'none',
    scrollTrigger: { trigger: el, start: 'top bottom', end: 'top 15%', scrub: true } });
}
/** Rideau : la section monte par-dessus la précédente, qui s'assombrit et recule. */
function curtain(el: HTMLElement) {
  if (reduce) return;
  const prev = el.previousElementSibling as HTMLElement | null;
  gsap.fromTo(el, { clipPath: 'inset(8% 0 0 0)' }, { clipPath: 'inset(0% 0 0 0)', ease: 'none', scrollTrigger: { trigger: el, start: 'top bottom', end: 'top 30%', scrub: true } });
  if (prev && !prev.classList.contains('pin-spacer')) gsap.to(prev, { opacity: 0.35, scale: 0.97, ease: 'none', transformOrigin: '50% 100%',
    scrollTrigger: { trigger: el, start: 'top 90%', end: 'top 10%', scrub: true } });
}
/** Plan d'architecte : les traits SVG se dessinent avec le scroll, les cotes apparaissent ensuite. */
function blueprint(svg: SVGSVGElement) {
  const paths = [...svg.querySelectorAll<SVGGeometryElement>('[data-draw]')];
  const labels = [...svg.querySelectorAll<SVGElement>('[data-cote]')];
  if (reduce) return;
  paths.forEach((p) => { const L = p.getTotalLength(); p.style.strokeDasharray = `${L}`; p.style.strokeDashoffset = `${L}`; });
  const tl = gsap.timeline({ scrollTrigger: { trigger: svg, start: 'top 80%', end: 'bottom 55%', scrub: 0.6 } });
  tl.to(paths, { strokeDashoffset: 0, ease: 'none', stagger: 0.08, duration: 1 })
    .from(labels, { opacity: 0, y: 6, stagger: 0.06, duration: 0.3 }, '-=0.6');
}

/* ---------- 5 · Image vue à travers le verre cannelé, découpée en arche ; l'arche s'ouvre au scroll ---------- */
const GLASS_IMG = `
varying vec2 vUv; uniform sampler2D tImg; uniform vec2 uRes, uImg, uLight; uniform float uOpen, uDpr, uColW;
vec3 src(vec2 uv){
  float ra = uRes.x / uRes.y, ri = uImg.x / uImg.y;
  vec2 sc = ra > ri ? vec2(1., ri / ra) : vec2(ra / ri, 1.);
  vec2 t = clamp((uv - .5) * sc + .5, 0., 1.); return texture2D(tImg, vec2(t.x, 1. - t.y)).rgb; }
` + GLASS_GLSL + `
void main(){ vec2 px = vUv * uRes;
  vec3 c = glassScene(px, uRes, vec4(0., uRes.x, uRes.y, -10.), uColW, 1., uOpen, uLight, uDpr);
  gl_FragColor = vec4(c * gWallMask, gWallMask); }`;

function glassImage(host: HTMLElement) {
  const img = host.tagName === 'IMG' ? host as HTMLImageElement : host.querySelector('img');
  if (!img) return;
  const wrap = document.createElement('span'); wrap.className = 'gl-wrap';
  if (getComputedStyle(img).position === 'absolute') wrap.style.cssText = 'position:absolute;inset:0';
  // un <picture> reste entier (sinon le navigateur perd ses <source> AVIF)
  const media: HTMLElement = img.parentElement?.tagName === 'PICTURE' ? img.parentElement : img;
  media.replaceWith(wrap); wrap.appendChild(media);
  const canvas = document.createElement('canvas'); canvas.setAttribute('aria-hidden', 'true'); wrap.appendChild(canvas);
  const g = makeGl(canvas, GLASS_IMG, { premultipliedAlpha: true }); if (!g) { canvas.remove(); return; }
  const { gl, loc } = g;
  const tex = gl.createTexture(); const open = { v: reduce ? 1 : 0 };
  const light = { x: 0.3, y: 0.7, tx: 0.3, ty: 0.7 };
  let ready = false, visible = false, raf = 0, dirty = true;
  const draw = () => {
    const k = Math.min(devicePixelRatio, 1.75); const [w, h] = fit(canvas, gl, k);
    light.x += (light.tx - light.x) * 0.08; light.y += (light.ty - light.y) * 0.08;
    gl.uniform2f(loc('uRes'), w, h); gl.uniform2f(loc('uImg'), img.naturalWidth, img.naturalHeight);
    gl.uniform2f(loc('uLight'), light.x, light.y); gl.uniform1f(loc('uOpen'), open.v);
    gl.uniform1f(loc('uDpr'), k); gl.uniform1f(loc('uColW'), Math.max(18, canvas.clientWidth / 14) * k);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  const loop = () => { raf = 0; if (!visible || !ready) return;
    const moving = Math.abs(light.tx - light.x) + Math.abs(light.ty - light.y) > 0.002;
    if (moving || dirty) { draw(); dirty = false; } if (moving) raf = requestAnimationFrame(loop); };
  const kick = () => { dirty = true; if (!raf) raf = requestAnimationFrame(loop); };
  const upload = () => {
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.uniform1i(loc('tImg'), 0); ready = true; wrap.classList.add('is-gl'); kick();
  };
  img.loading = 'eager';
  if (img.complete && img.naturalWidth) upload(); else img.addEventListener('load', upload, { once: true });
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) kick(); }, { rootMargin: '200px' }).observe(wrap);
  new ResizeObserver(kick).observe(wrap);
  if (!reduce) {
    gsap.fromTo(open, { v: 0 }, { v: 0.95, ease: 'none', onUpdate: kick, scrollTrigger: { trigger: wrap, start: 'top 90%', end: 'top 20%', scrub: true } });
    (host.closest('a, article, figure, section') || wrap).addEventListener('pointermove', (e: Event) => {
      const r = wrap.getBoundingClientRect(); const pe = e as PointerEvent;
      light.tx = (pe.clientX - r.left) / r.width; light.ty = 1 - (pe.clientY - r.top) / r.height; kick(); });
  }
}

/** Branche tout ce qui est déclaré dans le markup. */
export function initFx(root: ParentNode = document) {
  initVeil();
  root.querySelectorAll<HTMLElement>('[data-chars]').forEach(chars);
  root.querySelectorAll<HTMLElement>('[data-words]').forEach(wordsScrub);
  root.querySelectorAll<HTMLElement>('[data-blur]').forEach(blurIn);
  root.querySelectorAll<HTMLElement>('[data-arch]').forEach(arch);
  root.querySelectorAll<HTMLElement>('[data-curtain]').forEach(curtain);
  root.querySelectorAll<SVGSVGElement>('svg[data-blueprint]').forEach(blueprint);
  root.querySelectorAll<HTMLElement>('[data-glass]').forEach(glassImage);
  const handles = new Map<HTMLCanvasElement, LeatherHandle>();
  root.querySelectorAll<HTMLCanvasElement>('canvas[data-leather]').forEach((c) => { const h = leather(c); if (h) handles.set(c, h); });
  leathers = handles;
  (window as any).__leather = handles; // inspection (captures)
}

let leathers = new Map<HTMLCanvasElement, LeatherHandle>();
/** Poignée du cuir procédural d'un canvas[data-leather] (pour changer sa teinte depuis une page). */
export const leatherOf = (canvas: HTMLCanvasElement | null) => (canvas ? leathers.get(canvas) : undefined);
