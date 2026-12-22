// Le croquis (chaise et sac au trait, data/croquis.json) vu par la caméra de l'ouverture : il se superpose au modèle 3D.
import croquis from '../../data/croquis.json';
import { DEG_TO_RAD } from '../../lib/math';
import type { CameraView } from '../scene3d/camera-rig';
import { portraitFactor } from '../scene3d/portrait';

const MILLIMETER = 0.001;

/** Un attribut `d` par trait, en px dans un cadre de la taille donnée. */
export function projectSketch(view: CameraView, width: number, height: number): string[] {
  const project = createProjection(view, width, height);
  return croquis.map((line) => {
    const points = [];
    for (let i = 0; i < line.length; i += 3)
      points.push(project(line[i], line[i + 1], line[i + 2]));
    return `M${points.join('L')}`;
  });
}

/** Même calcul que CameraRig.update, sans charger three.js. */
function createProjection(view: CameraView, width: number, height: number) {
  const { theta, phi, r, tx, ty, tz, fov } = view;
  const distance = r * portraitFactor(width / height);
  const focal = height / 2 / Math.tan((fov / 2) * DEG_TO_RAD);
  const [sinTheta, cosTheta] = [Math.sin(theta * DEG_TO_RAD), Math.cos(theta * DEG_TO_RAD)];
  const [sinPhi, cosPhi] = [Math.sin(phi * DEG_TO_RAD), Math.cos(phi * DEG_TO_RAD)];

  return (xMm: number, yMm: number, zMm: number) => {
    const [x, y, z] = [xMm * MILLIMETER - tx, yMm * MILLIMETER - ty, zMm * MILLIMETER - tz];
    const towardsCamera = x * sinTheta + z * cosTheta;
    const right = x * cosTheta - z * sinTheta;
    const up = y * cosPhi - towardsCamera * sinPhi;
    const depth = distance - (towardsCamera * cosPhi + y * sinPhi);
    const screenX = width / 2 + (right * focal) / depth;
    const screenY = height / 2 - (up * focal) / depth;
    return `${screenX.toFixed(1)} ${screenY.toFixed(1)}`;
  };
}
