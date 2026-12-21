// Géométrie de la bandoulière : le ruban de cuir, sa piqûre, le passant et le rivet, posés sur la courbe simulée par strap.ts.
import * as THREE from 'three';
import { addStitchRelief, STITCH_PITCH } from '../stitching';
import {
  OVERLAP_END,
  OVERLAP_START,
  STRAP_LENGTH,
  STRAP_SEGMENTS,
  STRAP_THICKNESS,
  STRAP_WIDTH,
} from './strap-dimensions';

const SUBDIVISIONS = 3;
const SECTIONS = STRAP_SEGMENTS * SUBDIVISIONS; // la courbe simulée est lissée
const KEEPER_SECTION = Math.round(SECTIONS * (OVERLAP_START + 0.035));
const RIVET_SECTION = Math.round(SECTIONS * (OVERLAP_START + 0.1));
/** Les quatre coins d'une section : [côté dans la largeur, côté dans l'épaisseur]. */
const CORNERS = [
  [-1, 1],
  [1, 1],
  [1, -1],
  [-1, -1],
];
const GRAIN_TILE = 0.12; // taille de la texture du cuir (m)
const THREAD_REPEAT = 0.0132; // quatre points de piqûre (m)
const FAR_FROM_STITCH = 50; // distance « loin de toute couture », en mm

export type StrapMaterials = {
  leather: THREE.MeshStandardMaterial;
  metal: THREE.Material;
  thread: THREE.Color;
};

export class StrapMesh {
  readonly group = new THREE.Group();
  private positions = new Float32Array((SECTIONS + 1) * 4 * 3);
  private ribbon = new THREE.BufferGeometry();
  private keeper: THREE.Group;
  private rivet: THREE.Mesh;

  /** `scale` : échelle du modèle dans la scène. */
  constructor(
    private scale: number,
    { leather, metal, thread }: StrapMaterials,
  ) {
    this.buildRibbonGeometry();
    this.keeper = createKeeper(scale, leather);
    this.rivet = createRivet(scale, metal);
    this.group.add(
      this.createRibbon(leather),
      this.createThread(thread, leather.clippingPlanes),
      this.keeper,
      this.rivet,
    );
  }

  /** Pose le ruban sur la courbe ; `sides` : sens de la largeur en chaque point simulé. */
  update(points: THREE.Vector3[], sides: THREE.Vector3[]) {
    const curve = smoothCurve(points);
    const tangent = new THREE.Vector3();
    const side = new THREE.Vector3();
    const normal = new THREE.Vector3();
    const halfThickness = (STRAP_THICKNESS * this.scale) / 2;

    for (let i = 0; i <= SECTIONS; i++) {
      tangent.subVectors(curve[Math.min(i + 1, SECTIONS)], curve[Math.max(i - 1, 0)]).normalize();
      const segment = Math.min(Math.floor(i / SUBDIVISIONS), STRAP_SEGMENTS - 1);
      side.copy(sides[segment]).lerp(sides[segment + 1], i / SUBDIVISIONS - segment);
      side.addScaledVector(tangent, -side.dot(tangent)).normalize();
      normal.crossVectors(tangent, side).normalize();

      if (i === KEEPER_SECTION) place(this.keeper, curve[i], tangent, normal, side);
      if (i === RIVET_SECTION) {
        place(this.rivet, curve[i], tangent, normal, side);
        this.rivet.position.addScaledVector(normal, -halfThickness * 2); // face extérieure
      }
      this.writeSection(i, curve[i], side, normal);
    }
    this.ribbon.attributes.position.needsUpdate = true;
    this.ribbon.computeVertexNormals();
    this.ribbon.computeBoundingSphere();
  }

  private writeSection(
    i: number,
    center: THREE.Vector3,
    side: THREE.Vector3,
    normal: THREE.Vector3,
  ) {
    const halfWidth = (STRAP_WIDTH * this.scale) / 2;
    const halfThickness = (STRAP_THICKNESS * this.scale) / 2;
    const layers = i > SECTIONS * OVERLAP_START && i < SECTIONS * OVERLAP_END ? 2 : 1;
    CORNERS.forEach(([a, b], corner) => {
      const offset = (i * 4 + corner) * 3;
      (['x', 'y', 'z'] as const).forEach((axis, k) => {
        this.positions[offset + k] =
          center[axis] + side[axis] * halfWidth * a + normal[axis] * halfThickness * layers * b;
      });
    });
  }

  private buildRibbonGeometry() {
    const { ribbon } = this;
    const indices: number[] = [];
    for (let i = 0; i < SECTIONS; i++)
      for (let k = 0; k < 4; k++) {
        const a = i * 4 + k;
        const b = i * 4 + ((k + 1) % 4);
        indices.push(a, b, b + 4, a, b + 4, a + 4);
      }
    ribbon.setIndex(indices);
    ribbon.setAttribute(
      'position',
      new THREE.BufferAttribute(this.positions, 3).setUsage(THREE.DynamicDrawUsage),
    );
    ribbon.setAttribute(
      'normal',
      new THREE.BufferAttribute(new Float32Array(this.positions.length), 3),
    );
    const grainWidth = STRAP_WIDTH / GRAIN_TILE;
    ribbon.setAttribute(
      'uv',
      sectionUv([0, grainWidth, grainWidth, 0], (meters) => meters / GRAIN_TILE),
    );
    // relief de la piqûre (stitching.ts) : distance à l'axe en mm, puis position en nombre de points
    const halfWidthMm = STRAP_WIDTH * 500;
    ribbon.setAttribute(
      'uv1',
      sectionUv(
        [-halfWidthMm, halfWidthMm, halfWidthMm, -halfWidthMm],
        (meters) => (meters * 1000) / STITCH_PITCH,
      ),
    );
    ribbon.setAttribute('uv2', farFromStitch(ribbon));
  }

  private createRibbon(bagLeather: THREE.MeshStandardMaterial) {
    const leather = bagLeather.clone();
    leather.color = bagLeather.color; // couleur partagée : la sangle suit le coloris du sac
    leather.clippingPlanes = bagLeather.clippingPlanes;
    addStitchRelief(leather, { lineOffset: 6.9, fold: false, mmInScene: 0.001 * this.scale });
    const mesh = new THREE.Mesh(this.ribbon, leather);
    mesh.name = 'bandouliere';
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    return mesh;
  }

  /** Le fil : même ruban, recouvert d'un pointillé le long des deux bords. */
  private createThread(color: THREE.Color, clippingPlanes: THREE.Plane[] | null) {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', this.ribbon.attributes.position);
    geometry.setAttribute('normal', this.ribbon.attributes.normal);
    geometry.setAttribute(
      'uv',
      sectionUv([0, 1, 1, 0], (meters) => meters / THREAD_REPEAT),
    );
    geometry.setIndex(this.ribbon.index);
    const material = new THREE.MeshStandardMaterial({
      color,
      roughness: 0.6,
      alphaMap: createDashTexture(),
      transparent: true,
      side: THREE.DoubleSide,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
      clippingPlanes,
    });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.frustumCulled = false;
    return mesh;
  }
}

/** Coordonnées de texture : `across` pour les quatre coins, `along` selon la distance (m) le long de la sangle. */
function sectionUv(across: number[], along: (meters: number) => number) {
  const uv = new Float32Array((SECTIONS + 1) * 4 * 2);
  for (let i = 0; i <= SECTIONS; i++)
    for (let k = 0; k < 4; k++) {
      uv[(i * 4 + k) * 2] = across[k];
      uv[(i * 4 + k) * 2 + 1] = along((i * STRAP_LENGTH) / SECTIONS);
    }
  return new THREE.BufferAttribute(uv, 2);
}

const farFromStitch = (geometry: THREE.BufferGeometry) =>
  new THREE.BufferAttribute(
    new Float32Array(geometry.attributes.position.count * 2).fill(FAR_FROM_STITCH),
    2,
  );

function createDashTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 8;
  ctx.lineCap = 'round';
  for (const x of [30, 226])
    for (let k = 0; k < 4; k++) {
      ctx.beginPath();
      ctx.moveTo(x, k * 32 + 7);
      ctx.lineTo(x, k * 32 + 25);
      ctx.stroke();
    }
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = 16;
  return texture;
}

/** Le passant : une petite boucle de cuir autour des deux épaisseurs. */
function createKeeper(scale: number, leather: THREE.Material) {
  const width = 0.0215 * scale;
  const height = 0.0115 * scale;
  const thickness = 0.0018 * scale;
  const length = 0.0095 * scale;
  const sides = [
    { y: 0, z: width / 2, sizeY: height, sizeZ: thickness },
    { y: 0, z: -width / 2, sizeY: height, sizeZ: thickness },
    { y: height / 2, z: 0, sizeY: thickness, sizeZ: width + thickness },
    { y: -height / 2, z: 0, sizeY: thickness, sizeZ: width + thickness },
  ];
  const keeper = new THREE.Group();
  for (const { y, z, sizeY, sizeZ } of sides) {
    const geometry = new THREE.BoxGeometry(length, sizeY, sizeZ);
    geometry.setAttribute('uv1', farFromStitch(geometry));
    geometry.setAttribute('uv2', farFromStitch(geometry));
    const mesh = new THREE.Mesh(geometry, leather);
    mesh.position.set(0, y, z);
    mesh.castShadow = mesh.receiveShadow = true;
    keeper.add(mesh);
  }
  return keeper;
}

function createRivet(scale: number, metal: THREE.Material) {
  const geometry = new THREE.SphereGeometry(0.0034 * scale, 20, 12).scale(1, 0.5, 1);
  const rivet = new THREE.Mesh(geometry, metal);
  rivet.castShadow = true;
  return rivet;
}

function place(
  object: THREE.Object3D,
  position: THREE.Vector3,
  tangent: THREE.Vector3,
  normal: THREE.Vector3,
  side: THREE.Vector3,
) {
  object.position.copy(position);
  object.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(tangent, normal, side));
}

/** Courbe de Catmull-Rom qui passe par les points simulés. */
function smoothCurve(points: THREE.Vector3[]) {
  const last = points.length - 1;
  const curve: THREE.Vector3[] = [];
  for (let i = 0; i < last; i++) {
    const a = points[Math.max(i - 1, 0)];
    const b = points[i];
    const c = points[i + 1];
    const d = points[Math.min(i + 2, last)];
    for (let k = 0; k < SUBDIVISIONS; k++) {
      const t = k / SUBDIVISIONS;
      const t2 = t * t;
      const t3 = t2 * t;
      curve.push(
        new THREE.Vector3()
          .addScaledVector(a, (-t3 + 2 * t2 - t) / 2)
          .addScaledVector(b, (3 * t3 - 5 * t2 + 2) / 2)
          .addScaledVector(c, (-3 * t3 + 4 * t2 + t) / 2)
          .addScaledVector(d, (t3 - t2) / 2),
      );
    }
  }
  curve.push(points[last].clone());
  return curve;
}
