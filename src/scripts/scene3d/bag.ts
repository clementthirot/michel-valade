// Le sac dans la scène : son coloris, son couvercle, sa bandoulière et ses poses (ouvert, retourné).
import * as THREE from 'three';
import { gsap } from '../gsap';
import { reduce } from '../env';
import { DEG_TO_RAD } from '../../lib/math';
import { addStitchRelief } from '../stitching';
import { Strap, type StrapObstacles } from './strap';

const LID_OPEN = -104 * DEG_TO_RAD;
const LID_OVERSHOOT = -109 * DEG_TO_RAD;
const UPSIDE_DOWN = -105 * DEG_TO_RAD;
const LIFT = 0.34;
const THREAD_COLOR = new THREE.Color(0.022, 0.022, 0.055);

export class Bag {
  private leathers: { material: THREE.MeshStandardMaterial; originalColor: THREE.Color }[];
  private strap?: Strap;
  private restY?: number;

  /** Un sac de secours n'a ni cuir à teinter, ni couvercle, ni bandoulière. */
  constructor(
    readonly object: THREE.Object3D,
    leathers: THREE.MeshStandardMaterial[] = [],
    mmInScene = 0,
    private lid?: THREE.Object3D,
  ) {
    this.leathers = leathers.map((material) => ({
      material,
      originalColor: material.color.clone(),
    }));
    leathers.forEach((material) => addStitchRelief(material, { mmInScene }));
  }

  update(dt: number) {
    this.strap?.update(dt);
  }

  /** Accroche la bandoulière une fois le sac posé ; elle est déjà retombée quand il apparaît. Renvoie l'objet à afficher. */
  attachStrap(obstacles: StrapObstacles) {
    const left = this.object.getObjectByName('attache_g');
    const right = this.object.getObjectByName('attache_d');
    if (!left || !right || !this.leathers.length) return undefined;
    const leather = this.leathers[0].material;
    const materials = { leather, metal: this.findMetal() ?? leather, thread: THREAD_COLOR };
    this.strap = new Strap({ model: left.parent!, left, right }, materials, obstacles);
    return this.strap.object;
  }

  private findMetal() {
    let metal: THREE.Material | undefined;
    this.object.traverse((child) => {
      const { material } = child as THREE.Mesh<THREE.BufferGeometry, THREE.Material>;
      if (material?.name === 'metal') metal = material;
    });
    return metal;
  }

  /** Coloris : hex, ou null pour la couleur d'origine du modèle. */
  setTint(hex: string | null, duration = 0.8) {
    for (const { material, originalColor } of this.leathers) {
      const { r, g, b } = hex ? new THREE.Color(hex) : originalColor;
      gsap.to(material.color, { r, g, b, duration: reduce ? 0 : duration, ease: 'power2.inOut' });
    }
  }

  /** Sous la lumière de la chaise, plus forte, le cuir est assombri pour garder sa teinte et son grain. */
  adaptToChairLight() {
    for (const { material, originalColor } of this.leathers) {
      material.color.multiplyScalar(0.6);
      originalColor.copy(material.color);
      material.envMapIntensity = 0.7;
    }
  }

  /**
   * Couvercle, comme une main le ferait : il se soulève, ralentit en haut et retombe un peu sur sa charnière ;
   * à la fermeture il accélère et se pose avec un léger rebond.
   */
  setOpen(open: boolean) {
    if (!this.lid) return;
    const { rotation } = this.lid;
    gsap.killTweensOf(rotation);
    if (reduce) {
      rotation.x = open ? LID_OPEN : 0;
      return;
    }
    const timeline = gsap.timeline();
    if (open) {
      timeline
        .to(rotation, { x: LID_OVERSHOOT, duration: 1.35, ease: 'power2.inOut' })
        .to(rotation, { x: LID_OPEN, duration: 0.6, ease: 'sine.out' })
        .call(() => this.strap?.nudge(0.35), [], 0.15);
    } else {
      timeline
        .to(rotation, { x: -1.5 * DEG_TO_RAD, duration: 1, ease: 'power2.in' })
        .to(rotation, { x: 0, duration: 0.28, ease: 'power1.out' })
        .call(() => this.strap?.nudge(0.8), [], 1);
    }
  }

  /** Dessous du sac : il se soulève et bascule vers la caméra, puis se repose. */
  setUpsideDown(upsideDown: boolean) {
    const { position, rotation } = this.object;
    this.restY ??= position.y;
    gsap.killTweensOf([position, rotation]);
    this.releaseStrap();
    const timeline = gsap.timeline();
    if (upsideDown) {
      timeline
        .to(position, { y: this.restY + LIFT, duration: 1.1, ease: 'power2.inOut' }, 0)
        .to(rotation, { x: UPSIDE_DOWN, duration: 1.3, ease: 'power2.inOut' }, 0.15);
    } else {
      timeline
        .to(rotation, { x: 0, duration: 1.1, ease: 'power2.inOut' }, 0)
        .to(position, { y: this.restY, duration: 1, ease: 'power2.inOut' }, 0.25);
      this.bringStrapBack(timeline);
    }
    if (!reduce) return;
    timeline.progress(1);
    if (!upsideDown) this.strap?.settle();
  }

  private releaseStrap() {
    if (!this.strap) return;
    gsap.killTweensOf(this.strap);
    this.strap.hold = 0;
  }

  /** La bandoulière, tombée derrière, repasse d'un bloc au-dessus du sac, se repose devant, puis redevient libre. */
  private bringStrapBack(timeline: gsap.core.Timeline) {
    if (!this.strap) return;
    timeline
      .fromTo(this.strap, { swing: 3.5 }, { swing: 0, duration: 1.5, ease: 'power2.inOut' }, 0.15)
      .to(this.strap, { hold: 1, duration: 0.5, ease: 'power1.in' }, 0.1)
      .to(this.strap, { hold: 0, duration: 0.5, ease: 'power1.out' }, 1.75);
  }
}
