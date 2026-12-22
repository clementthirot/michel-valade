// Chargement des modèles GLB (public/models), avec repli sur les pièces dessinées en code.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import type { ModelSpec } from '../../data/pieces';
import { u } from '../../lib/url';
import { Bag } from './bag';
import { createFallbackBag, createFallbackChair } from './fallback-models';
import { CENTIMETER, CHAIR_HEIGHT, FLOOR_Y } from './scale';

const TIMEOUT_MS = 20000;

type OnProgress = (fraction: number) => void;

type PieceMesh = THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;

export class ModelLoader {
  private gltf = new GLTFLoader();

  /** `clipPlane` : plan de coupe de la révélation, appliqué à toutes les matières. */
  constructor(private clipPlane: THREE.Plane) {
    this.gltf.setDRACOLoader(new DRACOLoader().setDecoderPath(u('/draco/')));
  }

  /** Matières du GLB (shoot-blender/scripts/chaise_web.py) : `metal`, `cuir`, `passant`, `tranche`, `patin`. */
  async loadChair(spec: ModelSpec, onProgress?: OnProgress): Promise<THREE.Object3D> {
    try {
      const model = await this.loadOnFloor(spec.model, CHAIR_HEIGHT, onProgress);
      forEachMesh(model, ({ material }) => {
        material.envMapIntensity = material.name === 'metal' ? 1.9 : 1.15;
      });
      const chair = wrap(model, 'chair');
      chair.position.y = FLOOR_Y;
      return chair;
    } catch (error) {
      console.warn('GLB de la chaise indisponible, pièce de secours', error);
      return this.clipped(createFallbackChair(spec));
    }
  }

  /**
   * Matières du GLB (shoot-blender/scripts/sac_web.py) : `cuir` (sa couleur est le coloris), `fil`, `tranche`,
   * `doublure`, `metal`. Le nœud `couvercle` pivote sur la charnière.
   */
  async loadBag(spec: ModelSpec, onProgress?: OnProgress): Promise<Bag> {
    try {
      const model = await this.loadOnFloor(spec.model, spec.height! * CENTIMETER, onProgress);
      const leathers = new Set<THREE.MeshStandardMaterial>();
      forEachMesh(model, ({ material }) => {
        material.envMapIntensity = material.name === 'metal' ? 1.2 : 1;
        if (material.name !== 'cuir') return;
        material.normalScale.setScalar(1); // le chargeur inverse l'axe vertical : le grain serait éclairé à l'envers
        leathers.add(material);
      });
      const lid = model.getObjectByName('couvercle');
      return new Bag(wrap(model, 'bag'), [...leathers], 0.001 * model.scale.x, lid);
    } catch (error) {
      console.warn('GLB du sac indisponible, pièce de secours', error);
      return new Bag(this.clipped(createFallbackBag(spec)));
    }
  }

  /** Charge un GLB, le met à la hauteur voulue et le pose sur y = 0, centré en x et z. */
  private async loadOnFloor(url: string, height: number, onProgress?: OnProgress) {
    const report = ({ loaded, total }: ProgressEvent) => total && onProgress?.(loaded / total);
    const { scene: model } = await Promise.race([
      this.gltf.loadAsync(url, report),
      rejectAfterTimeout(),
    ]);
    onProgress?.(1);
    const box = new THREE.Box3().setFromObject(model);
    const center = box.getCenter(new THREE.Vector3());
    const scale = height / box.getSize(new THREE.Vector3()).y;
    model.scale.setScalar(scale);
    model.position.set(-center.x * scale, -box.min.y * scale, -center.z * scale);
    forEachMesh(model, (mesh) => {
      mesh.castShadow = mesh.receiveShadow = true;
    });
    return this.clipped(model);
  }

  private clipped<T extends THREE.Object3D>(object: T) {
    forEachMesh(object, ({ material }) => {
      material.clippingPlanes = [this.clipPlane];
    });
    return object;
  }
}

function forEachMesh(object: THREE.Object3D, visit: (mesh: PieceMesh) => void) {
  object.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) visit(child as PieceMesh);
  });
}

function wrap(model: THREE.Object3D, name: string) {
  const group = new THREE.Group();
  group.name = name;
  group.add(model);
  return group;
}

const rejectAfterTimeout = () =>
  new Promise<never>((_, reject) =>
    setTimeout(() => reject(new Error('délai dépassé')), TIMEOUT_MS),
  );
