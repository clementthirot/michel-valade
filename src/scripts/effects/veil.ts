// Voile de bruit fractal et grain filmique, posé sur toute la page.
import { reduce } from '../env';
import { createShaderCanvas, NOISE, type ShaderCanvas } from './webgl';

const FRAGMENT_SHADER =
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

const FRAME_MS = 33; // ~30 images par seconde suffisent pour un voile lent
const HALF_RESOLUTION = 0.5;

export function initVeil() {
  const canvas = document.createElement('canvas');
  canvas.id = 'fx-veil';
  canvas.setAttribute('aria-hidden', 'true');
  document.body.appendChild(canvas);
  const shader = createShaderCanvas(canvas, FRAGMENT_SHADER);
  if (!shader) {
    canvas.remove();
    return;
  }
  document.documentElement.classList.add('has-veil');
  shader.gl.enable(shader.gl.BLEND);
  shader.gl.blendFunc(shader.gl.SRC_ALPHA, shader.gl.ONE_MINUS_SRC_ALPHA);

  const draw = createVeilPainter(shader);
  if (reduce) {
    draw();
    addEventListener('resize', draw);
  } else {
    animateWhileVisible(draw);
  }
}

function createVeilPainter({ gl, uniform, resize, draw }: ShaderCanvas) {
  const startTime = performance.now();
  let lastScroll = scrollY;
  let velocity = 0;
  return () => {
    const [width, height] = resize(Math.min(devicePixelRatio, 1.5) * HALF_RESOLUTION);
    const scrolled = Math.abs(scrollY - lastScroll);
    lastScroll = scrollY;
    velocity += (Math.min(scrolled, 120) / 120 - velocity) * 0.08;
    gl.uniform2f(uniform('uRes'), width, height);
    gl.uniform1f(uniform('uTime'), (performance.now() - startTime) / 1000);
    gl.uniform1f(uniform('uScroll'), scrollY / innerHeight);
    gl.uniform1f(uniform('uVel'), velocity);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    draw();
  };
}

function animateWhileVisible(draw: () => void) {
  let frame = 0;
  let elapsed = 0;
  let previous = performance.now();
  const loop = (now: number) => {
    frame = requestAnimationFrame(loop);
    elapsed += now - previous;
    previous = now;
    if (elapsed < FRAME_MS) return;
    elapsed = 0;
    draw();
  };
  const start = () => {
    if (frame) return;
    previous = performance.now();
    frame = requestAnimationFrame(loop);
  };
  const stop = () => {
    cancelAnimationFrame(frame);
    frame = 0;
  };
  document.addEventListener('visibilitychange', () => (document.hidden ? stop() : start()));
  start();
}
