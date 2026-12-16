// Effets « creative coding » v4 : voile de bruit fractal, cuir procédural, reveals de texte,
// transitions de sections et plans d'architecte. WebGL brut (pas de three.js) pour rester léger.
// Règles de perf : résolution plafonnée, rendu coupé hors écran / onglet caché,
// une seule image fixe en prefers-reduced-motion.
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';
import { GLASS_GLSL } from './glass-glsl';
gsap.registerPlugin(ScrollTrigger, SplitText);

const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const coarse = matchMedia('(pointer: coarse)').matches;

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
const hex3 = (hex: string) => { const n = parseInt(hex.replace('#', ''), 16); return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; };

const NOISE = `
float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
vec2 h22(vec2 p){ float n = h21(p); return vec2(n, h21(p + n)); }
float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); vec2 u = f*f*(3.-2.*f);
  return mix(mix(h21(i), h21(i+vec2(1,0)), u.x), mix(h21(i+vec2(0,1)), h21(i+vec2(1,1)), u.x), u.y); }
float fbm(vec2 p){ float a = .5, s = 0.; mat2 m = mat2(1.6, 1.2, -1.2, 1.6); for (int i = 0; i < 5; i++){ s += a * vnoise(p); p = m * p; a *= .5; } return s; }
`;

/* ---------- 1 · Voile : bruit fractal à domaine déformé + grain filmique ---------- */
const VEIL = NOISE + `
varying vec2 vUv; uniform vec2 uRes; uniform float uTime, uScroll, uVel, uDark;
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
  float a = veil * mix(.09, .06, uDark) + abs(g) * .06;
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
    gl.uniform1f(loc('uDark'), 1);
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

/* ---------- 2 · Cuir procédural : grain cellulaire, relief, reflet doux qui suit le pointeur ---------- */
const LEATHER = NOISE + `
varying vec2 vUv; uniform vec2 uRes, uLight; uniform vec3 uColor; uniform float uTime, uScale, uSheen, uStitch, uSweep;
// Voronoi : distance aux deux cellules les plus proches -> plis du grain pleine fleur
vec2 vor(vec2 p){ vec2 i = floor(p), f = fract(p); float d1 = 8., d2 = 8.;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++){ vec2 g = vec2(x, y); vec2 o = h22(i + g); vec2 r = g + o - f; float d = dot(r, r);
    if (d < d1){ d2 = d1; d1 = d; } else if (d < d2) d2 = d; }
  return vec2(sqrt(d1), sqrt(d2)); }
// grain fin : plis cellulaires minuscules, à peine en relief (pleine fleur, pas croco)
float grain(vec2 p){
  vec2 w = p + .25 * vec2(vnoise(p * .5), vnoise(p * .5 + 7.1));
  vec2 v = vor(w); float crease = smoothstep(0., .3, v.y - v.x);
  return crease + vnoise(p * 3.1) * .35;
}
// drapé : grandes ondulations douces de la peau
float drape(vec2 p){ vec2 q = p + .6 * vec2(fbm(p * .5), fbm(p * .5 + 3.7)); return fbm(q * .7) + .35 * sin(q.x * 1.3 + q.y * .6); }
void main(){
  vec2 asp = vec2(uRes.x / uRes.y, 1.);
  vec2 p = vUv * asp * 2.2;
  vec2 gp = vUv * asp * uScale * 15.;
  float E = .03, e = .015;
  vec2 dM = vec2(drape(p + vec2(E, 0.)) - drape(p - vec2(E, 0.)), drape(p + vec2(0., E)) - drape(p - vec2(0., E))) / (2. * E);
  float g0 = grain(gp);
  vec2 dG = vec2(grain(gp + vec2(e, 0.)) - grain(gp - vec2(e, 0.)), grain(gp + vec2(0., e)) - grain(gp - vec2(0., e))) / (2. * e);
  vec3 n = normalize(vec3(-dM * .32 - dG * .0035, 1.));
  float h = drape(p) * .5 + g0 * .08;
  vec3 L = normalize(vec3((uLight - vUv) * asp * 1.4, .9));
  vec3 V = vec3(0., 0., 1.); vec3 H = normalize(L + V);
  float diff = clamp(dot(n, L), 0., 1.);
  float spec = pow(clamp(dot(n, H), 0., 1.), 10.) * .14 * (1.1 - dot(uColor, vec3(.33)));               // satiné, jamais brillant
  float fres = pow(1. - clamp(dot(n, V), 0., 1.), 3.);
  // balayage de lumière lié au scroll
  float sweep = exp(-pow((vUv.x + vUv.y * .4 - uSweep) * 3.2, 2.)) * .35;
  vec3 base = uColor * (.78 + .22 * h) * (1. - (1. - g0) * .035);
  vec3 col = base * (.45 + .65 * diff) + vec3(1., .96, .9) * (spec + sweep * spec * 4.) + uColor * fres * uSheen;
  col += sweep * .06;
  // couture sellier optionnelle (points obliques en bas)
  if (uStitch > .5){ float y = vUv.y - .14; float line = smoothstep(.006, .0, abs(y));
    float dash = step(.45, fract((vUv.x * asp.x) * 26. + y * 40.)); col = mix(col, uColor * 1.25 + .08, line * dash * .9);
    col *= 1. - smoothstep(.02, .0, abs(y - .012)) * .12; }
  float vig = smoothstep(1.25, .25, length((vUv - .5) * vec2(1.2, 1.)));
  gl_FragColor = vec4(col * (.75 + .25 * vig), 1.);
}`;

export type LeatherHandle = { setColor: (hex: string, d?: number) => void; el: HTMLCanvasElement };
export function leather(canvas: HTMLCanvasElement): LeatherHandle | null {
  const g = makeGl(canvas, LEATHER, { alpha: false }); if (!g) return null;
  const { gl, loc } = g;
  const col = { v: hex3(canvas.dataset.leather || '#8b5a36') };
  const light = { x: 0.7, y: 0.75, tx: 0.7, ty: 0.75 };
  const sweep = { v: -0.6 };
  const scale = Number(canvas.dataset.scale || 7);
  let visible = false, raf = 0, dirty = true;
  const draw = () => {
    const [w, h] = fit(canvas, gl, Math.min(devicePixelRatio, coarse ? 1.25 : 1.5));
    light.x += (light.tx - light.x) * 0.06; light.y += (light.ty - light.y) * 0.06;
    gl.uniform2f(loc('uRes'), w, h); gl.uniform2f(loc('uLight'), light.x, light.y);
    gl.uniform3fv(loc('uColor'), col.v); gl.uniform1f(loc('uScale'), scale);
    gl.uniform1f(loc('uSheen'), 0.35); gl.uniform1f(loc('uStitch'), canvas.dataset.stitch ? 1 : 0);
    gl.uniform1f(loc('uSweep'), sweep.v); gl.uniform1f(loc('uTime'), performance.now() / 1000);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  const loop = () => {
    raf = 0; if (!visible) return;
    const moving = Math.abs(light.tx - light.x) + Math.abs(light.ty - light.y) > 0.001;
    if (moving || dirty) { draw(); dirty = false; }
    raf = requestAnimationFrame(loop);
  };
  const kick = () => { dirty = true; if (!raf && visible) raf = requestAnimationFrame(loop); };
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) kick(); }, { rootMargin: '100px' }).observe(canvas);
  new ResizeObserver(kick).observe(canvas);
  const host = (canvas.closest('[data-leather-host]') as HTMLElement) || canvas;
  if (!reduce) {
    host.addEventListener('pointermove', (e) => { const r = canvas.getBoundingClientRect(); light.tx = (e.clientX - r.left) / r.width; light.ty = 1 - (e.clientY - r.top) / r.height; kick(); });
    host.addEventListener('pointerleave', () => { light.tx = 0.7; light.ty = 0.75; kick(); });
    gsap.fromTo(sweep, { v: -0.6 }, { v: 1.9, ease: 'none', onUpdate: kick, scrollTrigger: { trigger: canvas, start: 'top bottom', end: 'bottom top', scrub: true } });
  } else sweep.v = 0.7;
  return {
    el: canvas,
    setColor: (hex, d = 0.9) => { const to = hex3(hex); if (reduce) { col.v = to; kick(); return; }
      const from = { r: col.v[0], g: col.v[1], b: col.v[2] };
      gsap.to(from, { r: to[0], g: to[1], b: to[2], duration: d, ease: 'expo.out', onUpdate: () => { col.v = [from.r, from.g, from.b]; kick(); } }); },
  };
}

/* ---------- 3 · Texte ---------- */
const fontsReady: Promise<unknown> = (document as any).fonts?.ready ?? Promise.resolve();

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
/** Parallaxe douce (≤ 8 %) sur les rendus. */
function parallax(el: HTMLElement) {
  if (reduce) return;
  const k = Number(el.dataset.parallax || 8);
  gsap.fromTo(el, { yPercent: -k }, { yPercent: k, ease: 'none', scrollTrigger: { trigger: el.parentElement || el, start: 'top bottom', end: 'bottom top', scrub: true } });
}
/** Masque de révélation d'image (rideau horizontal), puis léger dézoom. */
function mask(el: HTMLElement) {
  if (reduce) return;
  const img = el.querySelector('img, canvas');
  gsap.timeline({ scrollTrigger: { trigger: el, start: 'top 82%', once: true } })
    .fromTo(el, { clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0% 0 0)', duration: 1.5, ease: 'expo.inOut' })
    .fromTo(img, { scale: 1.25 }, { scale: 1, duration: 2, ease: 'expo.out' }, 0.2);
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
  img.replaceWith(wrap); wrap.appendChild(img);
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
  root.querySelectorAll<HTMLElement>('[data-arch]').forEach(arch);
  root.querySelectorAll<HTMLElement>('[data-curtain]').forEach(curtain);
  root.querySelectorAll<SVGSVGElement>('svg[data-blueprint]').forEach(blueprint);
  root.querySelectorAll<HTMLElement>('[data-parallax]').forEach(parallax);
  root.querySelectorAll<HTMLElement>('[data-mask]').forEach(mask);
  root.querySelectorAll<HTMLElement>('[data-glass]').forEach(glassImage);
  const handles = new Map<HTMLCanvasElement, LeatherHandle>();
  root.querySelectorAll<HTMLCanvasElement>('canvas[data-leather]').forEach((c) => { const h = leather(c); if (h) handles.set(c, h); });
  (window as any).__leather = handles;
  return { leathers: handles };
}
