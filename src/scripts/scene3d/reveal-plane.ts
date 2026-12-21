// Révélation d'une pièce de bas en haut : un plan de coupe monte, suivi par un anneau laiton.
import * as THREE from 'three';
import { gsap } from '../gsap';
import { reduce } from '../env';
import { FLOOR_Y } from './scale';

const ABOVE_EVERYTHING = 10;

export class RevealPlane {
  readonly plane = new THREE.Plane(new THREE.Vector3(0, -1, 0), ABOVE_EVERYTHING);
  readonly ring = createRing();

  play(object: THREE.Object3D, duration: number) {
    if (reduce) return;
    const { plane, ring } = this;
    const box = new THREE.Box3().setFromObject(object);
    const size = box.getSize(new THREE.Vector3());
    const center = box.getCenter(new THREE.Vector3());
    const cut = { height: FLOOR_Y - 0.01 };
    plane.constant = cut.height;
    ring.position.set(center.x, FLOOR_Y, center.z);
    ring.scale.setScalar((Math.max(size.x, size.z) * 1.05) / 0.88);
    ring.visible = true;

    gsap
      .timeline({
        onComplete: () => {
          plane.constant = ABOVE_EVERYTHING;
          ring.visible = false;
        },
      })
      .to(
        cut,
        {
          height: box.max.y + 0.02,
          duration,
          ease: 'expo.out',
          onUpdate: () => {
            plane.constant = ring.position.y = cut.height;
          },
        },
        0,
      )
      .fromTo(
        ring.material,
        { opacity: 0.6 },
        { opacity: 0, duration: duration * 0.9, ease: 'power2.in' },
        0,
      );
  }
}

function createRing() {
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.44, 0.447, 128),
    new THREE.MeshBasicMaterial({
      color: '#B59A6A',
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      toneMapped: false,
    }),
  );
  ring.rotation.x = -Math.PI / 2;
  ring.visible = false;
  return ring;
}
