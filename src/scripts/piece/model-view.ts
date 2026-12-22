// La pièce en 3D : points d'intérêt, poses du sac (ouvert, retourné) et rotation à la main.
import { Box3, Vector3, type Object3D } from 'three';
import type { Hotspot, ModelSpec } from '../../data/pieces';
import { clamp } from '../../lib/math';
import { debug, mobile, reduce } from '../env';
import { gsap } from '../gsap';
import type { CameraView } from '../scene3d/camera-rig';
import { Viewer } from '../scene3d/viewer';
import {
  hotspotButtons,
  hotspotText,
  loadingMessage,
  modelControls,
  modelPanel,
  poseButtons,
  rotateHint,
  viewerContainer,
} from './elements';

type Pose = 'open' | 'under';

const DRIFT = 4;
const NO_HOTSPOT = -1;

export async function createModelView() {
  const { spec, hotspots } = JSON.parse(viewerContainer.dataset.piece!) as {
    spec: ModelSpec;
    hotspots: Hotspot[];
  };
  const viewer = new Viewer(viewerContainer);
  viewer.rig.camera.zoom = spec.kind === 'sac' ? 0.9 : 1.06; // cadre étroit : la bandoulière reste entière
  const object = await viewer.showPiece(spec);
  return new ModelView(viewer, object, spec.kind, hotspots);
}

export class ModelView {
  private home: CameraView;
  private shown = false;

  constructor(
    private viewer: Viewer,
    private object: Object3D,
    private kind: ModelSpec['kind'],
    private hotspots: Hotspot[],
  ) {
    this.home = kind === 'sac' ? bagHomeView(object) : CHAIR_HOME_VIEW;
    Object.assign(viewer.rig.view, this.home);
    this.startDrift();
    keepClearOfControls(viewer);
    for (const button of poseButtons)
      button.addEventListener('click', () => this.togglePose(button));
    viewer.addHotspots(object, hotspots, this.focusHotspot);
    hotspotButtons.forEach((button, index) =>
      button.addEventListener('click', () =>
        this.focusHotspot(isPressed(button) ? NO_HOTSPOT : index),
      ),
    );
    rotateByHand(viewer);
    if (debug) (window as any).__fiche = { viewer, focusHotspot: this.focusHotspot };
  }

  /** Au premier affichage, la pièce se dévoile dans le coloris déjà choisi. */
  show(tint: string | null) {
    if (this.shown || modelPanel.hidden) return;
    this.setTint(tint);
    this.shown = true;
    loadingMessage.hidden = true;
    if (!reduce) this.viewer.reveal(this.object, 1.2);
  }

  setTint(hex: string | null) {
    this.viewer.setBagTint(hex, this.shown ? undefined : 0);
  }

  private startDrift() {
    if (!reduce) this.viewer.rig.drift = DRIFT;
  }

  private focusHotspot = (index: number) => {
    this.selectHotspot(index);
    this.setPose(null);
    if (index === NO_HOTSPOT) {
      this.viewer.rig.moveTo(this.home);
      this.startDrift();
      return;
    }
    const distance = (this.kind === 'sac' ? 1.22 : 2.7) * (mobile ? 1.2 : 1); // cadre étroit : plus de recul
    this.viewer.rig.moveTo(this.viewer.hotspots!.viewOf(index, distance));
  };

  private selectHotspot(index: number) {
    this.viewer.hotspots!.setActive(index);
    this.viewer.rig.drift = 0;
    hotspotButtons.forEach((button, i) => setPressed(button, i === index));
    hotspotText.textContent = index === NO_HOTSPOT ? '' : this.hotspots[index].text;
  }

  private togglePose(button: HTMLButtonElement) {
    const pose = isPressed(button) ? null : poseOf(button);
    this.selectHotspot(NO_HOTSPOT);
    this.setPose(pose);
    this.viewer.rig.moveTo(this.poseView(pose));
  }

  /** Une seule pose à la fois. */
  private setPose(pose: Pose | null) {
    for (const button of poseButtons) {
      const active = poseOf(button) === pose;
      if (active === isPressed(button)) continue;
      setPressed(button, active);
      button.textContent = (active ? button.dataset.on : button.dataset.off)!;
      if (poseOf(button) === 'open') this.viewer.setBagOpen(active);
      else this.viewer.setBagUpsideDown(active);
    }
  }

  private poseView(pose: Pose | null): CameraView {
    const { home } = this;
    if (pose === 'open') return { ...home, phi: 24, r: home.r * 1.08, ty: home.ty + 0.06 };
    if (pose === 'under') return { ...home, phi: 4, ty: home.ty + 0.3 };
    return home;
  }
}

const CHAIR_HOME_VIEW: CameraView = { theta: 30, phi: 10, r: 3.5, tx: 0, ty: 0.05, tz: 0, fov: 30 };

function bagHomeView(bag: Object3D): CameraView {
  const { x, y, z } = new Box3().setFromObject(bag).getCenter(new Vector3());
  return { theta: 20, phi: 16, r: 1.24, tx: x, ty: y - 0.02, tz: z + 0.08, fov: 30 };
}

const poseOf = (button: HTMLButtonElement) => button.dataset.pose as Pose;
const isPressed = (button: HTMLButtonElement) => button.getAttribute('aria-pressed') === 'true';
const setPressed = (button: HTMLButtonElement, pressed: boolean) =>
  button.setAttribute('aria-pressed', String(pressed));

/** Le panneau occupe un coin du cadre : la pièce se centre dans la place qui reste. */
function keepClearOfControls({ rig }: Viewer) {
  let placed = false;
  new ResizeObserver(() => {
    const { offsetWidth, offsetHeight } = modelControls;
    if (!offsetWidth) return;
    const { clientWidth, clientHeight } = viewerContainer;
    const fullWidth = offsetWidth > clientWidth / 2;
    const shift = fullWidth
      ? { shiftX: 0, shiftY: (offsetHeight + 8) / 2 / clientHeight }
      : { shiftX: -(offsetWidth + 12) / 2 / clientWidth, shiftY: 0 };
    gsap.to(rig, {
      ...shift,
      duration: placed && !reduce ? 0.6 : 0,
      ease: 'power2.out',
      overwrite: 'auto',
    });
    placed = true;
  }).observe(modelControls);
}

/** Au doigt, seulement de gauche à droite : le geste vertical fait défiler la page. */
function rotateByHand({ rig }: Viewer) {
  let last: { x: number; y: number } | null = null;
  const release = () => (last = null);
  viewerContainer.addEventListener('pointerdown', (event) => {
    last = { x: event.clientX, y: event.clientY };
    rotateHint.classList.add('is-done');
    gsap.killTweensOf(rig.view);
    rig.drift = 0;
    viewerContainer.setPointerCapture(event.pointerId);
  });
  viewerContainer.addEventListener('pointermove', (event) => {
    if (!last) return;
    rig.view.theta -= (event.clientX - last.x) * 0.35;
    if (event.pointerType === 'mouse')
      rig.view.phi = clamp(rig.view.phi + (event.clientY - last.y) * 0.2, -5, 40);
    last = { x: event.clientX, y: event.clientY };
  });
  viewerContainer.addEventListener('pointerup', release);
  viewerContainer.addEventListener('pointercancel', release);
}
