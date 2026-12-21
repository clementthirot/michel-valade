// Fragment shader du cuir éclairé (leather.ts). La texture vient des photos de Clément (tools/textures/relief.py) :
// R,G = normale, B = détail de teinte. Le drapé (grandes ondulations) est calculé ici.
import { STITCH_GLSL, STITCH_LINE_OFFSET, STITCH_PITCH } from '../stitching';
import { NOISE } from './webgl';

export const LEATHER_SHADER =
  NOISE +
  STITCH_GLSL +
  `
varying vec2 vUv; uniform sampler2D tMap; uniform vec2 uRes, uLight; uniform vec3 uColor;
uniform float uTile, uBump, uSheen, uStitch, uSweep, uDrape, uWeave, uSmooth; uniform vec3 uSeam; // uSeam : axe de la couture, ligne de l'ourlet (px), px par mm
float drape(vec2 p){ vec2 q = p + .6 * vec2(fbm(p * .5), fbm(p * .5 + 3.7)); return fbm(q * .7) + .35 * sin(q.x * 1.3 + q.y * .6); }
// couture du sac, en mm : m.x = distance au pli vertical, m.y = hauteur au-dessus de la ligne de l'ourlet
const float CH = ${STITCH_LINE_OFFSET.toFixed(2)}, CP = ${STITCH_PITCH.toFixed(2)};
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
