/*
 * Bandoulière du sac Fermoir : une lame de cuir assez raide, simulée (Verlet, flexion élastique résolue en implicite,
 * contraintes de longueur), tenue par les deux pattes du sac (nœuds `attache_g` / `attache_d` du GLB). D'après les photos,
 * elle monte droit des pattes, tient en grandes boucles au-dessus du sac et se pose sur la tranche : une sangle ne plie
 * que dans son épaisseur, sa largeur suit donc l'axe de la courbe (voir `frames`).
 */
import * as THREE from 'three';
import { PITCH, stitchLeather } from './couture';

export type Box = { min: THREE.Vector3; max: THREE.Vector3 };

const N = 72; // segments
const LEN = 1.1; // longueur libre de la sangle (m, échelle du modèle), entre les deux parties cousues
const WIDTH = 0.018,
  THICK = 0.0036;
// Raideur en flexion : longueur (m) au bout de laquelle la sangle commence à ployer sous son poids, (EI / poids au mètre)^(1/3).
// 0,05 = ruban mou, 0,16 = cuir doublé et cousu des photos, 0,3 = presque un jonc.
const STIFF = 0.16;
const LAP_STIFF = 3; // le recouvrement (deux épaisseurs) plie d'autant moins
const HARD = 10,
  TWIST = 1.3; // résistance à plier dans la largeur, et à se vriller, par rapport à la flexion normale
const SUB = 3,
  R = N * SUB; // sections dessinées : la courbe simulée est lissée
const LAP0 = 0.14,
  LAP1 = 0.34; // recouvrement des deux bouts (fraction de la longueur), tenu par un passant et un rivet
// Corps du sac (shoot-blender/scripts/sac.py) : contour ovale creusé au dos, 28 × 11,5 × 17 cm, façade vers +z.
const HALF_W = 0.14,
  DEPTH = 0.115,
  TOP = 0.17,
  POW = 2.25;
const oval = (u: number) =>
  Math.pow(Math.max(0, 1 - Math.pow(Math.min(1, Math.abs(u)), POW)), 1 / POW);
const hollow = (u: number) => {
  const f = oval(u);
  return f - 0.52 * Math.exp(-((u / 0.46) ** 2)) * Math.sqrt(f);
};
const BACK = Math.max(...Array.from({ length: 201 }, (_, i) => hollow(i / 200)));
const KZ = DEPTH / (BACK + 0.92),
  MID = (BACK - 0.92) / 2;
const zFront = (u: number) => (0.92 * oval(u) + MID) * KZ,
  zBack = (u: number) => -(hollow(u) - MID) * KZ;
const KEEP = Math.round(R * (LAP0 + 0.035)),
  RIVET = Math.round(R * (LAP0 + 0.1));
const GRAV = -9.81;
// Pas courts et peu d'itérations : la longueur reste exacte sans créer de plis.
const H = 1 / 600,
  ITER = 4,
  DAMP = 0.985 ** (120 * H);

/** Géométrie sans piqûre dans la matière du sac : distances « loin de toute couture ». */
function sansCouture(g: THREE.BufferGeometry) {
  const far = new THREE.BufferAttribute(
    new Float32Array(g.attributes.position.count * 2).fill(50),
    2,
  );
  return g.setAttribute('uv1', far).setAttribute('uv2', far);
}

export class Strap {
  mesh: THREE.Mesh;
  /** Passant de cuir et rivet, posés sur le recouvrement. */
  keeper: THREE.Group;
  rivet: THREE.Mesh;
  stitches: THREE.Mesh;
  floorY = -Infinity;
  boxes: Box[] = [];
  private p: THREE.Vector3[] = [];
  private q: THREE.Vector3[] = [];
  private seg: number;
  private s: number;
  private a = new THREE.Vector3();
  private b = new THREE.Vector3();
  private inv = new THREE.Matrix4();
  private pos: Float32Array;
  private geo: THREE.BufferGeometry;
  private acc = 0;
  /** Forme au repos (repère du sac) et rappel vers elle, de 0 à 1 : ramène la sangle en place quand le sac se repose. */
  private rest: THREE.Vector3[] = [];
  private restAngle = new Float32Array(N + 1);
  hold = 0;
  /** Pendant ce rappel : angle (rad) dont la forme est basculée vers l'arrière autour des deux attaches. 0 = au repos, devant le sac. */
  swing = 0;
  private low: Float64Array[] = [];
  private diag = new Float64Array(N + 1);
  private bend = new Float64Array(N + 1);
  /** Sens de la largeur de la sangle à chaque point (monde), et angle correspondant dans le repère transporté. */
  private side: THREE.Vector3[] = Array.from({ length: N + 1 }, () => new THREE.Vector3(0, 0, 1));
  private nrm: THREE.Vector3[] = Array.from({ length: N + 1 }, () => new THREE.Vector3(1, 0, 0));
  private angle = new Float32Array(N + 1);

  /**
   * @param root   objet du modèle (échelle appliquée), qui porte les attaches et le corps
   * @param ag, ad nœuds d'attache gauche et droite
   * @param mat    matière du cuir (partagée avec le sac : le coloris suit)
   * @param metal  matière du rivet
   * @param thread couleur du fil
   */
  constructor(
    private root: THREE.Object3D,
    private ag: THREE.Object3D,
    private ad: THREE.Object3D,
    mat: THREE.Material,
    metal: THREE.Material,
    thread: THREE.Color,
  ) {
    root.updateWorldMatrix(true, true);
    this.s = new THREE.Vector3().setFromMatrixScale(root.matrixWorld).x;
    this.seg = (LEN * this.s) / N;
    this.factor(H);
    // géométrie : 4 sommets par section (ruban épais), faces entre sections
    this.pos = new Float32Array((R + 1) * 4 * 3);
    const idx: number[] = [];
    for (let i = 0; i < R; i++)
      for (let k = 0; k < 4; k++) {
        const a = i * 4 + k,
          b = i * 4 + ((k + 1) % 4);
        idx.push(a, b, b + 4, a, b + 4, a + 4);
      }
    this.geo = new THREE.BufferGeometry();
    this.geo.setAttribute(
      'position',
      new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage),
    );
    // UV : u en travers de la sangle, v le long (le grain du cuir et sa carte de relief suivent la sangle)
    const uv = new Float32Array((R + 1) * 4 * 2);
    for (let i = 0; i <= R; i++)
      for (let k = 0; k < 4; k++) {
        uv[(i * 4 + k) * 2] = [0, WIDTH / 0.12, WIDTH / 0.12, 0][k];
        uv[(i * 4 + k) * 2 + 1] = (i * LEN) / R / 0.12;
      }
    this.geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    // relief de la piqûre : même matière que le sac (la couleur est partagée, le coloris suit), lignes à 6,9 mm de l'axe
    const uv1 = new Float32Array((R + 1) * 4 * 2),
      uv2 = new Float32Array((R + 1) * 4 * 2).fill(50);
    for (let i = 0; i <= R; i++)
      for (let k = 0; k < 4; k++) {
        uv1[(i * 4 + k) * 2] = [-1, 1, 1, -1][k] * WIDTH * 500;
        uv1[(i * 4 + k) * 2 + 1] = (i * LEN * 1000) / R / PITCH;
      }
    this.geo.setAttribute('uv1', new THREE.BufferAttribute(uv1, 2));
    this.geo.setAttribute('uv2', new THREE.BufferAttribute(uv2, 2));
    this.geo.setIndex(idx);
    const cuir = mat.clone() as THREE.MeshStandardMaterial;
    cuir.color = (mat as THREE.MeshStandardMaterial).color;
    cuir.clippingPlanes = mat.clippingPlanes;
    cuir.userData = { mm: { value: 0.001 * this.s } };
    stitchLeather(cuir, 6.9, false);
    this.mesh = new THREE.Mesh(this.geo, cuir);
    this.mesh.name = 'bandouliere';
    this.mesh.castShadow = this.mesh.receiveShadow = true;
    this.mesh.frustumCulled = false;
    // piqûre : même ruban, recouvert d'un pointillé le long des deux bords
    const sg = new THREE.BufferGeometry();
    sg.setAttribute('position', this.geo.attributes.position);
    sg.setAttribute(
      'normal',
      this.geo.attributes.normal ?? new THREE.BufferAttribute(new Float32Array(this.pos.length), 3),
    );
    this.geo.setAttribute('normal', sg.attributes.normal);
    sg.setIndex(idx);
    const suv = new Float32Array((R + 1) * 4 * 2);
    for (let i = 0; i <= R; i++)
      for (let k = 0; k < 4; k++) {
        suv[(i * 4 + k) * 2] = [0, 1, 1, 0][k];
        suv[(i * 4 + k) * 2 + 1] = (i * LEN) / R / 0.0132;
      }
    sg.setAttribute('uv', new THREE.BufferAttribute(suv, 2));
    const cv = document.createElement('canvas');
    cv.width = 256;
    cv.height = 128;
    const cx = cv.getContext('2d')!;
    cx.strokeStyle = '#fff';
    cx.lineWidth = 8;
    cx.lineCap = 'round';
    for (const x of [30, 226])
      for (let k = 0; k < 4; k++) {
        cx.beginPath();
        cx.moveTo(x, k * 32 + 7);
        cx.lineTo(x, k * 32 + 25);
        cx.stroke();
      }
    const tex = new THREE.CanvasTexture(cv);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.anisotropy = 16;
    this.stitches = new THREE.Mesh(
      sg,
      new THREE.MeshStandardMaterial({
        color: thread,
        roughness: 0.6,
        alphaMap: tex,
        transparent: true,
        side: THREE.DoubleSide,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      }),
    );
    this.stitches.material.clippingPlanes = mat.clippingPlanes;
    this.stitches.frustumCulled = false;
    // le passant : une petite boucle de cuir autour des deux épaisseurs
    this.keeper = new THREE.Group();
    const w = 0.0215 * this.s,
      h = 0.0115 * this.s,
      t = 0.0018 * this.s,
      l = 0.0095 * this.s;
    for (const [y, z, sy, sz] of [
      [0, w / 2, h, t],
      [0, -w / 2, h, t],
      [h / 2, 0, t, w + t],
      [-h / 2, 0, t, w + t],
    ]) {
      const m = new THREE.Mesh(sansCouture(new THREE.BoxGeometry(l, sy, sz)), mat);
      m.position.set(0, y, z);
      m.castShadow = m.receiveShadow = true;
      this.keeper.add(m);
    }
    this.rivet = new THREE.Mesh(
      new THREE.SphereGeometry(0.0034 * this.s, 20, 12).scale(1, 0.5, 1),
      metal,
    );
    this.rivet.castShadow = true;
    this.reset();
  }

  private anchors() {
    this.ag.getWorldPosition(this.a);
    this.ad.getWorldPosition(this.b);
  }
  /** Repart d'une sangle en arche penchée vers l'avant du sac (elle tombe ensuite devant lui). */
  reset(lean = 1.0) {
    this.anchors();
    this.p = [];
    this.q = [];
    const fwd = new THREE.Vector3(0, 0, 1).transformDirection(this.root.matrixWorld);
    fwd.y = 0;
    fwd.normalize();
    const up = new THREE.Vector3(0, Math.cos(lean), 0).addScaledVector(fwd, Math.sin(lean));
    const span = this.a.distanceTo(this.b);
    const rise = Math.max(0.05, (LEN * this.s - span) / 2.2);
    for (let i = 0; i <= N; i++) {
      const u = i / N;
      const v = this.a
        .clone()
        .lerp(this.b, u)
        .addScaledVector(up, rise * Math.sin(Math.PI * u));
      this.p.push(v);
      this.q.push(v.clone());
    }
    this.angle.fill(0);
    this.frames(200);
  }
  /** Fait tomber la sangle d'un coup (mouvement réduit, ou mise en place avant l'affichage). */
  settle(seconds = 4) {
    for (let i = 0; i < seconds / H; i++) {
      this.sub(H);
      if (i % 20 === 0) this.frames(10);
    }
    this.frames(100);
    this.write();
    this.inv.copy(this.root.matrixWorld).invert();
    this.rest = this.p.map((p) => p.clone().applyMatrix4(this.inv));
    this.restAngle.set(this.angle);
  }

  /** Petite impulsion (le sac bouge, le couvercle claque). */
  nudge(strength = 0.6) {
    for (let i = 1; i < N; i++) {
      const k = Math.sin((Math.PI * i) / N) * strength * this.s * H;
      this.q[i].x -= k * 0.6;
      this.q[i].z += k;
    }
  }

  update(dt: number) {
    this.acc = Math.min(this.acc + dt, 1 / 20);
    while (this.acc >= H) {
      this.sub(H);
      this.acc -= H;
    }
    this.frames(12);
    this.write();
  }

  /**
   * Flexion élastique : énergie = somme des (p[i-1] - 2 p[i] + p[i+1])², matrice à cinq diagonales constante,
   * factorisée une fois (LDLᵀ). Résolue en implicite, elle reste stable quelle que soit la raideur.
   */
  private factor(h: number) {
    const k = (h * h * STIFF ** 3 * -GRAV) / (LEN / N) ** 4;
    for (let i = 1; i < N; i++) {
      const u = i / N;
      this.bend[i] = k * (u > LAP0 && u < LAP1 ? LAP_STIFF : 1);
    }
    const B = this.bend,
      l1 = new Float64Array(N + 1),
      l2 = new Float64Array(N + 1),
      D = this.diag;
    for (let i = 2; i <= N - 2; i++) {
      const a0 = 1 + B[i - 1] + 4 * B[i] + B[i + 1],
        a1 = i > 2 ? -2 * (B[i - 1] + B[i]) : 0,
        a2 = i > 3 ? B[i - 1] : 0;
      l2[i] = i > 3 ? a2 / D[i - 2] : 0;
      l1[i] = i > 2 ? (a1 - (i > 3 ? l2[i] * D[i - 2] * l1[i - 1] : 0)) / D[i - 1] : 0;
      D[i] = a0 - (i > 2 ? l1[i] ** 2 * D[i - 1] : 0) - (i > 3 ? l2[i] ** 2 * D[i - 2] : 0);
    }
    this.low = [l1, l2];
  }
  private flex() {
    const [l1, l2] = this.low,
      D = this.diag,
      B = this.bend,
      P = this.p;
    for (const c of ['x', 'y', 'z'] as const) {
      // les deux points de chaque bout sont tenus par la couture : ils passent au second membre
      P[2][c] += 2 * (B[1] + B[2]) * P[1][c] - B[1] * P[0][c];
      P[3][c] -= B[2] * P[1][c];
      P[N - 2][c] += 2 * (B[N - 1] + B[N - 2]) * P[N - 1][c] - B[N - 1] * P[N][c];
      P[N - 3][c] -= B[N - 2] * P[N - 1][c];
      for (let i = 3; i <= N - 2; i++)
        P[i][c] -= l1[i] * P[i - 1][c] + (i > 3 ? l2[i] * P[i - 2][c] : 0);
      for (let i = 2; i <= N - 2; i++) P[i][c] /= D[i];
      for (let i = N - 3; i >= 2; i--)
        P[i][c] -= l1[i + 1] * P[i + 1][c] + (i < N - 3 ? l2[i + 2] * P[i + 2][c] : 0);
    }
  }

  private sub(h: number) {
    this.anchors();
    const g = GRAV * this.s * h * h;
    for (let i = 1; i < N; i++) {
      const p = this.p[i],
        q = this.q[i];
      const vx = (p.x - q.x) * DAMP,
        vy = (p.y - q.y) * DAMP,
        vz = (p.z - q.z) * DAMP;
      q.copy(p);
      p.x += vx;
      p.y += vy + g;
      p.z += vz;
    }
    if (this.hold > 0 && this.rest.length) {
      const v = new THREE.Vector3(),
        k = 0.06 * this.hold ** 2,
        o = this.rest[0],
        cs = Math.cos(this.swing),
        sn = Math.sin(this.swing);
      for (let i = 2; i < N - 1; i++) {
        const r = this.rest[i],
          y = r.y - o.y,
          z = r.z - o.z;
        this.p[i].lerp(
          v
            .set(r.x, o.y + y * cs + z * sn, o.z + z * cs - y * sn)
            .applyMatrix4(this.root.matrixWorld),
          k,
        );
      }
    }
    this.p[0].copy(this.a);
    this.p[N].copy(this.b);
    // la sangle prolonge la partie cousue : elle monte droit avant de retomber
    const rise = new THREE.Vector3(0, 1, 0)
      .transformDirection(this.root.matrixWorld)
      .multiplyScalar(this.seg);
    this.p[1].copy(this.a).add(rise);
    this.p[N - 1].copy(this.b).add(rise);
    this.flex();
    for (let it = 0; it < ITER; it++) {
      // longueur constante ; balayage alterné, pour ne pas tirer la sangle d'un côté
      for (let j = 1; j < N - 1; j++) {
        const i = it % 2 ? N - 1 - j : j;
        const p0 = this.p[i],
          p1 = this.p[i + 1];
        const dx = p1.x - p0.x,
          dy = p1.y - p0.y,
          dz = p1.z - p0.z;
        const d = Math.hypot(dx, dy, dz) || 1e-6;
        const k = (d - this.seg) / d;
        const f0 = i === 1 ? 0 : i === N - 2 ? 1 : 0.5,
          f1 = 1 - f0;
        p0.x += dx * k * f0;
        p0.y += dy * k * f0;
        p0.z += dz * k * f0;
        p1.x -= dx * k * f1;
        p1.y -= dy * k * f1;
        p1.z -= dz * k * f1;
      }
      this.collide();
    }
  }

  private collide() {
    const W = (WIDTH * this.s) / 2,
      T = (THICK * this.s) / 2 + 0.001 * this.s;
    this.inv.copy(this.root.matrixWorld).invert();
    const v = new THREE.Vector3(),
      sd = new THREE.Vector3(),
      nm = new THREE.Vector3();
    const grip = (p: THREE.Vector3, q: THREE.Vector3) => {
      q.x += (p.x - q.x) * 0.35;
      q.z += (p.z - q.z) * 0.35;
    };
    for (let i = 2; i < N - 1; i++) {
      const p = this.p[i],
        q = this.q[i];
      // demi-encombrement vertical : la sangle posée sur la tranche est plus haute qu'à plat
      const half = W * Math.abs(this.side[i].y) + T * Math.abs(this.nrm[i].y);
      // sol (avec frottement : le point posé ne glisse presque plus)
      if (p.y < this.floorY + half) {
        p.y = this.floorY + half;
        grip(p, q);
      }
      // boîtes (assise de la chaise)
      for (const bx of this.boxes) {
        if (
          p.x > bx.min.x &&
          p.x < bx.max.x &&
          p.z > bx.min.z &&
          p.z < bx.max.z &&
          p.y < bx.max.y + half &&
          p.y > bx.min.y
        ) {
          const dTop = bx.max.y + half - p.y;
          const dx0 = p.x - bx.min.x,
            dx1 = bx.max.x - p.x,
            dz0 = p.z - bx.min.z,
            dz1 = bx.max.z - p.z;
          const m = Math.min(dTop, dx0, dx1, dz0, dz1);
          if (m === dTop) {
            p.y = bx.max.y + half;
            grip(p, q);
          } else if (m === dx0) p.x = bx.min.x;
          else if (m === dx1) p.x = bx.max.x;
          else if (m === dz0) p.z = bx.min.z;
          else p.z = bx.max.z;
        }
      }
      // corps du sac : super-ellipse (repère du modèle, en mètres)
      v.copy(p).applyMatrix4(this.inv);
      if (v.y < TOP + 0.012 && v.y > -0.01 && Math.abs(v.x) < HALF_W + 0.012) {
        sd.copy(this.side[i]).transformDirection(this.inv);
        nm.copy(this.nrm[i]).transformDirection(this.inv);
        const ext = (a: number, b: number) =>
          (WIDTH / 2) * Math.abs(a) + (THICK / 2 + 0.001) * Math.abs(b);
        const mx = ext(sd.x, nm.x),
          my = ext(sd.y, nm.y),
          mz = ext(sd.z, nm.z);
        const u = v.x / (HALF_W + mx);
        const dF = zFront(u) + mz - v.z,
          dB = v.z - (zBack(u) - mz),
          dX = HALF_W + mx - Math.abs(v.x),
          dT = TOP + my - v.y;
        if (dF > 0 && dB > 0 && dX > 0 && dT > 0) {
          const d = Math.min(dF, dB, dX, dT);
          if (d === dT) v.y += dT;
          else if (d === dX) v.x += Math.sign(v.x) * dX;
          else if (d === dF) v.z += dF;
          else v.z -= dB;
          p.copy(v.applyMatrix4(this.root.matrixWorld));
        }
      }
    }
  }

  /**
   * Oriente la sangle : repère transporté sans vrille depuis la patte gauche, puis un angle par point qui minimise
   * la flexion dans la largeur (elle préfère se vriller) et la vrille ; les deux bouts sont tenus par les pattes.
   */
  private frames(iterations: number) {
    const P = this.p,
      U = this.side,
      V = this.nrm,
      A = this.angle;
    const axis = new THREE.Vector3(0, 0, 1).transformDirection(this.root.matrixWorld);
    const t = new THREE.Vector3(),
      e0 = new THREE.Vector3(),
      e1 = new THREE.Vector3(),
      bn = new THREE.Vector3(),
      prev = axis.clone();
    const ds = LEN / N,
      c = TWIST / ds;
    const want = new Float32Array(N + 1),
      pull = new Float32Array(N + 1);
    for (let i = 0; i <= N; i++) {
      t.subVectors(P[Math.min(i + 1, N)], P[Math.max(i - 1, 0)]).normalize();
      U[i].copy(prev).addScaledVector(t, -prev.dot(t)).normalize();
      prev.copy(U[i]);
      V[i].crossVectors(t, U[i]);
      if (i > 0 && i < N) {
        e0.subVectors(P[i], P[i - 1]).normalize();
        e1.subVectors(P[i + 1], P[i]).normalize();
        bn.crossVectors(e0, e1);
        want[i] = Math.atan2(bn.dot(V[i]), bn.dot(U[i]));
        pull[i] = (HARD * bn.lengthSq()) / ds;
      }
    }
    // une sangle retournée d'un demi-tour est la même : on garde le tour le plus proche
    const near = (a: number, ref: number) => a + Math.PI * Math.round((ref - a) / Math.PI);
    if (this.hold > 0.95 && this.swing < 0.02) A.set(this.restAngle);
    A[0] = 0;
    A[N] = near(Math.atan2(axis.dot(V[N]), axis.dot(U[N])), A[N]);
    for (let it = 0; it < iterations; it++)
      for (let j = 1; j < N; j++) {
        const i = it % 2 ? N - j : j;
        A[i] = (c * (A[i - 1] + A[i + 1]) + pull[i] * near(want[i], A[i])) / (2 * c + pull[i]);
      }
    for (let i = 0; i <= N; i++) {
      const cs = Math.cos(A[i]),
        sn = Math.sin(A[i]);
      e0.copy(U[i]);
      U[i].multiplyScalar(cs).addScaledVector(V[i], sn);
      V[i].multiplyScalar(cs).addScaledVector(e0, -sn);
    }
  }

  /** Courbe de Catmull-Rom qui passe par les points simulés. */
  private curve() {
    const P = this.p,
      out: THREE.Vector3[] = [];
    for (let i = 0; i < N; i++) {
      const a = P[Math.max(i - 1, 0)],
        b = P[i],
        c = P[i + 1],
        d = P[Math.min(i + 2, N)];
      for (let k = 0; k < SUB; k++) {
        const t = k / SUB,
          t2 = t * t,
          t3 = t2 * t;
        out.push(
          new THREE.Vector3()
            .addScaledVector(a, (-t3 + 2 * t2 - t) / 2)
            .addScaledVector(b, (3 * t3 - 5 * t2 + 2) / 2)
            .addScaledVector(c, (-3 * t3 + 4 * t2 + t) / 2)
            .addScaledVector(d, (t3 - t2) / 2),
        );
      }
    }
    out.push(P[N].clone());
    return out;
  }

  private write() {
    const P = this.curve();
    const t = new THREE.Vector3(),
      side = new THREE.Vector3(),
      nrm = new THREE.Vector3();
    const w = (WIDTH * this.s) / 2,
      th = (THICK * this.s) / 2;
    const corners = [
      [-1, 1],
      [1, 1],
      [1, -1],
      [-1, -1],
    ];
    for (let i = 0; i <= R; i++) {
      t.subVectors(P[Math.min(i + 1, R)], P[Math.max(i - 1, 0)]).normalize();
      const m = Math.min(Math.floor(i / SUB), N - 1);
      side.copy(this.side[m]).lerp(this.side[m + 1], i / SUB - m);
      side.addScaledVector(t, -side.dot(t)).normalize();
      nrm.crossVectors(t, side).normalize();
      // recouvrement : deux épaisseurs de cuir
      const lap = i > R * LAP0 && i < R * LAP1 ? 2 : 1;
      if (i === KEEP || i === RIVET) {
        const o = i === KEEP ? this.keeper : this.rivet;
        o.position.copy(P[i]);
        o.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(t, nrm, side));
        if (i === RIVET) o.position.addScaledVector(nrm, -th * 2); // face extérieure
      }
      const q = P[i];
      for (let k = 0; k < 4; k++) {
        const o = (i * 4 + k) * 3,
          a = corners[k][0],
          b = corners[k][1];
        this.pos[o] = q.x + side.x * w * a + nrm.x * th * lap * b;
        this.pos[o + 1] = q.y + side.y * w * a + nrm.y * th * lap * b;
        this.pos[o + 2] = q.z + side.z * w * a + nrm.z * th * lap * b;
      }
    }
    this.geo.attributes.position.needsUpdate = true;
    this.geo.computeVertexNormals();
    this.geo.computeBoundingSphere();
  }
}
