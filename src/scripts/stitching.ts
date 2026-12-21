// Relief des coutures du sac, partagé par le modèle 3D (scene3d/) et le cuir éclairé à la souris (effects/leather.ts).
// Relevé sur les photos du sac : points de 3,3 mm en fil bleu nuit, presque continus, légèrement festonnés (le cuir gonfle
// entre deux trous) ; couture verticale = deux lignes à 2,9 mm d'un pli central, avec deux bourrelets lisses entre elles.
// Pas d'import de three.js ici : ce module est chargé sur toutes les pages.
import type { MeshStandardMaterial } from 'three';

// En mm, mêmes valeurs dans shoot-blender/scripts/sac.py.
/** Distance entre deux points. */
export const STITCH_PITCH = 3.3;
/** Distance entre le pli central d'une couture double et chacune de ses deux lignes. */
export const STITCH_LINE_OFFSET = 2.9;

/** Distances en mm, p en nombre de points (trou sur les entiers, milieu du point à 0,5). x > 0 : côté grain. */
export const STITCH_GLSL = `
float cAxe(float x, float p){ return x - .3 * abs(sin(3.14159 * p)) + .15; }              // distance au fil festonné
float cLigne(float x, float p){                                                             // sillon du fil, cuir qui gonfle entre les trous
  float d = cAxe(x, p), c = .5 - .5 * cos(6.28318 * p);
  return -.34 * exp(-d * d / .28) * (1.15 - .3 * c) + .26 * exp(-(x - 1.35) * (x - 1.35) / .9) * c; }
float cPli(float a, float h){ float u = min(abs(abs(a) / h * 2. - 1.), 1.); return .5 * (1. - u * u); } // deux bourrelets, pli au centre
`;

type StitchOptions = {
  lineOffset?: number;
  fold?: boolean;
  /** Taille d'un millimètre dans la scène : le relief garde sa hauteur quelle que soit l'échelle du modèle. */
  mmInScene: number;
};

/**
 * Coutures dans la matière `cuir` du sac : relief et ombre calculés au pixel, donc nets de près et sensibles à la lumière.
 * Coordonnées lues dans deux jeux d'UV (sac.py, `couture`) : uv1 = couture double, uv2 = ligne simple ;
 * x = distance en mm (50 = pas de couture), y = position en nombre de points.
 * `lineOffset` : distance de chaque ligne au centre ; `fold` : pli entre les deux lignes.
 */
export function addStitchRelief(
  material: MeshStandardMaterial,
  { lineOffset = STITCH_LINE_OFFSET, fold = true, mmInScene }: StitchOptions,
) {
  const offset = lineOffset.toFixed(2);
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nattribute vec2 uv1; attribute vec2 uv2; varying vec4 vCout;',
      )
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvCout = vec4(uv1, uv2);');
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
varying vec4 vCout;
${STITCH_GLSL}
float cHaut(vec4 q){ return cLigne(abs(q.x) - ${offset}, q.y) + cLigne(q.z, q.w)${fold ? ` + .35 * cPli(q.x, ${offset}) * step(abs(q.x), ${offset})` : ''}; }
// ombre du sillon : élargie et allégée quand un pixel couvre plus que le fil (pas de scintillement de loin)
float cOmbre(float d, float w, float px){ float s = sqrt(w * w + px * px * .3); return exp(-d * d / (s * s)) * w / s; }`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
vec2 cPx = vec2(length(vec2(dFdx(vCout.x), dFdy(vCout.x))), length(vec2(dFdx(vCout.z), dFdy(vCout.z))));
float cA = cOmbre(cAxe(abs(vCout.x) - ${offset}, vCout.y), .55, cPx.x), cB = cOmbre(cAxe(vCout.z, vCout.w), .55, cPx.y);
diffuseColor.rgb *= (1. - .72 * cA) * (1. - .72 * cB)${fold ? ' * (1. - .5 * cOmbre(vCout.x, .35, cPx.x))' : ''};`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
{ // bourrelets lisses : le grain s'efface entre les deux lignes
  ${fold ? `normal = normalize(mix(normal, nonPerturbedNormal, .8 * (1. - smoothstep(${(lineOffset - 0.6).toFixed(2)}, ${offset}, abs(vCout.x)))));` : ''}
  // calculé partout, sans branche : les dérivées d'écran y seraient indéfinies (traits parasites)
  const float E = .04; float h0 = cHaut(vCout);
  vec4 g = vec4(cHaut(vCout + vec4(E, 0., 0., 0.)), cHaut(vCout + vec4(0., E, 0., 0.)), cHaut(vCout + vec4(0., 0., E, 0.)), cHaut(vCout + vec4(0., 0., 0., E)));
  g = (g - h0) / E;
  vec3 sx = -dFdx(vViewPosition), sy = -dFdy(vViewPosition);
  vec3 r1 = cross(sy, normal), r2 = cross(normal, sx); float det = dot(sx, r1) * faceDirection;
  float k = uMm * (1. - smoothstep(.7, 2., min(cPx.x, cPx.y)));
  vec3 gr = sign(det) * (dot(g, dFdx(vCout)) * r1 + dot(g, dFdy(vCout)) * r2) * k;
  normal = normalize(abs(det) * normal - gr);
}`,
      )
      .replace('varying vec4 vCout;', 'varying vec4 vCout; uniform float uMm;');
    shader.uniforms.uMm = { value: mmInScene };
  };
  material.customProgramCacheKey = () => `couture-${lineOffset}-${fold}`;
  material.needsUpdate = true;
}
