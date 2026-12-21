/**
 * Bandoulière du sac : une lame de cuir assez raide, simulée (Verlet, flexion élastique, contraintes de longueur), tenue
 * par les deux pattes du sac (nœuds `attache_g` / `attache_d` du GLB). D'après les photos, elle monte droit des pattes,
 * tient en grandes boucles et se pose sur la tranche : une sangle ne plie que dans son épaisseur, sa largeur suit donc
 * l'axe de la courbe (voir `orient`).
 */
import * as THREE from 'three';
import { BAG_HALF_WIDTH, BAG_TOP, bagBackZ, bagFrontZ } from './bag-shape';
import { BendingSolver } from './strap-bending';
import { StrapMesh, type StrapMaterials } from './strap-mesh';
import {
  OVERLAP_END,
  OVERLAP_START,
  STRAP_LENGTH,
  STRAP_SEGMENTS as LAST,
  STRAP_THICKNESS,
  STRAP_WIDTH,
} from './strap-dimensions';

const GRAVITY = -9.81;
// Longueur (m) au bout de laquelle la sangle commence à ployer sous son poids, (EI / poids au mètre)^(1/3).
// 0,05 = ruban mou, 0,16 = cuir doublé et cousu des photos, 0,3 = presque un jonc.
const STIFFNESS = 0.16;
const OVERLAP_STIFFNESS = 3; // le recouvrement (deux épaisseurs) plie d'autant moins
const SIDEWAYS_RESISTANCE = 10; // résistance à plier dans la largeur, par rapport à la flexion normale
const TWIST_RESISTANCE = 1.3; // résistance à se vriller, idem

// Pas courts et peu d'itérations : la longueur reste exacte sans créer de plis.
const TIME_STEP = 1 / 600;
const LENGTH_ITERATIONS = 4;
const DAMPING = 0.985 ** (120 * TIME_STEP);
const MAX_FRAME = 1 / 20;

const COLLISION_MARGIN = 0.001;
const BROAD_MARGIN = 0.012; // au-delà, un point ne peut pas toucher le sac
const FRICTION = 0.35;

/** Inclinaison de la forme de départ vers l'avant du sac, en radians. */
const INITIAL_LEAN = 1;

export type StrapObstacles = { floorY: number; boxes: THREE.Box3[] };

export type StrapAnchors = {
  /** Objet du modèle (échelle appliquée), qui porte les attaches et le corps du sac. */
  model: THREE.Object3D;
  left: THREE.Object3D;
  right: THREE.Object3D;
};

const createVectors = (x: number, y: number, z: number) =>
  Array.from({ length: LAST + 1 }, () => new THREE.Vector3(x, y, z));

export class Strap {
  /** Rappel vers la forme au repos, de 0 à 1 : ramène la sangle en place quand le sac se repose. */
  hold = 0;
  /** Pendant ce rappel : angle (rad) dont la forme est basculée vers l'arrière autour des attaches. */
  swing = 0;

  private mesh: StrapMesh;
  private bending: BendingSolver;
  private scale: number;
  private segmentLength: number;
  private pendingTime = 0;

  private points: THREE.Vector3[] = [];
  private previous: THREE.Vector3[] = [];
  /** Sens de la largeur et de l'épaisseur en chaque point (monde). */
  private sides = createVectors(0, 0, 1);
  private normals = createVectors(1, 0, 0);
  /** Angle de la largeur dans le repère transporté le long de la courbe. */
  private angles = new Float32Array(LAST + 1);

  /** Forme au repos, dans le repère du sac. */
  private restPoints: THREE.Vector3[] = [];
  private restAngles = new Float32Array(LAST + 1);

  private leftEnd = new THREE.Vector3();
  private rightEnd = new THREE.Vector3();
  private worldToModel = new THREE.Matrix4();

  constructor(
    private anchors: StrapAnchors,
    materials: StrapMaterials,
    private obstacles: StrapObstacles,
  ) {
    anchors.model.updateWorldMatrix(true, true);
    this.scale = new THREE.Vector3().setFromMatrixScale(anchors.model.matrixWorld).x;
    this.segmentLength = (STRAP_LENGTH * this.scale) / LAST;
    this.bending = new BendingSolver(LAST, bendingStiffness());
    this.mesh = new StrapMesh(this.scale, materials);
    this.settle();
  }

  get object() {
    return this.mesh.group;
  }

  update(dt: number) {
    this.pendingTime = Math.min(this.pendingTime + dt, MAX_FRAME);
    while (this.pendingTime >= TIME_STEP) {
      this.simulateStep();
      this.pendingTime -= TIME_STEP;
    }
    this.orient(12);
    this.mesh.update(this.points, this.sides);
  }

  /** Repart de la forme de départ et laisse tomber la sangle d'un coup, sans l'afficher. */
  settle() {
    this.resetToArch();
    const steps = 5 / TIME_STEP;
    for (let i = 0; i < steps; i++) {
      this.simulateStep();
      if (i % 20 === 0) this.orient(10);
    }
    this.orient(100);
    this.mesh.update(this.points, this.sides);
    this.saveRestShape();
  }

  /** Petite impulsion (le couvercle claque). */
  nudge(strength: number) {
    for (let i = 1; i < LAST; i++) {
      const push = Math.sin((Math.PI * i) / LAST) * strength * this.scale * TIME_STEP;
      this.previous[i].x -= push * 0.6;
      this.previous[i].z += push;
    }
  }

  private get modelToWorld() {
    return this.anchors.model.matrixWorld;
  }

  private readAnchors() {
    this.anchors.left.getWorldPosition(this.leftEnd);
    this.anchors.right.getWorldPosition(this.rightEnd);
  }

  /** Forme de départ : une arche penchée vers l'avant du sac (elle tombe ensuite devant lui). */
  private resetToArch() {
    this.readAnchors();
    const forward = new THREE.Vector3(0, 0, 1).transformDirection(this.modelToWorld);
    forward.y = 0;
    forward.normalize();
    const up = new THREE.Vector3(0, Math.cos(INITIAL_LEAN), 0).addScaledVector(
      forward,
      Math.sin(INITIAL_LEAN),
    );
    const span = this.leftEnd.distanceTo(this.rightEnd);
    const rise = Math.max(0.05, (STRAP_LENGTH * this.scale - span) / 2.2);
    this.points = Array.from({ length: LAST + 1 }, (_, i) =>
      this.leftEnd
        .clone()
        .lerp(this.rightEnd, i / LAST)
        .addScaledVector(up, rise * Math.sin((Math.PI * i) / LAST)),
    );
    this.previous = this.points.map((point) => point.clone());
    this.angles.fill(0);
    this.orient(200);
  }

  private saveRestShape() {
    this.worldToModel.copy(this.modelToWorld).invert();
    this.restPoints = this.points.map((point) => point.clone().applyMatrix4(this.worldToModel));
    this.restAngles.set(this.angles);
  }

  private simulateStep() {
    this.readAnchors();
    this.applyInertiaAndGravity();
    if (this.hold > 0 && this.restPoints.length) this.pullTowardsRestShape();
    this.attachEnds();
    this.bending.solve(this.points);
    for (let iteration = 0; iteration < LENGTH_ITERATIONS; iteration++) {
      this.keepLength(iteration % 2 === 1);
      this.collide();
    }
  }

  private applyInertiaAndGravity() {
    const fall = GRAVITY * this.scale * TIME_STEP * TIME_STEP;
    for (let i = 1; i < LAST; i++) {
      const point = this.points[i];
      const previous = this.previous[i];
      const vx = (point.x - previous.x) * DAMPING;
      const vy = (point.y - previous.y) * DAMPING;
      const vz = (point.z - previous.z) * DAMPING;
      previous.copy(point);
      point.x += vx;
      point.y += vy + fall;
      point.z += vz;
    }
  }

  private pullTowardsRestShape() {
    const strength = 0.06 * this.hold ** 2;
    const pivot = this.restPoints[0];
    const cos = Math.cos(this.swing);
    const sin = Math.sin(this.swing);
    const target = new THREE.Vector3();
    for (let i = 2; i < LAST - 1; i++) {
      const rest = this.restPoints[i];
      const y = rest.y - pivot.y;
      const z = rest.z - pivot.z;
      target
        .set(rest.x, pivot.y + y * cos + z * sin, pivot.z + z * cos - y * sin)
        .applyMatrix4(this.modelToWorld);
      this.points[i].lerp(target, strength);
    }
  }

  /** La sangle prolonge la partie cousue : elle monte droit avant de retomber. */
  private attachEnds() {
    const rise = new THREE.Vector3(0, 1, 0)
      .transformDirection(this.modelToWorld)
      .multiplyScalar(this.segmentLength);
    this.points[0].copy(this.leftEnd);
    this.points[LAST].copy(this.rightEnd);
    this.points[1].copy(this.leftEnd).add(rise);
    this.points[LAST - 1].copy(this.rightEnd).add(rise);
  }

  /** Ramène chaque segment à sa longueur. Le sens de balayage alterne, pour ne pas tirer la sangle d'un côté. */
  private keepLength(backwards: boolean) {
    for (let j = 1; j < LAST - 1; j++) {
      const i = backwards ? LAST - 1 - j : j;
      const start = this.points[i];
      const end = this.points[i + 1];
      const dx = end.x - start.x;
      const dy = end.y - start.y;
      const dz = end.z - start.z;
      const distance = Math.hypot(dx, dy, dz) || 1e-6;
      const correction = (distance - this.segmentLength) / distance;
      // les points 1 et LAST - 1 sont fixes : l'autre bout prend toute la correction
      const startShare = i === 1 ? 0 : i === LAST - 2 ? 1 : 0.5;
      const endShare = 1 - startShare;
      start.x += dx * correction * startShare;
      start.y += dy * correction * startShare;
      start.z += dz * correction * startShare;
      end.x -= dx * correction * endShare;
      end.y -= dy * correction * endShare;
      end.z -= dz * correction * endShare;
    }
  }

  private collide() {
    this.worldToModel.copy(this.modelToWorld).invert();
    const halfWidth = (STRAP_WIDTH * this.scale) / 2;
    const halfThickness = (STRAP_THICKNESS * this.scale) / 2 + COLLISION_MARGIN * this.scale;
    for (let i = 2; i < LAST - 1; i++) {
      // demi-encombrement vertical : la sangle posée sur la tranche est plus haute qu'à plat
      const halfHeight =
        halfWidth * Math.abs(this.sides[i].y) + halfThickness * Math.abs(this.normals[i].y);
      this.collideWithFloor(i, halfHeight);
      for (const box of this.obstacles.boxes) this.collideWithBox(i, box, halfHeight);
      this.collideWithBag(i);
    }
  }

  private collideWithFloor(i: number, halfHeight: number) {
    const lowest = this.obstacles.floorY + halfHeight;
    if (this.points[i].y >= lowest) return;
    this.points[i].y = lowest;
    this.applyFriction(i);
  }

  private collideWithBox(i: number, { min, max }: THREE.Box3, halfHeight: number) {
    const point = this.points[i];
    const top = max.y + halfHeight;
    const inside =
      point.x > min.x &&
      point.x < max.x &&
      point.z > min.z &&
      point.z < max.z &&
      point.y < top &&
      point.y > min.y;
    if (!inside) return;
    const toTop = top - point.y;
    const toLeft = point.x - min.x;
    const toRight = max.x - point.x;
    const toBack = point.z - min.z;
    const toFront = max.z - point.z;
    // sortie par la face la plus proche
    const nearest = Math.min(toTop, toLeft, toRight, toBack, toFront);
    if (nearest === toTop) {
      point.y = top;
      this.applyFriction(i);
    } else if (nearest === toLeft) point.x = min.x;
    else if (nearest === toRight) point.x = max.x;
    else if (nearest === toBack) point.z = min.z;
    else point.z = max.z;
  }

  /** Corps du sac : calcul dans le repère du modèle, en mètres. */
  private collideWithBag(i: number) {
    const local = this.points[i].clone().applyMatrix4(this.worldToModel);
    const nearBag =
      local.y < BAG_TOP + BROAD_MARGIN &&
      local.y > -0.01 &&
      Math.abs(local.x) < BAG_HALF_WIDTH + BROAD_MARGIN;
    if (!nearBag) return;

    const side = this.sides[i].clone().transformDirection(this.worldToModel);
    const normal = this.normals[i].clone().transformDirection(this.worldToModel);
    const halfExtent = (axis: 'x' | 'y' | 'z') =>
      (STRAP_WIDTH / 2) * Math.abs(side[axis]) +
      (STRAP_THICKNESS / 2 + COLLISION_MARGIN) * Math.abs(normal[axis]);
    const halfWidth = BAG_HALF_WIDTH + halfExtent('x');
    const halfDepth = halfExtent('z');
    const u = local.x / halfWidth;

    const toFront = bagFrontZ(u) + halfDepth - local.z;
    const toBack = local.z - (bagBackZ(u) - halfDepth);
    const toSide = halfWidth - Math.abs(local.x);
    const toTop = BAG_TOP + halfExtent('y') - local.y;
    if (toFront <= 0 || toBack <= 0 || toSide <= 0 || toTop <= 0) return;

    const nearest = Math.min(toFront, toBack, toSide, toTop);
    if (nearest === toTop) local.y += toTop;
    else if (nearest === toSide) local.x += Math.sign(local.x) * toSide;
    else if (nearest === toFront) local.z += toFront;
    else local.z -= toBack;
    this.points[i].copy(local.applyMatrix4(this.modelToWorld));
  }

  /** Un point posé ne glisse presque plus. */
  private applyFriction(i: number) {
    const point = this.points[i];
    const previous = this.previous[i];
    previous.x += (point.x - previous.x) * FRICTION;
    previous.z += (point.z - previous.z) * FRICTION;
  }

  /**
   * Oriente la sangle : repère transporté sans vrille depuis la patte gauche, puis un angle par point qui minimise
   * la flexion dans la largeur (elle préfère se vriller) et la vrille. Les deux bouts sont tenus par les pattes.
   */
  private orient(iterations: number) {
    const bagAxis = new THREE.Vector3(0, 0, 1).transformDirection(this.modelToWorld);
    const { wanted, pull } = this.transportFrames(bagAxis);
    const { angles } = this;
    const restored = this.hold > 0.95 && this.swing < 0.02;
    if (restored) angles.set(this.restAngles);

    const lastAngle = Math.atan2(bagAxis.dot(this.normals[LAST]), bagAxis.dot(this.sides[LAST]));
    angles[0] = 0;
    angles[LAST] = nearestHalfTurn(lastAngle, angles[LAST]);
    const twist = TWIST_RESISTANCE / (STRAP_LENGTH / LAST);
    for (let iteration = 0; iteration < iterations; iteration++)
      for (let j = 1; j < LAST; j++) {
        const i = iteration % 2 ? LAST - j : j;
        angles[i] =
          (twist * (angles[i - 1] + angles[i + 1]) +
            pull[i] * nearestHalfTurn(wanted[i], angles[i])) /
          (2 * twist + pull[i]);
      }
    this.rotateFrames();
  }

  /**
   * Repère (largeur, épaisseur) transporté le long de la courbe. Renvoie, pour chaque point, l'angle où la sangle plie
   * dans son épaisseur (`wanted`) et la force qui l'y ramène (`pull`).
   */
  private transportFrames(startSide: THREE.Vector3) {
    const { points, sides, normals } = this;
    const wanted = new Float32Array(LAST + 1);
    const pull = new Float32Array(LAST + 1);
    const tangent = new THREE.Vector3();
    const incoming = new THREE.Vector3();
    const outgoing = new THREE.Vector3();
    const bend = new THREE.Vector3();
    const carried = startSide.clone();
    for (let i = 0; i <= LAST; i++) {
      tangent.subVectors(points[Math.min(i + 1, LAST)], points[Math.max(i - 1, 0)]).normalize();
      sides[i].copy(carried).addScaledVector(tangent, -carried.dot(tangent)).normalize();
      carried.copy(sides[i]);
      normals[i].crossVectors(tangent, sides[i]);
      if (i === 0 || i === LAST) continue;
      incoming.subVectors(points[i], points[i - 1]).normalize();
      outgoing.subVectors(points[i + 1], points[i]).normalize();
      bend.crossVectors(incoming, outgoing);
      wanted[i] = Math.atan2(bend.dot(normals[i]), bend.dot(sides[i]));
      pull[i] = (SIDEWAYS_RESISTANCE * bend.lengthSq()) / (STRAP_LENGTH / LAST);
    }
    return { wanted, pull };
  }

  private rotateFrames() {
    const side = new THREE.Vector3();
    for (let i = 0; i <= LAST; i++) {
      const cos = Math.cos(this.angles[i]);
      const sin = Math.sin(this.angles[i]);
      side.copy(this.sides[i]);
      this.sides[i].multiplyScalar(cos).addScaledVector(this.normals[i], sin);
      this.normals[i].multiplyScalar(cos).addScaledVector(side, -sin);
    }
  }
}

function bendingStiffness() {
  const base = (TIME_STEP * TIME_STEP * STIFFNESS ** 3 * -GRAVITY) / (STRAP_LENGTH / LAST) ** 4;
  const stiffness = new Float64Array(LAST + 1);
  for (let i = 1; i < LAST; i++) {
    const position = i / LAST;
    const overlapping = position > OVERLAP_START && position < OVERLAP_END;
    stiffness[i] = base * (overlapping ? OVERLAP_STIFFNESS : 1);
  }
  return stiffness;
}

/** Une sangle retournée d'un demi-tour est la même : on garde le tour le plus proche de `reference`. */
const nearestHalfTurn = (angle: number, reference: number) =>
  angle + Math.PI * Math.round((reference - angle) / Math.PI);
