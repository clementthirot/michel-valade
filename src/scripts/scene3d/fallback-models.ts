// Pièces de secours, dessinées en code : elles ne servent que si le fichier GLB ne charge pas. Ne pas les faire évoluer.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { ModelSpec } from '../../data/pieces';
import { CENTIMETER, CHAIR_HEIGHT, FLOOR_Y } from './scale';

type Point = [x: number, y: number, z: number];

export function createFallbackChair({ palette }: ModelSpec) {
  const steel = createMetal(palette.metal);
  const leather = createLeather(palette.leather);
  const frame = new THREE.Group();
  frame.scale.setScalar(CHAIR_HEIGHT / 1.08);
  for (const side of [-1, 1]) {
    const frontLegAndBack: Point[] = [
      [0.3 * side, 0, 0.32],
      [0.3 * side, 0.44, 0.3],
      [0.3 * side, 0.46, -0.27],
      [0.3 * side, 1.02, -0.36],
      [0.3 * side, 1.06, -0.37],
    ];
    const backLeg: Point[] = [
      [0.3 * side, 0.46, -0.27],
      [0.29 * side, 0.2, -0.31],
      [0.29 * side, 0, -0.33],
    ];
    frame.add(createTube(frontLegAndBack, steel), createTube(backLeg, steel));
  }
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.05, 0.6), leather);
  seat.position.set(0, 0.47, 0.02);
  const back = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.3, 0.03), leather);
  back.position.set(0, 0.86, -0.34);
  back.rotation.x = -0.18;
  frame.add(seat, back);

  const chair = new THREE.Group();
  chair.name = 'chair';
  chair.add(frame);
  chair.position.y = FLOOR_Y;
  return chair;
}

const BAG_WIDTH = 0.9; // = 32 cm
const BAG_HEIGHT = 0.675;
const BAG_DEPTH = 0.31;
const FLAP_BOTTOM = BAG_HEIGHT * 0.42;

/** Base du corps à y = 0, pour pouvoir poser le sac où l'on veut. */
export function createFallbackBag({ palette }: ModelSpec) {
  const metal = createMetal(palette.metal);
  const leather = createLeather(palette.leather);
  const bag = new THREE.Group();
  bag.name = 'bag';
  bag.add(
    createBagBody(leather),
    createFlap(leather),
    createFlapEdge(),
    ...createHandle(metal, leather),
    ...createClasp(),
  );
  bag.scale.setScalar((32 * CENTIMETER) / BAG_WIDTH);
  return bag;
}

// Profil du sac selon la hauteur `t` (0 = bas, 1 = haut)
const halfDepthAt = (t: number) => (BAG_DEPTH / 2) * (1 - 0.5 * t * t);
const narrowingAt = (t: number) => 1 - 0.07 * t;
const flapHalfWidthAt = (t: number) => (BAG_WIDTH / 2) * narrowingAt(t) - 0.012;
/** Léger bombé de la façade, `x` de -1 à 1. */
const bulgeAt = (x: number) => 1 + 0.06 * Math.cos(x * 1.5);

function createBagBody(leather: THREE.Material) {
  const geometry = new THREE.BoxGeometry(BAG_WIDTH, BAG_HEIGHT, BAG_DEPTH, 48, 36, 18);
  const positions = geometry.attributes.position as THREE.BufferAttribute;
  const vertex = new THREE.Vector3();
  for (let i = 0; i < positions.count; i++) {
    vertex.fromBufferAttribute(positions, i);
    const t = (vertex.y + BAG_HEIGHT / 2) / BAG_HEIGHT;
    vertex.z = (vertex.z / (BAG_DEPTH / 2)) * halfDepthAt(t);
    vertex.x *= narrowingAt(t);
    roundCorner(vertex, (BAG_WIDTH / 2) * narrowingAt(t), BAG_HEIGHT / 2, 0.1);
    vertex.z *= bulgeAt(vertex.x / (BAG_WIDTH / 2));
    positions.setXYZ(i, vertex.x, vertex.y + BAG_HEIGHT / 2, vertex.z);
  }
  geometry.computeVertexNormals();
  return new THREE.Mesh(geometry, leather);
}

/** Ramène un point du plan de face dans un rectangle aux coins arrondis. */
function roundCorner(point: THREE.Vector3, halfWidth: number, halfHeight: number, radius: number) {
  const dx = Math.abs(point.x) - (halfWidth - radius);
  const dy = Math.abs(point.y) - (halfHeight - radius);
  const distance = Math.hypot(dx, dy);
  if (dx <= 0 || dy <= 0 || distance <= radius) return;
  point.x = Math.sign(point.x) * (halfWidth - radius + (dx / distance) * radius);
  point.y = Math.sign(point.y) * (halfHeight - radius + (dy / distance) * radius);
}

/** Rabat : suit la façade, du haut jusqu'au fermoir, bord bas légèrement cintré. */
function createFlap(leather: THREE.MeshPhysicalMaterial) {
  const geometry = new THREE.PlaneGeometry(1, 1, 40, 24);
  const positions = geometry.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < positions.count; i++) {
    const x = positions.getX(i) * 2;
    const rise = positions.getY(i) + 0.5; // 0 = bas, 1 = haut
    let y = FLAP_BOTTOM + (BAG_HEIGHT - FLAP_BOTTOM) * rise - 0.035 * (1 - x * x) * (1 - rise);
    const t = y / BAG_HEIGHT;
    let z = halfDepthAt(t) * bulgeAt(x) + 0.006;
    if (rise > 0.96) {
      // le rabat passe par-dessus le corps
      z -= (rise - 0.96) * 2.2;
      y += 0.004;
    }
    positions.setXYZ(i, x * flapHalfWidthAt(t), y, z);
  }
  geometry.computeVertexNormals();
  const material = leather.clone();
  material.side = THREE.DoubleSide;
  return new THREE.Mesh(geometry, material);
}

function createFlapEdge() {
  const points = Array.from({ length: 41 }, (_, i) => {
    const x = i / 20 - 1;
    const y = FLAP_BOTTOM - 0.035 * (1 - x * x);
    const t = y / BAG_HEIGHT;
    return new THREE.Vector3(x * flapHalfWidthAt(t), y, halfDepthAt(t) * bulgeAt(x) + 0.007);
  });
  return new THREE.Mesh(
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 80, 0.0045, 6),
    new THREE.MeshStandardMaterial({ color: '#4a2a1a', roughness: 0.5 }),
  );
}

/** Anse : un arc d'acier et ses deux attaches. */
function createHandle(metal: THREE.Material, leather: THREE.Material) {
  const radius = 0.25;
  const arc = new THREE.Mesh(new THREE.TorusGeometry(radius, 0.016, 24, 120, Math.PI), metal);
  arc.position.y = BAG_HEIGHT + 0.035;
  const fasteners = [-1, 1].flatMap((side) => {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.008, 12, 32), metal);
    ring.position.set(side * radius, BAG_HEIGHT + 0.02, 0);
    ring.rotation.y = Math.PI / 2;
    const tab = new THREE.Mesh(new RoundedBoxGeometry(0.05, 0.06, 0.012, 2, 0.005), leather);
    tab.position.set(side * radius, BAG_HEIGHT - 0.005, 0);
    return [ring, tab];
  });
  return [arc, ...fasteners];
}

function createClasp() {
  const y = FLAP_BOTTOM - 0.035 + 0.012;
  const plate = new THREE.Mesh(
    new RoundedBoxGeometry(0.15, 0.06, 0.026, 4, 0.01),
    createMetal('#8d8984', 0.28),
  );
  plate.position.set(0, y, halfDepthAt(y / BAG_HEIGHT) * 1.06 + 0.02);
  const pin = new THREE.Mesh(
    new THREE.CylinderGeometry(0.012, 0.012, 0.012, 24),
    createMetal('#b59a6a', 0.25),
  );
  pin.rotation.x = Math.PI / 2;
  pin.position.copy(plate.position);
  pin.position.z += 0.018;
  return [plate, pin];
}

function createTube(points: Point[], material: THREE.Material) {
  const curve = new THREE.CatmullRomCurve3(
    points.map((point) => new THREE.Vector3(...point)),
    false,
    'catmullrom',
    0.08,
  );
  return new THREE.Mesh(new THREE.TubeGeometry(curve, 160, 0.018, 20, false), material);
}

const createMetal = (color: string, roughness = 0.12) =>
  new THREE.MeshStandardMaterial({ color, metalness: 1, roughness });

const createLeather = (color: string) =>
  new THREE.MeshPhysicalMaterial({
    map: createGrainTexture(color),
    roughness: 0.55,
    sheen: 0.3,
    sheenRoughness: 0.55,
    sheenColor: new THREE.Color(color).multiplyScalar(1.8),
    clearcoat: 0.12,
    clearcoatRoughness: 0.6,
    envMapIntensity: 0.6,
  });

/** Aplat de couleur, bruité puis piqué de petits points sombres. */
function createGrainTexture(color: string) {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, size, size);
  const image = ctx.getImageData(0, 0, size, size);
  for (let i = 0; i < image.data.length; i += 4) {
    const noise = (Math.random() - 0.5) * 14;
    for (let channel = 0; channel < 3; channel++) image.data[i + channel] += noise;
  }
  ctx.putImageData(image, 0, 0);
  for (let i = 0; i < 2600; i++) {
    ctx.fillStyle = `rgba(0,0,0,${Math.random() * 0.16})`;
    ctx.beginPath();
    ctx.arc(Math.random() * size, Math.random() * size, Math.random() * 1.5, 0, 7);
    ctx.fill();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}
