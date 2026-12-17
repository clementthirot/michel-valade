/*
 * Bandoulière souple du sac Fermoir : une chaîne de points simulée (Verlet + contraintes de longueur),
 * accrochée aux deux pattes du sac (nœuds `attache_g` / `attache_d` du GLB), qui tombe sous la gravité
 * et se pose sur le sol, le corps du sac ou l'assise de la chaise. Rendue comme un ruban de cuir épais.
 */
import * as THREE from 'three';

export type Box = { min: THREE.Vector3; max: THREE.Vector3 };

const N = 72;                 // segments
const LEN = 1.12;             // longueur de la sangle (m, échelle du modèle)
const WIDTH = 0.02, THICK = 0.0032;
const GRAV = -9.81;

export class Strap {
  mesh: THREE.Mesh;
  buckle: THREE.Group;
  floorY = -Infinity;
  boxes: Box[] = [];
  private p: THREE.Vector3[] = []; private q: THREE.Vector3[] = [];
  private seg: number; private s: number;
  private a = new THREE.Vector3(); private b = new THREE.Vector3();
  private inv = new THREE.Matrix4();
  private pos: Float32Array; private geo: THREE.BufferGeometry;
  private acc = 0;
  private still = 0; private lastA = new THREE.Vector3(); private lastB = new THREE.Vector3();
  /** Au repos : la sangle ne bouge plus tant que le sac ne bouge pas (plus de frémissement). */
  asleep = false;
  private awake = 0; // secondes simulées depuis le dernier réveil : au-delà de 4 s, on fige (reste une reptation imperceptible)
  private snap: THREE.Vector3[] = Array.from({ length: N + 1 }, () => new THREE.Vector3());
  private touch = new Float32Array(N + 1);

  /**
   * @param root   objet du modèle (échelle appliquée), qui porte les attaches et le corps
   * @param ag, ad nœuds d'attache gauche et droite
   * @param mat    matière du cuir (partagée avec le sac : le coloris suit)
   * @param metal  matière de la boucle
   */
  constructor(private root: THREE.Object3D, private ag: THREE.Object3D, private ad: THREE.Object3D, mat: THREE.Material, metal: THREE.Material) {
    root.updateWorldMatrix(true, true);
    this.s = new THREE.Vector3().setFromMatrixScale(root.matrixWorld).x;
    this.seg = (LEN * this.s) / N;
    // géométrie : 4 sommets par section (ruban épais), faces entre sections
    this.pos = new Float32Array((N + 1) * 4 * 3);
    const idx: number[] = [];
    for (let i = 0; i < N; i++) for (let k = 0; k < 4; k++) {
      const a = i * 4 + k, b = i * 4 + ((k + 1) % 4);
      idx.push(a, b, b + 4, a, b + 4, a + 4);
    }
    this.geo = new THREE.BufferGeometry();
    this.geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    // UV : u en travers de la sangle, v le long (le grain du cuir et sa carte de relief suivent la sangle)
    const uv = new Float32Array((N + 1) * 4 * 2);
    for (let i = 0; i <= N; i++) for (let k = 0; k < 4; k++) { uv[(i * 4 + k) * 2] = [0, WIDTH / 0.12, WIDTH / 0.12, 0][k]; uv[(i * 4 + k) * 2 + 1] = (i * LEN) / N / 0.12; }
    this.geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    this.geo.setIndex(idx);
    this.mesh = new THREE.Mesh(this.geo, mat); this.mesh.name = 'bandouliere';
    this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.frustumCulled = false;
    // boucle : un petit cadre de métal sur le brin gauche
    this.buckle = new THREE.Group();
    const w = 0.026 * this.s, h = 0.009 * this.s, t = 0.0022 * this.s, l = 0.004 * this.s;
    for (const [x, y, z, sx, sy, sz] of [[0, 0, w / 2, l, h, t], [0, 0, -w / 2, l, h, t], [0, h / 2, 0, l, t, w], [0, -h / 2, 0, l, t, w]]) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), metal); m.position.set(x, y, z); m.castShadow = true; this.buckle.add(m);
    }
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
    this.asleep = false; this.still = 0; this.awake = 0;
    for (let i = 1; i < N; i++) { const k = Math.sin((Math.PI * i) / N) * strength * this.s * (1 / 120); this.q[i].x -= k * 0.6; this.q[i].z += k; }
  }

  update(dt: number) {
    this.anchors();
    const eps = 2e-5 * this.s;
    if (this.a.distanceToSquared(this.lastA) > eps * eps || this.b.distanceToSquared(this.lastB) > eps * eps) { this.asleep = false; this.still = 0; this.awake = 0; }
    this.lastA.copy(this.a); this.lastB.copy(this.b);
    if (this.asleep) return;
    this.acc = Math.min(this.acc + dt, 1 / 20);
    while (this.acc >= 1 / 120) {
      this.sub(1 / 120); this.acc -= 1 / 120;
      // toutes les demi-secondes : si plus aucun point ne s'est déplacé de plus de 3 mm, la sangle s'endort
      if (++this.still >= 60) {
        this.still = 0; let d = 0;
        for (let i = 1; i < N; i++) d = Math.max(d, this.p[i].distanceToSquared(this.snap[i]));
        this.awake += 0.5;
        if (d < (0.003 * this.s) ** 2 || this.awake > 4) { this.asleep = true; for (let i = 0; i <= N; i++) this.q[i].copy(this.p[i]); break; }
        for (let i = 0; i <= N; i++) this.snap[i].copy(this.p[i]);
      }
    }
    this.write();
  }

  private sub(h: number) {
    this.anchors(); this.touch.fill(0);
    const g = GRAV * this.s * h * h;
    for (let i = 1; i < N; i++) {
      const p = this.p[i], q = this.q[i];
      const vx = (p.x - q.x) * 0.95, vy = (p.y - q.y) * 0.95, vz = (p.z - q.z) * 0.95;
      q.copy(p); p.x += vx; p.y += vy + g; p.z += vz;
    }
    this.p[0].copy(this.a); this.p[N].copy(this.b);
    const r = this.seg;
    for (let it = 0; it < 14; it++) {
      for (let i = 0; i < N; i++) {
        const p0 = this.p[i], p1 = this.p[i + 1];
        const dx = p1.x - p0.x, dy = p1.y - p0.y, dz = p1.z - p0.z;
        const d = Math.hypot(dx, dy, dz) || 1e-6; const k = (d - r) / d;
        const w0 = i === 0 ? 0 : 0.5, w1 = i + 1 === N ? 0 : 0.5;
        const f0 = w0 && w1 ? 0.5 : w0 ? 1 : 0, f1 = w0 && w1 ? 0.5 : w1 ? 1 : 0;
        p0.x += dx * k * f0; p0.y += dy * k * f0; p0.z += dz * k * f0;
        p1.x -= dx * k * f1; p1.y -= dy * k * f1; p1.z -= dz * k * f1;
      }
      // raideur en flexion : le cuir épais ne se plie pas à angle vif (distance minimale entre points i et i+2, puis lissage)
      const r2 = 1.97 * r; // cuir épais : presque aucun pli entre deux segments
      for (let i = 0; i < N - 1; i++) {
        const p0 = this.p[i], p2 = this.p[i + 2];
        const dx = p2.x - p0.x, dy = p2.y - p0.y, dz = p2.z - p0.z; const d = Math.hypot(dx, dy, dz) || 1e-6;
        if (d >= r2) continue;
        const k = ((d - r2) / d) * 0.5; const f0 = i === 0 ? 0 : 1, f2 = i + 2 === N ? 0 : 1; const sum = f0 + f2 || 1;
        p0.x += dx * k * (f0 / sum); p0.y += dy * k * (f0 / sum); p0.z += dz * k * (f0 / sum);
        p2.x -= dx * k * (f2 / sum); p2.y -= dy * k * (f2 / sum); p2.z -= dz * k * (f2 / sum);
      }
      for (let i = 1; i < N - 1; i++) {
        const a = this.p[i - 1], m = this.p[i], b = this.p[i + 1];
        m.x += ((a.x + b.x) / 2 - m.x) * 0.2; m.y += ((a.y + b.y) / 2 - m.y) * 0.2; m.z += ((a.z + b.z) / 2 - m.z) * 0.2;
      }
      this.collide();
    }
    // frottement statique : un point posé qui ne glisse que d'un rien reste où il est (pas de reptation)
    const st = 4e-4 * this.s;
    for (let i = 1; i < N; i++) if (this.touch[i]) {
      const p = this.p[i], q = this.q[i];
      if (Math.hypot(p.x - q.x, p.z - q.z) < st) { p.x = q.x; p.z = q.z; }
    }
  }

  private collide() {
    const half = (THICK * this.s) / 2 + 0.002 * this.s;
    this.inv.copy(this.root.matrixWorld).invert();
    const v = new THREE.Vector3();
    for (let i = 1; i < N; i++) {
      const p = this.p[i];
      // sol (avec frottement : le point posé ne glisse presque plus)
      if (p.y < this.floorY + half + 1e-4) { p.y = Math.max(p.y, this.floorY + half); const q = this.q[i]; q.x += (p.x - q.x) * 0.9; q.z += (p.z - q.z) * 0.9; this.touch[i] = 1; }
      // boîtes (assise de la chaise)
      for (const bx of this.boxes) {
        if (p.x > bx.min.x && p.x < bx.max.x && p.z > bx.min.z && p.z < bx.max.z && p.y < bx.max.y + half && p.y > bx.min.y) {
          const dTop = bx.max.y + half - p.y;
          const dx0 = p.x - bx.min.x, dx1 = bx.max.x - p.x, dz0 = p.z - bx.min.z, dz1 = bx.max.z - p.z;
          const m = Math.min(dTop, dx0, dx1, dz0, dz1);
          if (m === dTop) { p.y = bx.max.y + half; const q = this.q[i]; q.x += (p.x - q.x) * 0.9; q.z += (p.z - q.z) * 0.9; this.touch[i] = 1; }
          else if (m === dx0) p.x = bx.min.x; else if (m === dx1) p.x = bx.max.x; else if (m === dz0) p.z = bx.min.z; else p.z = bx.max.z;
        }
      }
      // corps du sac : super-ellipse (repère du modèle, en mètres)
      v.copy(p).applyMatrix4(this.inv);
      const m = 0.004 + 0.0045 / this.s;
      if (v.y < 0.207 + m && v.y > -0.01) {
        const ex = v.x / (0.159 + m), ez = (v.z - 0.002) / (0.086 + m);
        const e = Math.pow(Math.abs(ex), 2.4) + Math.pow(Math.abs(ez), 2.4);
        if (e < 1) {
          const f = Math.pow(e, -1 / 2.4);
          const outSide = (f - 1) * Math.hypot(v.x, v.z), outTop = 0.207 + m - v.y;
          if (outTop < outSide) { v.y = 0.207 + m; this.touch[i] = 1; } else { v.x *= f; v.z = 0.002 + (v.z - 0.002) * f; }
          p.copy(v.applyMatrix4(this.root.matrixWorld));
        }
      }
    }
  }

  private write() {
    const P = this.p; const t = new THREE.Vector3(), side = new THREE.Vector3(), flat = new THREE.Vector3(), nrm = new THREE.Vector3();
    const up = new THREE.Vector3(0, 1, 0);
    // repère qui se transporte le long de la sangle (pas de vrille), en partant de la largeur des pattes (axe z du modèle) ;
    // là où la sangle repose (sol, assise, dessus du sac), elle se couche à plat.
    const prev = new THREE.Vector3(0, 0, 1).transformDirection(this.root.matrixWorld);
    const w = (WIDTH * this.s) / 2, th = (THICK * this.s) / 2;
    const c = new Float32Array(N + 1);
    for (let i = 0; i <= N; i++) { let a = 0, n = 0; for (let j = Math.max(0, i - 3); j <= Math.min(N, i + 3); j++) { a += this.touch[j]; n++; } c[i] = a / n; }
    const corners = [[-1, 1], [1, 1], [1, -1], [-1, -1]];
    for (let i = 0; i <= N; i++) {
      t.subVectors(P[Math.min(i + 1, N)], P[Math.max(i - 1, 0)]).normalize();
      side.copy(prev).addScaledVector(t, -prev.dot(t));
      if (side.lengthSq() < 1e-8) side.copy(prev); side.normalize();
      if (c[i] > 0) {
        flat.crossVectors(t, up); if (flat.lengthSq() > 1e-6) { flat.normalize(); if (flat.dot(side) < 0) flat.negate(); side.lerp(flat, c[i]).normalize(); }
      }
      prev.copy(side);
      nrm.crossVectors(t, side).normalize();
      if (i === Math.round(N * 0.18)) { this.buckle.position.copy(P[i]); this.buckle.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(t, nrm, side)); }
      const q = P[i];
      for (let k = 0; k < 4; k++) {
        const o = (i * 4 + k) * 3, a = corners[k][0], b = corners[k][1];
        this.pos[o] = q.x + side.x * w * a + nrm.x * th * b;
        this.pos[o + 1] = q.y + side.y * w * a + nrm.y * th * b;
        this.pos[o + 2] = q.z + side.z * w * a + nrm.z * th * b;
      }
    }
    this.geo.attributes.position.needsUpdate = true; this.geo.computeVertexNormals(); this.geo.computeBoundingSphere();
  }
}
