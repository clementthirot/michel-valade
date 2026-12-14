// Verre cannelé (reeded glass) partagé par le header three.js (glass.ts) et les images (fx.ts).
// L'hôte définit `vec3 src(vec2 uv)` AVANT ce bloc : ce que l'on voit derrière le verre.
// Coordonnées en pixels du tampon, y vers le haut.
export const GLASS_GLSL = /* glsl */ `
float gh(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float gn(vec2 p){ vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3. - 2. * f);
  return mix(mix(gh(i), gh(i + vec2(1, 0)), u.x), mix(gh(i + vec2(0, 1)), gh(i + vec2(1, 1)), u.x), u.y); }
// arc : pieds à baseY, sommet à topY, rayon = demi-largeur
float sdArch(vec2 p, float cx, float hw, float topY, float baseY){
  float spring = topY - hw; vec2 q = vec2(p.x - cx, p.y - spring);
  if (q.y > 0.) return length(q) - hw;
  return max(abs(q.x) - hw, baseY - p.y);
}
// petit spectre pour la dispersion du prisme
vec3 spectral(float x){ return clamp(vec3(abs(x * 6. - 3.) - 1., 2. - abs(x * 6. - 2.), 2. - abs(x * 6. - 4.)), 0., 1.); }

vec3 fluted(vec2 px, vec2 res, float cx, float hw, float colW, float bend, float k, vec2 light, float dpr){
  float s = clamp((px.x - cx) / hw, -1., 1.);
  float c = mix(s, sin(s * 1.35) / sin(1.35), bend);            // mur cintré : colonnes resserrées vers les bords
  float col = c * hw / colW;
  float f = fract(col); float n = f * 2. - 1.;                   // normale de la lentille dans la colonne
  float wob = (gn(vec2(floor(col) * 3.1, px.y / (160. * dpr))) - .5) * .22;
  float off = -(n * .8 + wob) * k * colW * 1.1;
  vec3 acc = vec3(0.);
  for (int i = 0; i < 6; i++){
    float fi = float(i);
    vec2 j = vec2(gh(vec2(fi, 1.7)) - .5, fi / 5. - .5) * vec2(5., 16.) * dpr;   // léger dépoli
    vec2 b = px + j;
    acc.r += src((b + vec2(off * 1.07, 0.)) / res).r;            // dispersion : le rouge dévie moins
    acc.g += src((b + vec2(off, 0.)) / res).g;
    acc.b += src((b + vec2(off * .93, 0.)) / res).b;
  }
  vec3 g = acc / 6.;
  float groove = pow(abs(n), 10.);
  float ridge = exp(-pow((f - .32 - (light.x - .5) * .2) * 8., 2.));
  float band = 1. - smoothstep(0., .55, abs(px.y / res.y - light.y));
  g = g * (1. - groove * .28) + vec3(1.) * ridge * (.05 + .14 * band);
  g += (spectral(fract(f * 1.2 + .15)) - .5) * groove * .08;           // franges prismatiques au creux des cannelures
  return mix(g, vec3(.95, .95, .94), .07 + groove * .06);         // teinte blanche du verre
}

float gWallMask;
vec3 glassScene(vec2 px, vec2 res, vec4 wall, float colW, float show, float open, vec2 light, float dpr){
  vec3 clear = src(px / res);
  float cx = (wall.x + wall.y) * .5, hw = (wall.y - wall.x) * .5;
  float dW = sdArch(px, cx, hw, wall.z, wall.w);
  float inW = 1. - smoothstep(-dpr, dpr, dW);
  // apparition : les colonnes montent l'une après l'autre
  float ci = floor((px.x - wall.x) / colW); float nc = max(1., (wall.y - wall.x) / colW);
  float rise = clamp(show * 1.7 - ci / nc * .7, 0., 1.); rise = 1. - pow(1. - rise, 3.);
  float inR = step(px.y, mix(wall.w, wall.z + 2. * dpr, rise));
  // ouverture en arc : une porte qui s'élargit, puis dépasse le mur
  float s1 = smoothstep(0., .6, open), s2 = smoothstep(.6, 1., open);
  float ohw = hw * (.62 * s1 + 1.2 * s2);
  float otop = mix(wall.w, wall.z - .12 * (wall.z - wall.w), s1) + s2 * res.y;
  float dA = sdArch(px, cx, ohw, otop, wall.w - 10.);
  float hasA = step(.5, ohw);
  float inA = (1. - smoothstep(-dpr, dpr, dA)) * hasA;
  float m = inW * inR * (1. - inA);
  gWallMask = inW * inR;
  vec3 g = fluted(px, res, cx, hw, colW, .25 + .75 * s1, mix(1., .7, s1), light, dpr);
  vec3 c = mix(clear, g, m);
  // filet d'acier poli sur le bord du mur et de l'arche
  float rim = (1. - smoothstep(0., 1.2 * dpr, abs(dW))) * inR * (1. - inA) * (1. - s2) + (1. - smoothstep(0., 1.2 * dpr, abs(dA))) * inW * inR * hasA;
  return mix(c, vec3(.62, .63, .64), clamp(rim, 0., 1.) * .9);
}
`;
