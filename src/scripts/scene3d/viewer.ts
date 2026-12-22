// Scène 3D : le rendu, la caméra et la pièce affichée. Une page crée un seul Viewer.
import * as THREE from 'three';
import type { Hotspot, ModelSpec } from '../../data/pieces';
import { mobile, params } from '../env';
import type { Bag } from './bag';
import { CameraRig } from './camera-rig';
import { logClickedPoint } from './debug';
import { HotspotLayer } from './hotspots';
import { ModelLoader } from './models';
import { RevealPlane } from './reveal-plane';
import { CHAIR_HEIGHT, FLOOR_Y } from './scale';
import { BAG_LOOK, createCastShadow, createContactShadow, Studio } from './studio';

const DEFAULT_SEAT_Y = FLOOR_Y + 0.45 * CHAIR_HEIGHT;

export class Viewer {
  readonly renderer: THREE.WebGLRenderer;
  readonly rig = new CameraRig();
  /** Ombre portée par la clé, et tache d'ombre douce sous la pièce. */
  readonly castShadow = createCastShadow();
  readonly contactShadow = createContactShadow();
  hotspots?: HotspotLayer;

  private scene = new THREE.Scene();
  private studio: Studio;
  private revealPlane = new RevealPlane();
  private models = new ModelLoader(this.revealPlane.plane);
  private bag?: Bag;
  private visible = true;

  constructor(private container: HTMLElement) {
    this.renderer = createRenderer();
    container.appendChild(this.renderer.domElement);
    this.studio = new Studio(this.renderer, this.scene);
    this.scene.add(this.castShadow, this.contactShadow, this.revealPlane.ring);
    new ResizeObserver(() => this.resize()).observe(container);
    new IntersectionObserver((entries) => {
      this.visible = entries[entries.length - 1].isIntersecting;
    }).observe(container);
    this.resize();
    this.startLoop();
    if (params.get('debug') === 'hs') logClickedPoint(this.renderer, this.rig.camera, this.scene);
  }

  /** Accueil : le sac posé sur l'assise de la chaise. Renvoie la chaise. */
  async showDuo(chairSpec: ModelSpec, bagSpec: ModelSpec, onProgress?: (fraction: number) => void) {
    this.contactShadow.scale.setScalar(0.75);
    const loaded = { chair: 0, bag: 0 };
    const track = (piece: keyof typeof loaded) => (fraction: number) => {
      loaded[piece] = fraction;
      onProgress?.((loaded.chair + loaded.bag) / 2);
    };
    const [chair, bag] = await Promise.all([
      this.models.loadChair(chairSpec, track('chair')),
      this.models.loadBag(bagSpec, track('bag')).then((bag) => this.placeBagOnSeat(bag)),
    ]);
    this.scene.add(chair);
    const seatY = findSeatHeight(chair);
    bag.object.position.y = seatY;
    this.addStrap(bag, [seatBox(chair, seatY)]);
    return chair;
  }

  /** Fiche produit : une pièce seule. */
  async showPiece(spec: ModelSpec) {
    if (spec.kind === 'chaise') {
      const chair = await this.models.loadChair(spec);
      this.contactShadow.scale.setScalar(0.75);
      this.scene.add(chair);
      return chair;
    }
    this.studio.applyLook(BAG_LOOK);
    this.bag = await this.models.loadBag(spec);
    this.contactShadow.scale.setScalar(0.5);
    this.bag.object.position.y = FLOOR_Y;
    this.bag.object.rotation.y = -0.35;
    this.scene.add(this.bag.object);
    this.addStrap(this.bag, []);
    return this.bag.object;
  }

  /** Dévoile une pièce de bas en haut. */
  reveal(object: THREE.Object3D, duration: number) {
    this.revealPlane.play(object, duration);
  }

  addHotspots(piece: THREE.Object3D, list: Hotspot[], onSelect: (index: number) => void) {
    this.hotspots = new HotspotLayer(this.container, piece, list, onSelect);
  }

  setBagTint(hex: string | null, duration?: number) {
    this.bag?.setTint(hex, duration);
  }

  setBagOpen(open: boolean) {
    this.bag?.setOpen(open);
  }

  setBagUpsideDown(upsideDown: boolean) {
    this.bag?.setUpsideDown(upsideDown);
  }

  private placeBagOnSeat(bag: Bag) {
    bag.object.rotation.y = 0.3;
    bag.object.position.set(0, DEFAULT_SEAT_Y, 0.04);
    bag.adaptToChairLight();
    this.scene.add(bag.object);
    this.bag = bag;
    return bag;
  }

  private addStrap(bag: Bag, boxes: THREE.Box3[]) {
    const strap = bag.attachStrap({ floorY: FLOOR_Y, boxes });
    if (strap) this.scene.add(strap);
  }

  private resize() {
    const { clientWidth, clientHeight } = this.container;
    if (!clientWidth || !clientHeight) return;
    this.renderer.setSize(clientWidth, clientHeight, false);
    this.rig.camera.aspect = clientWidth / clientHeight;
    this.updateCamera();
  }

  private updateCamera() {
    this.rig.update(this.container.clientWidth || 1, this.container.clientHeight || 1);
    this.studio.aimKeyLight(this.rig.target, this.rig.azimuth);
  }

  private startLoop() {
    let previous = performance.now();
    const loop = () => {
      requestAnimationFrame(loop);
      const now = performance.now();
      const dt = (now - previous) / 1000;
      previous = now;
      if (this.visible) this.renderFrame(dt);
    };
    loop();
  }

  private renderFrame(dt: number) {
    this.bag?.update(dt);
    this.updateCamera();
    this.renderer.render(this.scene, this.rig.camera);
    this.hotspots?.update(this.rig.camera);
  }
}

function createRenderer() {
  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    alpha: true,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(Math.min(devicePixelRatio, mobile ? 1.5 : 2));
  renderer.localClippingEnabled = true;
  return renderer;
}

/** Hauteur de l'assise : médiane de rayons lancés vers le bas, au milieu de la chaise. */
function findSeatHeight(chair: THREE.Object3D) {
  chair.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(chair);
  const center = box.getCenter(new THREE.Vector3());
  const belowBackrest = box.min.y + 0.75 * (box.max.y - box.min.y);
  const down = new THREE.Vector3(0, -1, 0);
  const raycaster = new THREE.Raycaster();
  const heights: number[] = [];
  for (const dx of [-0.06, 0, 0.06])
    for (const dz of [0.02, 0.06, 0.1]) {
      raycaster.set(new THREE.Vector3(center.x + dx, 2, center.z + dz), down);
      const hit = raycaster
        .intersectObject(chair, true)
        .find(({ point }) => point.y < belowBackrest);
      if (hit) heights.push(hit.point.y);
    }
  heights.sort((a, b) => a - b);
  return heights.length ? heights[Math.floor(heights.length / 2)] : DEFAULT_SEAT_Y;
}

/** Volume de l'assise, sur lequel la bandoulière se pose. */
function seatBox(chair: THREE.Object3D, seatY: number) {
  const box = new THREE.Box3().setFromObject(chair);
  box.min.y = seatY - 0.06;
  box.max.y = seatY;
  return box;
}
