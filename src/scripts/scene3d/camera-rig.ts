// Caméra pilotée en coordonnées sphériques autour d'un point visé.
import * as THREE from 'three';
import { gsap } from '../gsap';
import { reduce } from '../env';
import { DEG_TO_RAD } from '../../lib/math';

/** theta : azimut depuis +z vers +x ; phi : élévation (degrés) ; r : distance ; tx, ty, tz : point visé. */
export type CameraView = {
  theta: number;
  phi: number;
  r: number;
  tx: number;
  ty: number;
  tz: number;
  fov: number;
};

const DRIFT_PERIOD_MS = 12000;

export class CameraRig {
  readonly camera = new THREE.PerspectiveCamera(32, 1, 0.02, 50);
  view: CameraView = { theta: 25, phi: 8, r: 4.4, tx: 0, ty: 0.05, tz: 0, fov: 32 };
  /** Balancement lent de l'azimut, en degrés (0 = immobile). */
  drift = 0;
  /** Décalage de l'image, en fraction du cadre : shiftX négatif = pièce vers la droite, shiftY positif = vers le haut. */
  shiftX = 0;
  shiftY = 0;

  readonly target = new THREE.Vector3();
  /** Azimut réel de la dernière image, balancement compris (radians). */
  azimuth = 0;
  private startTime = performance.now();

  update(width: number, height: number) {
    const { theta, phi, r, tx, ty, tz, fov } = this.view;
    const phase = ((performance.now() - this.startTime) / DRIFT_PERIOD_MS) * Math.PI * 2;
    this.azimuth = (theta + this.drift * Math.sin(phase)) * DEG_TO_RAD;
    const elevation = phi * DEG_TO_RAD;
    const distance = r * this.portraitFactor();
    this.target.set(tx, ty, tz);
    this.camera.position.set(
      tx + distance * Math.cos(elevation) * Math.sin(this.azimuth),
      ty + distance * Math.sin(elevation),
      tz + distance * Math.cos(elevation) * Math.cos(this.azimuth),
    );
    this.camera.lookAt(this.target);
    this.camera.fov = fov;
    if (this.shiftX || this.shiftY) {
      const offsetX = this.shiftX * width;
      const offsetY = this.shiftY * height;
      this.camera.setViewOffset(width, height, offsetX, offsetY, width, height);
    } else {
      this.camera.clearViewOffset();
    }
    this.camera.updateProjectionMatrix();
  }

  /** Va vers une vue en tournant par le chemin le plus court. */
  moveTo(view: Partial<CameraView>) {
    const target = { ...view };
    if (view.theta !== undefined) {
      const turn = ((((view.theta - this.view.theta) % 360) + 540) % 360) - 180;
      target.theta = this.view.theta + turn;
    }
    gsap.to(this.view, {
      ...target,
      duration: reduce ? 0 : 1.4,
      ease: 'expo.inOut',
      overwrite: 'auto',
    });
  }

  /** Dans un cadre en hauteur, la caméra recule pour garder la pièce entière. */
  private portraitFactor() {
    const { aspect } = this.camera;
    return aspect < 1 ? 0.85 / Math.max(aspect, 0.55) : 1;
  }
}
