// Studio photo : lumières, ombres au sol, et pièce virtuelle dont les murs et panneaux se reflètent dans l'acier et le cuir.
import * as THREE from 'three';
import { DEG_TO_RAD } from '../../lib/math';
import { FLOOR_Y } from './scale';

type Tint = [color: string, intensity: number];

type Look = {
  walls: Tint[]; // +x, -x, haut, bas, face, arrière
  wallFade: number; // écart de clarté entre le haut et le bas des murs
  environment: number;
  toneMapping: THREE.ToneMapping;
  exposure: number;
  key: Tint;
  rim: Tint;
  top: Tint;
  fill: number;
};

/** Pièce claire aux murs de valeurs différentes : chaque face de la barre carrée accroche un ton. */
const CHAIR_LOOK: Look = {
  walls: [
    ['#fff5ea', 1.15],
    ['#e6ebf2', 0.62],
    ['#fffaf4', 0.95],
    ['#c9b8a0', 0.6],
    ['#f6efe6', 0.85],
    ['#fff8f0', 1.0],
  ],
  wallFade: 0.5,
  environment: 0.55,
  toneMapping: THREE.ACESFilmicToneMapping,
  exposure: 0.95,
  key: ['#FFEBD6', 40],
  rim: ['#DDE8FF', 2.2],
  top: ['#fff1e0', 0.5],
  fill: 0.12,
};

/** Lumière blanche et douce, couleurs fidèles : le cuir garde la teinte de sa pastille. */
export const BAG_LOOK: Look = {
  walls: [
    ['#ffffff', 1],
    ['#ffffff', 0.75],
    ['#ffffff', 1.1],
    ['#f3efe9', 0.5],
    ['#ffffff', 0.9],
    ['#ffffff', 0.7],
  ],
  wallFade: 0.1,
  environment: 0.95,
  toneMapping: THREE.NeutralToneMapping,
  exposure: 1,
  key: ['#fffaf4', 22],
  rim: ['#ffffff', 0.6],
  top: ['#ffffff', 0],
  fill: 0.1,
};

/** Éclairage : une clé (ombres portées), un contre qui détache les volumes, un plafonnier, peu d'ambiance. */
export class Studio {
  private key = new THREE.SpotLight('#fff', 1, 16, 0.55, 0.45, 1.2);
  private rim = new THREE.DirectionalLight('#fff', 1);
  private top = new THREE.DirectionalLight('#fff', 1);
  private fill = new THREE.HemisphereLight('#fff4e6', '#1a1714', 0.12);

  constructor(
    private renderer: THREE.WebGLRenderer,
    private scene: THREE.Scene,
  ) {
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    this.key.castShadow = true;
    this.key.shadow.mapSize.set(2048, 2048);
    this.key.shadow.bias = -0.0004;
    this.key.shadow.normalBias = 0.02;
    this.key.shadow.radius = 4;
    this.rim.position.set(-3, 2.5, -3);
    this.top.position.set(0, 5, 0.5);
    scene.add(this.key, this.key.target, this.rim, this.top, this.fill);
    this.applyLook(CHAIR_LOOK);
  }

  applyLook(look: Look) {
    this.renderer.toneMapping = look.toneMapping;
    this.renderer.toneMappingExposure = look.exposure;
    this.scene.environment?.dispose();
    this.scene.environment = renderEnvironment(this.renderer, look);
    this.scene.environmentIntensity = look.environment;
    applyTint(this.key, look.key);
    applyTint(this.rim, look.rim);
    applyTint(this.top, look.top);
    this.fill.intensity = look.fill;
  }

  /** La clé tourne avec la caméra (`azimuth` en radians), toujours du même côté de l'image. */
  aimKeyLight(target: THREE.Vector3, azimuth: number) {
    const angle = azimuth + 40 * DEG_TO_RAD;
    this.key.position.set(target.x + 3.6 * Math.sin(angle), 4, target.z + 3.6 * Math.cos(angle));
    this.key.target.position.copy(target);
  }
}

function applyTint(light: THREE.Light, [color, intensity]: Tint) {
  light.color.set(color);
  light.intensity = intensity;
}

/** Sol invisible qui ne montre que l'ombre portée de la clé. */
export function createCastShadow() {
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(8, 8),
    new THREE.ShadowMaterial({ opacity: 0.55 }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = FLOOR_Y;
  floor.receiveShadow = true;
  return floor;
}

/** Tache d'ombre douce sous la pièce. */
export function createContactShadow() {
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.5, 1.5),
    new THREE.MeshBasicMaterial({
      map: createSoftDiscTexture(),
      transparent: true,
      opacity: 0.4,
      depthWrite: false,
      toneMapped: false,
    }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.set(0, FLOOR_Y + 0.001, 0);
  shadow.renderOrder = -1;
  return shadow;
}

function createSoftDiscTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const gradient = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
  gradient.addColorStop(0, 'rgba(0,0,0,1)');
  gradient.addColorStop(0.45, 'rgba(0,0,0,0.55)');
  gradient.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 256, 256);
  return new THREE.CanvasTexture(canvas);
}

function renderEnvironment(renderer: THREE.WebGLRenderer, look: Look) {
  const generator = new THREE.PMREMGenerator(renderer);
  const { texture } = generator.fromScene(createStudioRoom(look), 0.02);
  generator.dispose();
  return texture;
}

function createStudioRoom(look: Look) {
  const room = new THREE.Scene();
  room.add(createWalls(look));
  room.add(...LIGHT_PANELS.map(createPanel));
  return room;
}

const tinted = ([color, intensity]: Tint) => new THREE.Color(color).multiplyScalar(intensity);

/** Murs en dégradé (clairs en haut, sombres en bas) : le poli prend du relief le long des barres. */
function createWalls({ walls, wallFade }: Look) {
  const geometry = new THREE.BoxGeometry(12, 8, 12);
  const { position } = geometry.attributes;
  const shades: number[] = [];
  for (let i = 0; i < position.count; i++) {
    const shade = position.getY(i) > 0 ? 1 + wallFade : 1 - wallFade;
    shades.push(shade, shade, shade);
  }
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(shades, 3));
  const materials = walls.map(
    (wall) =>
      new THREE.MeshBasicMaterial({
        color: tinted(wall),
        vertexColors: true,
        side: THREE.BackSide,
      }),
  );
  const mesh = new THREE.Mesh(geometry, materials);
  mesh.position.y = 2;
  return mesh;
}

type Panel = {
  size: [number, number];
  tint: Tint;
  position: [number, number, number];
  rotation: [number, number, number];
};

const QUARTER_TURN = Math.PI / 2;
const LIGHT_PANELS: Panel[] = [
  // plafonnier
  { size: [5, 2], tint: ['#fffaf4', 2.6], position: [0, 5.8, 0], rotation: [QUARTER_TURN, 0, 0] },
  // bande latérale, côté clé
  {
    size: [1.6, 5],
    tint: ['#fff2e2', 3],
    position: [5.9, 2.2, 1.5],
    rotation: [0, -QUARTER_TURN, 0],
  },
  // bande latérale, côté contre
  {
    size: [1.2, 5],
    tint: ['#eef3ff', 2.2],
    position: [-5.9, 2.2, -1],
    rotation: [0, QUARTER_TURN, 0],
  },
  // grand panneau de face
  { size: [3, 3], tint: ['#ffffff', 1.6], position: [-2, 2.5, 5.9], rotation: [0, Math.PI, 0] },
  // drapeaux noirs : un filet sombre dans le poli
  { size: [0.9, 6], tint: ['#1c1a18', 1], position: [3.2, 2, 5.9], rotation: [0, Math.PI, 0] },
  {
    size: [0.9, 6],
    tint: ['#1c1a18', 1],
    position: [-5.9, 2, 2.6],
    rotation: [0, QUARTER_TURN, 0],
  },
  {
    size: [0.9, 6],
    tint: ['#1c1a18', 1],
    position: [5.9, 2, -2.4],
    rotation: [0, -QUARTER_TURN, 0],
  },
];

function createPanel({ size, tint, position, rotation }: Panel) {
  const panel = new THREE.Mesh(
    new THREE.PlaneGeometry(...size),
    new THREE.MeshBasicMaterial({ color: tinted(tint), side: THREE.DoubleSide }),
  );
  panel.position.set(...position);
  panel.rotation.set(...rotation);
  return panel;
}
