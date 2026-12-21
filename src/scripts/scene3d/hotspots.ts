// Points d'intérêt posés sur la pièce : des boutons HTML qui suivent leur position 3D (style : FicheScene.astro).
import * as THREE from 'three';
import type { Hotspot } from '../../data/pieces';
import { pad } from '../../lib/format';
import type { CameraView } from './camera-rig';

type Marker = { hotspot: Hotspot; button: HTMLButtonElement };

export class HotspotLayer {
  private markers: Marker[];

  constructor(
    private container: HTMLElement,
    private piece: THREE.Object3D,
    hotspots: Hotspot[],
    onSelect: (index: number) => void,
  ) {
    this.markers = hotspots.map((hotspot, index) => ({
      hotspot,
      button: createMarkerButton(hotspot.label, index, onSelect),
    }));
    container.append(...this.markers.map(({ button }) => button));
  }

  /** `index` à -1 : aucun point actif. */
  setActive(index: number) {
    this.markers.forEach(({ button }, i) => button.classList.toggle('is-active', i === index));
  }

  /** Place chaque point à l'écran et masque ceux qui sont derrière la pièce ou hors du cadre. */
  update(camera: THREE.PerspectiveCamera) {
    const width = this.container.clientWidth;
    const height = this.container.clientHeight;
    const center = this.pieceCenter();
    for (const { hotspot, button } of this.markers) {
      const position = this.worldPosition(hotspot);
      const screen = position.clone().project(camera);
      const x = ((screen.x + 1) / 2) * width;
      const y = ((1 - screen.y) / 2) * height;
      button.style.transform = `translate3d(${x}px, ${y}px, 0) translate(-50%, -50%)`;
      const inFrame = screen.z < 1 && Math.abs(screen.x) < 0.98 && Math.abs(screen.y) < 0.95;
      const visible = inFrame && facesCamera(position, center, camera);
      button.classList.toggle('is-hidden', !visible);
    }
  }

  /** Vue rapprochée d'un point : `hotspot.view` si elle est donnée, sinon un angle déduit de sa place sur la pièce. */
  viewOf(index: number, distance: number): Partial<CameraView> {
    const { hotspot } = this.markers[index];
    const position = this.worldPosition(hotspot);
    const center = this.pieceCenter();
    const outward = position.clone().sub(center).setY(0);
    if (outward.lengthSq() < 1e-4) outward.set(0.3, 0, 1);
    const [theta, phi] = hotspot.view ?? [
      Math.atan2(outward.x, outward.z) * THREE.MathUtils.RAD2DEG,
      elevationFor(position.y - center.y),
    ];
    const target = center.lerp(position, this.piece.name === 'bag' ? 0.35 : 0.6);
    return { theta, phi, r: distance, tx: target.x, ty: target.y, tz: target.z };
  }

  private worldPosition({ position }: Hotspot) {
    this.piece.updateMatrixWorld();
    return this.piece.localToWorld(new THREE.Vector3(...position));
  }

  private pieceCenter() {
    return new THREE.Box3().setFromObject(this.piece).getCenter(new THREE.Vector3());
  }
}

function elevationFor(heightAboveCenter: number) {
  if (heightAboveCenter < -0.15) return -2;
  return heightAboveCenter > 0.2 ? 22 : 12;
}

function facesCamera(position: THREE.Vector3, center: THREE.Vector3, camera: THREE.Camera) {
  const outward = position.clone().sub(center);
  outward.y *= 0.3;
  if (outward.length() < 0.06) return true;
  const toCamera = camera.position.clone().sub(position);
  return outward.normalize().dot(toCamera.normalize()) > -0.15;
}

function createMarkerButton(label: string, index: number, onSelect: (index: number) => void) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'hs-dot';
  button.tabIndex = -1;
  button.setAttribute('aria-label', label);
  button.innerHTML = `<span class="hs-tag"><span class="hs-n">${pad(index + 1)}</span><span class="hs-l">${label}</span></span>`;
  button.addEventListener('click', (event) => {
    event.stopPropagation();
    onSelect(index);
  });
  button.addEventListener('pointerdown', (event) => event.stopPropagation());
  return button;
}
