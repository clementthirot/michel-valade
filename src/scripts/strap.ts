/*
 * Bandoulière souple du sac Fermoir : une chaîne de points simulée (Verlet + contraintes de longueur),
 * accrochée aux deux pattes du sac (nœuds `attache_g` / `attache_d` du GLB), qui tombe sous la gravité
 * et se pose sur le sol, le corps du sac ou l'assise de la chaise. Rendue comme un ruban de cuir épais.
 */
import * as THREE from 'three';
import { PITCH, stitchLeather } from './couture';

export type Box = { min: THREE.Vector3; max: THREE.Vector3 };

const N = 72;                 // segments
const LEN = 1.1;              // longueur libre de la sangle (m, échelle du modèle), entre les deux parties cousues
const WIDTH = 0.018, THICK = 0.0036;
const BEND = 0.06;             // rayon de courbure minimal (m)
const SUB = 3, R = N * SUB;   // sections dessinées : la courbe simulée est lissée
const LAP0 = 0.14, LAP1 = 0.34; // recouvrement des deux bouts (fraction de la longueur), tenu par un passant et un rivet
// Corps du sac (shoot-blender/scripts/sac.py) : contour ovale creusé au dos, 28 × 11,5 × 17 cm, façade vers +z.
const HALF_W = 0.14, DEPTH = 0.115, TOP = 0.17, POW = 2.25;
const oval = (u: number) => Math.pow(Math.max(0, 1 - Math.pow(Math.min(1, Math.abs(u)), POW)), 1 / POW);
const hollow = (u: number) => { const f = oval(u); return f - 0.52 * Math.exp(-((u / 0.46) ** 2)) * Math.sqrt(f); };
const BACK = Math.max(...Array.from({ length: 201 }, (_, i) => hollow(i / 200)));
const KZ = DEPTH / (BACK + 0.92), MID = (BACK - 0.92) / 2;
const zFront = (u: number) => (0.92 * oval(u) + MID) * KZ, zBack = (u: number) => -(hollow(u) - MID) * KZ;
const KEEP = Math.round(R * (LAP0 + 0.035)), RIVET = Math.round(R * (LAP0 + 0.1));
const GRAV = -9.81;

/** Géométrie sans piqûre dans la matière du sac : distances « loin de toute couture ». */
function sansCouture(g: THREE.BufferGeometry) {
  const far = new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2).fill(50), 2);
  return g.setAttribute('uv1', far).setAttribute('uv2', far);
}

export class Strap {
  mesh: THREE.Mesh;
  /** Passant de cuir et rivet, posés sur le recouvrement. */
  keeper: THREE.Group; rivet: THREE.Mesh; stitches: THREE.Mesh;
  floorY = -Infinity;
  boxes: Box[] = [];
  private p: THREE.Vector3[] = []; private q: THREE.Vector3[] = [];
  private seg: number; private s: number;
  private a = new THREE.Vector3(); private b = new THREE.Vector3();
  private inv = new THREE.Matrix4();
  private pos: Float32Array; private geo: THREE.BufferGeometry;
  private acc = 0;
  private touch = new Float32Array(N + 1);

  /**
   * @param root   objet du modèle (échelle appliquée), qui porte les attaches et le corps
   * @param ag, ad nœuds d'attache gauche et droite
   * @param mat    matière du cuir (partagée avec le sac : le coloris suit)
   * @param metal  matière du rivet
   * @param thread couleur du fil
   */
  constructor(private root: THREE.Object3D, private ag: THREE.Object3D, private ad: THREE.Object3D, mat: THREE.Material, metal: THREE.Material, thread: THREE.Color) {
    root.updateWorldMatrix(true, true);
    this.s = new THREE.Vector3().setFromMatrixScale(root.matrixWorld).x;
    this.seg = (LEN * this.s) / N;
    // géométrie : 4 sommets par section (ruban épais), faces entre sections
    this.pos = new Float32Array((R + 1) * 4 * 3);
    const idx: number[] = [];
    for (let i = 0; i < R; i++) for (let k = 0; k < 4; k++) {
      const a = i * 4 + k, b = i * 4 + ((k + 1) % 4);
      idx.push(a, b, b + 4, a, b + 4, a + 4);
    }
    this.geo = new THREE.BufferGeometry();
    this.geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    // UV : u en travers de la sangle, v le long (le grain du cuir et sa carte de relief suivent la sangle)
    const uv = new Float32Array((R + 1) * 4 * 2);
    for (let i = 0; i <= R; i++) for (let k = 0; k < 4; k++) { uv[(i * 4 + k) * 2] = [0, WIDTH / 0.12, WIDTH / 0.12, 0][k]; uv[(i * 4 + k) * 2 + 1] = (i * LEN) / R / 0.12; }
    this.geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    // relief de la piqûre : même matière que le sac (la couleur est partagée, le coloris suit), lignes à 6,9 mm de l'axe
    const uv1 = new Float32Array((R + 1) * 4 * 2), uv2 = new Float32Array((R + 1) * 4 * 2).fill(50);
    for (let i = 0; i <= R; i++) for (let k = 0; k < 4; k++) { uv1[(i * 4 + k) * 2] = [-1, 1, 1, -1][k] * WIDTH * 500; uv1[(i * 4 + k) * 2 + 1] = (i * LEN * 1000) / R / PITCH; }
    this.geo.setAttribute('uv1', new THREE.BufferAttribute(uv1, 2)); this.geo.setAttribute('uv2', new THREE.BufferAttribute(uv2, 2));
    this.geo.setIndex(idx);
    const cuir = mat.clone() as THREE.MeshStandardMaterial; cuir.color = (mat as THREE.MeshStandardMaterial).color; cuir.clippingPlanes = mat.clippingPlanes;
    cuir.userData = { mm: { value: 0.001 * this.s } }; stitchLeather(cuir, 6.9, false);
    this.mesh = new THREE.Mesh(this.geo, cuir); this.mesh.name = 'bandouliere';
    this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.frustumCulled = false;
    // piqûre : même ruban, recouvert d'un pointillé le long des deux bords
    const sg = new THREE.BufferGeometry();
    sg.setAttribute('position', this.geo.attributes.position); sg.setAttribute('normal', this.geo.attributes.normal ?? new THREE.BufferAttribute(new Float32Array(this.pos.length), 3));
    this.geo.setAttribute('normal', sg.attributes.normal); sg.setIndex(idx);
    const suv = new Float32Array((R + 1) * 4 * 2);
    for (let i = 0; i <= R; i++) for (let k = 0; k < 4; k++) { suv[(i * 4 + k) * 2] = [0, 1, 1, 0][k]; suv[(i * 4 + k) * 2 + 1] = (i * LEN) / R / 0.0132; }
    sg.setAttribute('uv', new THREE.BufferAttribute(suv, 2));
    const cv = document.createElement('canvas'); cv.width = 256; cv.height = 128;
    const cx = cv.getContext('2d')!; cx.strokeStyle = '#fff'; cx.lineWidth = 8; cx.lineCap = 'round';
    for (const x of [30, 226]) for (let k = 0; k < 4; k++) { cx.beginPath(); cx.moveTo(x, k * 32 + 7); cx.lineTo(x, k * 32 + 25); cx.stroke(); }
    const tex = new THREE.CanvasTexture(cv); tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.anisotropy = 16;
    this.stitches = new THREE.Mesh(sg, new THREE.MeshStandardMaterial({ color: thread, roughness: 0.6, alphaMap: tex, transparent: true, side: THREE.DoubleSide, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
    this.stitches.material.clippingPlanes = mat.clippingPlanes; this.stitches.frustumCulled = false;
    // le passant : une petite boucle de cuir autour des deux épaisseurs
    this.keeper = new THREE.Group();
    const w = 0.0215 * this.s, h = 0.0115 * this.s, t = 0.0018 * this.s, l = 0.0095 * this.s;
    for (const [y, z, sy, sz] of [[0, w / 2, h, t], [0, -w / 2, h, t], [h / 2, 0, t, w + t], [-h / 2, 0, t, w + t]]) {
      const m = new THREE.Mesh(sansCouture(new THREE.BoxGeometry(l, sy, sz)), mat); m.position.set(0, y, z); m.castShadow = m.receiveShadow = true; this.keeper.add(m);
    }
    this.rivet = new THREE.Mesh(new THREE.SphereGeometry(0.0034 * this.s, 20, 12).scale(1, 0.5, 1), metal); this.rivet.castShadow = true;
    this.reset();
  }

  private anchors() {
    this.ag.getWorldPosition(this.a); this.ad.getWorldPosition(this.b);
  }
  /** Repart d'une sangle en arche penchée vers l'avant du sac (elle tombe ensuite devant lui). */
  reset(lean = 1.0) {
    this.anchors(); this.p = []; this.q = [];
    const fwd = new THREE.Vector3(0, 0, 1).transformDirection(this.root.matrixWorld); fwd.y = 0; fwd.normalize();
    const up = new THREE.Vector3(0, Math.cos(lean), 0).addScaledVector(fwd, Math.sin(lean));
    const span = this.a.distanceTo(this.b);
    const rise = Math.max(0.05, (LEN * this.s - span) / 2.2);
    for (let i = 0; i <= N; i++) {
      const u = i / N; const v = this.a.clone().lerp(this.b, u).addScaledVector(up, rise * Math.sin(Math.PI * u));
      this.p.push(v); this.q.push(v.clone());
    }
  }
  /** Fait tomber la sangle d'un coup (mouvement réduit, ou mise en place avant l'affichage). */
  settle(seconds = 4) { for (let t = 0; t < seconds; t += 1 / 120) this.sub(1 / 120); this.write(); }

  /** Petite impulsion (le sac bouge, le couvercle claque). */
  nudge(strength = 0.6) {
    for (let i = 1; i < N; i++) { const k = Math.sin((Math.PI * i) / N) * strength * this.s * (1 / 120); this.q[i].x -= k * 0.6; this.q[i].z += k; }
  }

  update(dt: number) {
    this.acc = Math.min(this.acc + dt, 1 / 20);
    while (this.acc >= 1 / 120) { this.sub(1 / 120); this.acc -= 1 / 120; }
    this.write();
  }

  private sub(h: number) {
    this.anchors(); this.touch.fill(0);
    const g = GRAV * this.s * h * h;
    for (let i = 1; i < N; i++) {
      const p = this.p[i], q = this.q[i];
      const vx = (p.x - q.x) * 0.985, vy = (p.y - q.y) * 0.985, vz = (p.z - q.z) * 0.985;
      q.copy(p); p.x += vx; p.y += vy + g; p.z += vz;
    }
    this.p[0].copy(this.a); this.p[N].copy(this.b);
    // la sangle prolonge la partie cousue : elle monte droit avant de retomber
    const rise = new THREE.Vector3(0, 1, 0).transformDirection(this.root.matrixWorld).multiplyScalar(this.seg);
    this.p[1].copy(this.a).add(rise); this.p[N - 1].copy(this.b).add(rise);
    const r = this.seg;
    for (let it = 0; it < 14; it++) {
      for (let i = 0; i < N; i++) {
        const p0 = this.p[i], p1 = this.p[i + 1];
        const dx = p1.x - p0.x, dy = p1.y - p0.y, dz = p1.z - p0.z;
        const d = Math.hypot(dx, dy, dz) || 1e-6; const k = (d - r) / d;
        const w0 = i <= 1 ? 0 : 0.5, w1 = i + 1 >= N - 1 ? 0 : 0.5;
        const f0 = w0 && w1 ? 0.5 : w0 ? 1 : 0, f1 = w0 && w1 ? 0.5 : w1 ? 1 : 0;
        p0.x += dx * k * f0; p0.y += dy * k * f0; p0.z += dz * k * f0;
        p1.x -= dx * k * f1; p1.y -= dy * k * f1; p1.z -= dz * k * f1;
      }
      // raideur en flexion : le cuir épais ne se plie pas à angle vif (distance minimale entre points i et i+2, puis lissage)
      const r2 = 1.94 * r;
      for (let i = 0; i < N - 1; i++) {
        const p0 = this.p[i], p2 = this.p[i + 2];
        const dx = p2.x - p0.x, dy = p2.y - p0.y, dz = p2.z - p0.z; const d = Math.hypot(dx, dy, dz) || 1e-6;
        if (d >= r2) continue;
        const k = ((d - r2) / d) * 0.5; const f0 = i <= 1 ? 0 : 1, f2 = i + 2 >= N - 1 ? 0 : 1; const sum = f0 + f2 || 1;
        p0.x += dx * k * (f0 / sum); p0.y += dy * k * (f0 / sum); p0.z += dz * k * (f0 / sum);
        p2.x -= dx * k * (f2 / sum); p2.y -= dy * k * (f2 / sum); p2.z -= dz * k * (f2 / sum);
      }
      // rayon de courbure minimal (6 cm) : la sangle fait de grandes courbes, pas de petites boucles
      const r6 = 2 * BEND * this.s * Math.sin((6 * r) / (2 * BEND * this.s));
      for (let i = 0; i <= N - 6; i++) {
        const p0 = this.p[i], p6 = this.p[i + 6];
        const dx = p6.x - p0.x, dy = p6.y - p0.y, dz = p6.z - p0.z; const d = Math.hypot(dx, dy, dz) || 1e-6;
        if (d >= r6) continue;
        const f0 = i <= 1 ? 0 : 1, f6 = i + 6 >= N - 1 ? 0 : 1; const k = ((d - r6) / d) * 0.3 / (f0 + f6 || 1);
        p0.x += dx * k * f0; p0.y += dy * k * f0; p0.z += dz * k * f0;
        p6.x -= dx * k * f6; p6.y -= dy * k * f6; p6.z -= dz * k * f6;
      }
      for (let i = 2; i < N - 2; i++) {
        const a = this.p[i - 1], m = this.p[i], b = this.p[i + 1];
        m.x += ((a.x + b.x) / 2 - m.x) * 0.14; m.y += ((a.y + b.y) / 2 - m.y) * 0.14; m.z += ((a.z + b.z) / 2 - m.z) * 0.14;
      }
      this.collide();
    }
  }

  private collide() {
    const half = (THICK * this.s) / 2 + 0.002 * this.s;
    this.inv.copy(this.root.matrixWorld).invert();
    const v = new THREE.Vector3();
    for (let i = 2; i < N - 1; i++) {
      const p = this.p[i];
      // sol (avec frottement : le point posé ne glisse presque plus)
      if (p.y < this.floorY + half + 1e-4) { p.y = Math.max(p.y, this.floorY + half); const q = this.q[i]; q.x += (p.x - q.x) * 0.35; q.z += (p.z - q.z) * 0.35; this.touch[i] = 1; }
      // boîtes (assise de la chaise)
      for (const bx of this.boxes) {
        if (p.x > bx.min.x && p.x < bx.max.x && p.z > bx.min.z && p.z < bx.max.z && p.y < bx.max.y + half && p.y > bx.min.y) {
          const dTop = bx.max.y + half - p.y;
          const dx0 = p.x - bx.min.x, dx1 = bx.max.x - p.x, dz0 = p.z - bx.min.z, dz1 = bx.max.z - p.z;
          const m = Math.min(dTop, dx0, dx1, dz0, dz1);
          if (m === dTop) { p.y = bx.max.y + half; const q = this.q[i]; q.x += (p.x - q.x) * 0.35; q.z += (p.z - q.z) * 0.35; this.touch[i] = 1; }
          else if (m === dx0) p.x = bx.min.x; else if (m === dx1) p.x = bx.max.x; else if (m === dz0) p.z = bx.min.z; else p.z = bx.max.z;
        }
      }
      // corps du sac : super-ellipse (repère du modèle, en mètres)
      v.copy(p).applyMatrix4(this.inv);
      const m = THICK / 2 + 0.002;
      if (v.y < TOP + m && v.y > -0.01 && Math.abs(v.x) < HALF_W + m) {
        const u = v.x / (HALF_W + m);
        const dF = zFront(u) + m - v.z, dB = v.z - (zBack(u) - m);
        if (dF > 0 && dB > 0) {
          const dX = HALF_W + m - Math.abs(v.x), dT = TOP + m - v.y, d = Math.min(dF, dB, dX, dT);
          if (d === dT) { v.y = TOP + m; this.touch[i] = 1; }
          else if (d === dX) v.x = Math.sign(v.x) * (HALF_W + m);
          else if (d === dF) v.z += dF; else v.z -= dB;
          p.copy(v.applyMatrix4(this.root.matrixWorld));
        }
      }
    }
  }

  /** Courbe de Catmull-Rom qui passe par les points simulés. */
  private curve() {
    const P = this.p, out: THREE.Vector3[] = [];
    for (let i = 0; i < N; i++) {
      const a = P[Math.max(i - 1, 0)], b = P[i], c = P[i + 1], d = P[Math.min(i + 2, N)];
      for (let k = 0; k < SUB; k++) {
        const t = k / SUB, t2 = t * t, t3 = t2 * t;
        out.push(new THREE.Vector3().addScaledVector(a, (-t3 + 2 * t2 - t) / 2).addScaledVector(b, (3 * t3 - 5 * t2 + 2) / 2).addScaledVector(c, (-3 * t3 + 4 * t2 + t) / 2).addScaledVector(d, (t3 - t2) / 2));
      }
    }
    out.push(P[N].clone()); return out;
  }

  private write() {
    const P = this.curve(); const t = new THREE.Vector3(), side = new THREE.Vector3(), flat = new THREE.Vector3(), nrm = new THREE.Vector3();
    const up = new THREE.Vector3(0, 1, 0);
    // repère qui se transporte le long de la sangle (pas de vrille), en partant de la largeur des pattes (axe z du modèle) ;
    // là où la sangle repose (sol, assise, dessus du sac), elle se couche à plat.
    const prev = new THREE.Vector3(0, 0, 1).transformDirection(this.root.matrixWorld);
    const w = (WIDTH * this.s) / 2, th = (THICK * this.s) / 2;
    const c = new Float32Array(R + 1);
    for (let i = 0; i <= R; i++) { const m = Math.round(i / SUB); let a = 0, n = 0; for (let j = Math.max(0, m - 3); j <= Math.min(N, m + 3); j++) { a += this.touch[j]; n++; } c[i] = a / n; }
    const corners = [[-1, 1], [1, 1], [1, -1], [-1, -1]];
    for (let i = 0; i <= R; i++) {
      t.subVectors(P[Math.min(i + 1, R)], P[Math.max(i - 1, 0)]).normalize();
      side.copy(prev).addScaledVector(t, -prev.dot(t));
      if (side.lengthSq() < 1e-8) side.copy(prev); side.normalize();
      if (c[i] > 0) {
        flat.crossVectors(t, up); if (flat.lengthSq() > 1e-6) { flat.normalize(); if (flat.dot(side) < 0) flat.negate(); side.lerp(flat, c[i]).normalize(); }
      }
      prev.copy(side);
      nrm.crossVectors(t, side).normalize();
      // recouvrement : deux épaisseurs de cuir
      const lap = i > R * LAP0 && i < R * LAP1 ? 2 : 1;
      if (i === KEEP || i === RIVET) {
        const o = i === KEEP ? this.keeper : this.rivet;
        o.position.copy(P[i]); o.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(t, nrm, side));
        if (i === RIVET) o.position.addScaledVector(nrm, -th * 2);   // face extérieure
      }
      const q = P[i];
      for (let k = 0; k < 4; k++) {
        const o = (i * 4 + k) * 3, a = corners[k][0], b = corners[k][1];
        this.pos[o] = q.x + side.x * w * a + nrm.x * th * lap * b;
        this.pos[o + 1] = q.y + side.y * w * a + nrm.y * th * lap * b;
        this.pos[o + 2] = q.z + side.z * w * a + nrm.z * th * lap * b;
      }
    }
    this.geo.attributes.position.needsUpdate = true; this.geo.computeVertexNormals(); this.geo.computeBoundingSphere();
  }
}
