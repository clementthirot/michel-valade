import { Strap } from './strap';
import { stitchLeather } from './couture';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { gsap } from './gsap';
import { u } from '../lib/url';
import { reduce, mobile, params } from './env';
import type { Hotspot } from '../data/pieces';
export type { Hotspot };
export type PieceSpec = {
  kind: string;
  model?: string;
  palette: { leather: string; metal: string };
  height?: number;
};
/** Rig caméra sphérique : θ = azimut depuis +z vers +x, φ = élévation (degrés). */
export type Rig = {
  theta: number;
  phi: number;
  r: number;
  tx: number;
  ty: number;
  tz: number;
  fov: number;
};

export const FLOOR = -0.555;
const CHAIR_H = 1.2; // hauteur normalisée de la chaise (= 102 cm, proportions relevées sur les photos)
// Le GLB est plus étroit que la vraie chaise (52 cm) : on prend la moyenne des échelles hauteur/largeur
// pour que le sac (32 cm) paraisse à la bonne taille sur l'assise.
export const CM = (CHAIR_H / 102 + 0.52 / 52) / 2;

/* ---------- matières procédurales ---------- */
function leatherTexture(hex: string) {
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const g = c.getContext('2d')!;
  g.fillStyle = hex;
  g.fillRect(0, 0, 512, 512);
  const img = g.getImageData(0, 0, 512, 512);
  for (let i = 0; i < img.data.length; i += 4) {
    const n = (Math.random() - 0.5) * 14;
    img.data[i] += n;
    img.data[i + 1] += n;
    img.data[i + 2] += n;
  }
  g.putImageData(img, 0, 0);
  for (let i = 0; i < 2600; i++) {
    g.fillStyle = `rgba(0,0,0,${Math.random() * 0.16})`;
    g.beginPath();
    g.arc(Math.random() * 512, Math.random() * 512, Math.random() * 1.5, 0, 7);
    g.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const leatherMat = (hex: string) =>
  new THREE.MeshPhysicalMaterial({
    map: leatherTexture(hex),
    roughness: 0.55,
    sheen: 0.3,
    sheenRoughness: 0.55,
    sheenColor: new THREE.Color(hex).multiplyScalar(1.8),
    clearcoat: 0.12,
    clearcoatRoughness: 0.6,
    envMapIntensity: 0.6,
  });
const metalMat = (hex: string, roughness = 0.12) =>
  new THREE.MeshStandardMaterial({ color: hex, metalness: 1, roughness });

function tube(points: THREE.Vector3[], r: number, mat: THREE.Material) {
  const curve = new THREE.CatmullRomCurve3(points, false, 'catmullrom', 0.08);
  return new THREE.Mesh(new THREE.TubeGeometry(curve, 160, r, 20, false), mat);
}

/** Chaise de secours (si le GLB ne charge pas) : base au sol, hauteur ≈ CHAIR_H. */
function buildChair(p: PieceSpec) {
  const g = new THREE.Group();
  const m = metalMat(p.palette.metal);
  const l = leatherMat(p.palette.leather);
  const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
  const inner = new THREE.Group();
  inner.scale.setScalar(CHAIR_H / 1.08);
  g.add(inner);
  for (const s of [-1, 1]) {
    inner.add(
      tube(
        [
          V(0.3 * s, 0, 0.32),
          V(0.3 * s, 0.44, 0.3),
          V(0.3 * s, 0.46, -0.27),
          V(0.3 * s, 1.02, -0.36),
          V(0.3 * s, 1.06, -0.37),
        ],
        0.018,
        m,
      ),
    );
    inner.add(
      tube([V(0.3 * s, 0.46, -0.27), V(0.29 * s, 0.2, -0.31), V(0.29 * s, 0, -0.33)], 0.018, m),
    );
  }
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.05, 0.6), l);
  seat.position.set(0, 0.47, 0.02);
  inner.add(seat);
  const back = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.3, 0.03), l);
  back.position.set(0, 0.86, -0.34);
  back.rotation.x = -0.18;
  inner.add(back);
  g.position.y = FLOOR;
  return g;
}

/**
 * Sac Fermoir : H 24 × L 32 × P 11 cm. Géométrie en unités « sac » (largeur 0,9),
 * base du corps à y = 0 pour pouvoir le poser où l'on veut.
 */
function buildBag(p: PieceSpec) {
  const g = new THREE.Group();
  g.name = 'bag';
  const m = metalMat(p.palette.metal);
  const l = leatherMat(p.palette.leather);
  const W = 0.9,
    H = 0.675,
    D = 0.31;
  const hw = W / 2,
    hh = H / 2;
  const front = (t: number) => (D / 2) * (1 - 0.5 * t * t); // demi-profondeur selon la hauteur (0 = bas, 1 = haut)
  const narrow = (t: number) => 1 - 0.07 * t;
  const geo = new THREE.BoxGeometry(W, H, D, 48, 36, 18);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const t = (v.y + hh) / H;
    v.z = (v.z / (D / 2)) * front(t);
    v.x *= narrow(t);
    // coins arrondis dans le plan de face
    const k = 0.1;
    const ax = Math.abs(v.x),
      ay = Math.abs(v.y);
    const lx = hw * narrow(t) - k,
      ly = hh - k;
    if (ax > lx && ay > ly) {
      const dx = ax - lx,
        dy = ay - ly;
      const d = Math.hypot(dx, dy);
      if (d > k) {
        v.x = Math.sign(v.x) * (lx + (dx / d) * k);
        v.y = Math.sign(v.y) * (ly + (dy / d) * k);
      }
    }
    // fond légèrement aplati, côtés à peine bombés
    v.z *= 1 + 0.06 * Math.cos((v.x / hw) * 1.5);
    pos.setXYZ(i, v.x, v.y + hh, v.z);
  }
  geo.computeVertexNormals();
  const body = new THREE.Mesh(geo, l);
  body.name = 'body';
  g.add(body);

  // rabat : suit la face avant, du haut jusqu'au fermoir, bord bas légèrement cintré
  const flapGeo = new THREE.PlaneGeometry(1, 1, 40, 24);
  const fp = flapGeo.attributes.position as THREE.BufferAttribute;
  const yTop = H,
    yBot = H * 0.42;
  for (let i = 0; i < fp.count; i++) {
    const u = fp.getX(i) + 0.5,
      w = fp.getY(i) + 0.5; // u: gauche→droite, w: bas→haut
    const xn = (u - 0.5) * 2;
    let y = yBot + (yTop - yBot) * w - 0.035 * (1 - xn * xn) * (1 - w);
    const t = y / H;
    const x = xn * (hw * narrow(t) - 0.012);
    let z = front(t) * (1 + 0.06 * Math.cos(xn * 1.5)) + 0.006;
    if (w > 0.96) {
      z -= (w - 0.96) * 2.2;
      y += 0.004;
    } // le rabat passe par-dessus
    fp.setXYZ(i, x, y, z);
  }
  flapGeo.computeVertexNormals();
  const flap = new THREE.Mesh(flapGeo, l.clone());
  (flap.material as THREE.MeshPhysicalMaterial).side = THREE.DoubleSide;
  flap.name = 'flap';
  g.add(flap);
  // tranche teinte du rabat
  const edgePts: THREE.Vector3[] = [];
  for (let i = 0; i <= 40; i++) {
    const xn = i / 20 - 1;
    const y = yBot - 0.035 * (1 - xn * xn);
    const t = y / H;
    edgePts.push(
      new THREE.Vector3(
        xn * (hw * narrow(t) - 0.012),
        y,
        front(t) * (1 + 0.06 * Math.cos(xn * 1.5)) + 0.007,
      ),
    );
  }
  const edge = new THREE.Mesh(
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3(edgePts), 80, 0.0045, 6),
    new THREE.MeshStandardMaterial({ color: '#4a2a1a', roughness: 0.5 }),
  );
  g.add(edge);

  // anse : arc d'acier, deux attaches
  const ar = 0.25;
  const handle = new THREE.Mesh(new THREE.TorusGeometry(ar, 0.016, 24, 120, Math.PI), m);
  handle.position.y = H + 0.035;
  handle.name = 'handle';
  g.add(handle);
  for (const s of [-1, 1]) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.008, 12, 32), m);
    ring.position.set(s * ar, H + 0.02, 0);
    ring.rotation.y = Math.PI / 2;
    g.add(ring);
    const tab = new THREE.Mesh(new RoundedBoxGeometry(0.05, 0.06, 0.012, 2, 0.005), l);
    tab.position.set(s * ar, H - 0.005, 0);
    g.add(tab);
  }
  // fermoir usiné dans la masse
  const clasp = new THREE.Mesh(
    new RoundedBoxGeometry(0.15, 0.06, 0.026, 4, 0.01),
    metalMat('#8d8984', 0.28),
  );
  const cy = yBot - 0.035 + 0.012;
  clasp.position.set(0, cy, front(cy / H) * 1.06 + 0.02);
  clasp.name = 'clasp';
  g.add(clasp);
  const pin = new THREE.Mesh(
    new THREE.CylinderGeometry(0.012, 0.012, 0.012, 24),
    metalMat('#b59a6a', 0.25),
  );
  pin.rotation.x = Math.PI / 2;
  pin.position.copy(clasp.position);
  pin.position.z += 0.018;
  g.add(pin);
  return g;
}

/* ---------- studio photo généré : panneaux et softboxes autour de la pièce (reflets, lumière d'ambiance) ---------- */
type Look = {
  walls: [string, number][]; // +x, -x, haut, bas, face, arrière : teinte et intensité
  fade: number;
  env: number;
  tone: THREE.ToneMapping;
  exposure: number;
  key: [string, number];
  rim: [string, number];
  top: [string, number];
  fill: number;
};
/** Chaise : pièce claire aux murs de valeurs différentes, chaque face de la barre carrée accroche un ton. */
const LOOK_CHAIR: Look = {
  walls: [
    ['#fff5ea', 1.15],
    ['#e6ebf2', 0.62],
    ['#fffaf4', 0.95],
    ['#c9b8a0', 0.6],
    ['#f6efe6', 0.85],
    ['#fff8f0', 1.0],
  ],
  fade: 0.5,
  env: 0.55,
  tone: THREE.ACESFilmicToneMapping,
  exposure: 0.95,
  key: ['#FFEBD6', 40],
  rim: ['#DDE8FF', 2.2],
  top: ['#fff1e0', 0.5],
  fill: 0.12,
};
/** Sac : lumière blanche et douce, rendu des couleurs fidèle (tone mapping neutre) : le cuir garde la teinte de sa pastille. */
const LOOK_BAG: Look = {
  walls: [
    ['#ffffff', 1],
    ['#ffffff', 0.75],
    ['#ffffff', 1.1],
    ['#f3efe9', 0.5],
    ['#ffffff', 0.9],
    ['#ffffff', 0.7],
  ],
  fade: 0.1,
  env: 0.95,
  tone: THREE.NeutralToneMapping,
  exposure: 1,
  key: ['#fffaf4', 22],
  rim: ['#ffffff', 0.6],
  top: ['#ffffff', 0],
  fill: 0.1,
};
function studioScene(look: Look) {
  const sc = new THREE.Scene();
  const col = (c: string, k: number) => new THREE.Color(c).multiplyScalar(k);
  // murs en dégradé (clairs en haut, sombres en bas) : le poli prend du relief le long des barres
  const geo = new THREE.BoxGeometry(12, 8, 12);
  const shade: number[] = [];
  for (let i = 0; i < geo.attributes.position.count; i++) {
    const f = look.fade,
      k = geo.attributes.position.getY(i) > 0 ? 1 + f : 1 - f;
    shade.push(k, k, k);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(shade, 3));
  const room = new THREE.Mesh(
    geo,
    look.walls.map(
      ([c, k]) =>
        new THREE.MeshBasicMaterial({ color: col(c, k), vertexColors: true, side: THREE.BackSide }),
    ),
  );
  room.position.y = 2;
  sc.add(room);
  const box = (
    w: number,
    h: number,
    color: string,
    x: number,
    y: number,
    z: number,
    ry = 0,
    rx = 0,
    k = 1,
  ) => {
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({ color: col(color, k), side: THREE.DoubleSide }),
    );
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, 0);
    sc.add(m);
  };
  box(5, 2, '#fffaf4', 0, 5.8, 0, 0, Math.PI / 2, 2.6); // plafonnier
  box(1.6, 5, '#fff2e2', 5.9, 2.2, 1.5, -Math.PI / 2, 0, 3); // strip latérale (clé)
  box(1.2, 5, '#eef3ff', -5.9, 2.2, -1, Math.PI / 2, 0, 2.2); // strip du contre
  box(3, 3, '#ffffff', -2, 2.5, 5.9, Math.PI, 0, 1.6); // softbox face
  box(0.9, 6, '#1c1a18', 3.2, 2, 5.9, Math.PI, 0, 1); // drapeaux noirs : un filet sombre dans le poli
  box(0.9, 6, '#1c1a18', -5.9, 2, 2.6, Math.PI / 2, 0, 1);
  box(0.9, 6, '#1c1a18', 5.9, 2, -2.4, -Math.PI / 2, 0, 1);
  return sc;
}

/* ---------- viewer ---------- */
type HsItem = { obj: THREE.Object3D; h: Hotspot; dot: HTMLButtonElement; group: number };

export class Viewer {
  renderer: THREE.WebGLRenderer;
  scene = new THREE.Scene();
  camera: THREE.PerspectiveCamera;
  key: THREE.SpotLight;
  rim: THREE.DirectionalLight;
  top: THREE.DirectionalLight;
  fill: THREE.HemisphereLight;
  shadow: THREE.Mesh;
  rig: Rig = { theta: 25, phi: 8, r: 4.4, tx: 0, ty: 0.05, tz: 0, fov: 32 };
  /** Décalage horizontal de l'image (fraction de largeur, négatif = objet vers la droite). */
  viewShift = 0;
  /** Décalage vertical de l'image (fraction de hauteur, positif = objet vers le haut). */
  viewShiftY = 0;
  keyFollow = true;
  drift = 0;
  chair?: THREE.Object3D;
  bag?: THREE.Object3D;
  current?: THREE.Object3D;
  clip = new THREE.Plane(new THREE.Vector3(0, -1, 0), 10);
  ring: THREE.Mesh;
  private loader: GLTFLoader;
  private visible = true;
  private t0 = performance.now();
  private hs: HsItem[] = [];
  private hsActive = -1;
  private hsEl?: HTMLElement;
  hsMode: 'all' | 'active' = 'all';
  private seatY = FLOOR + ((0.45 * CHAIR_H) / 0.82) * 0.82;
  onFrame?: () => void;

  constructor(
    public el: HTMLElement,
    opts: { pixelRatio?: number } = {},
  ) {
    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: params.has('poster'),
    });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, opts.pixelRatio ?? (mobile ? 1.5 : 2)));
    this.renderer.localClippingEnabled = true;
    el.appendChild(this.renderer.domElement);
    this.camera = new THREE.PerspectiveCamera(32, 1, 0.02, 50);
    // éclairage de studio : une clé (ombres portées), un contre qui détache les volumes, peu d'ambiance.
    // Teintes et intensités dépendent de la pièce : setLook()
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.key = new THREE.SpotLight('#fff', 1, 16, 0.55, 0.45, 1.2);
    this.key.position.set(2.5, 4, 2.5);
    this.key.castShadow = true;
    this.key.shadow.mapSize.set(2048, 2048);
    this.key.shadow.bias = -0.0004;
    this.key.shadow.normalBias = 0.02;
    this.key.shadow.radius = 4;
    this.scene.add(this.key, this.key.target);
    this.rim = new THREE.DirectionalLight('#fff', 1);
    this.rim.position.set(-3, 2.5, -3);
    this.scene.add(this.rim);
    this.top = new THREE.DirectionalLight('#fff', 1);
    this.top.position.set(0, 5, 0.5);
    this.scene.add(this.top);
    this.fill = new THREE.HemisphereLight('#fff4e6', '#1a1714', 0.12);
    this.scene.add(this.fill);
    this.renderer.toneMapping = LOOK_CHAIR.tone;
    this.renderer.toneMappingExposure = LOOK_CHAIR.exposure;
    this.setLook(LOOK_CHAIR);
    const floorShadow = new THREE.Mesh(
      new THREE.PlaneGeometry(8, 8),
      new THREE.ShadowMaterial({ opacity: 0.55 }),
    );
    floorShadow.rotation.x = -Math.PI / 2;
    floorShadow.position.y = FLOOR;
    floorShadow.receiveShadow = true;
    this.scene.add(floorShadow);
    // ombre de contact douce
    const sc = document.createElement('canvas');
    sc.width = sc.height = 256;
    const sg = sc.getContext('2d')!;
    const grad = sg.createRadialGradient(128, 128, 0, 128, 128, 128);
    grad.addColorStop(0, 'rgba(0,0,0,1)');
    grad.addColorStop(0.45, 'rgba(0,0,0,0.55)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    sg.fillStyle = grad;
    sg.fillRect(0, 0, 256, 256);
    this.shadow = new THREE.Mesh(
      new THREE.PlaneGeometry(1.5, 1.5),
      new THREE.MeshBasicMaterial({
        map: new THREE.CanvasTexture(sc),
        transparent: true,
        opacity: 0.4,
        depthWrite: false,
        toneMapped: false,
      }),
    );
    this.shadow.rotation.x = -Math.PI / 2;
    this.shadow.position.set(0, FLOOR + 0.001, 0);
    this.shadow.renderOrder = -1;
    this.scene.add(this.shadow);
    // anneau laiton qui suit le plan de coupe
    this.ring = new THREE.Mesh(
      new THREE.RingGeometry(0.44, 0.447, 128),
      new THREE.MeshBasicMaterial({
        color: '#B59A6A',
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
        toneMapped: false,
      }),
    );
    this.ring.rotation.x = -Math.PI / 2;
    this.ring.visible = false;
    this.scene.add(this.ring);

    const draco = new DRACOLoader();
    draco.setDecoderPath(u('/draco/'));
    this.loader = new GLTFLoader();
    this.loader.setDRACOLoader(draco);
    new ResizeObserver(() => this.resize()).observe(el);
    this.resize();
    new IntersectionObserver((es) => (this.visible = es[es.length - 1].isIntersecting)).observe(el);
    let last = performance.now();
    const loop = () => {
      requestAnimationFrame(loop);
      const now = performance.now();
      const dt = (now - last) / 1000;
      last = now;
      if (!this.visible) return;
      this.strap?.update(dt);
      this.applyRig();
      this.renderer.render(this.scene, this.camera);
      this.updateHotspots();
      this.onFrame?.();
    };
    loop();
    if (params.get('debug') === 'hs') this.debugClicks();
  }

  /** Lumière et rendu des couleurs d'une pièce. L'exposition de la chaise reste réglable par la page. */
  private setLook(k: Look) {
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const old = this.scene.environment;
    this.scene.environment = pmrem.fromScene(studioScene(k), 0.02).texture;
    pmrem.dispose();
    old?.dispose();
    this.scene.environmentIntensity = k.env;
    (
      [
        [this.key, k.key],
        [this.rim, k.rim],
        [this.top, k.top],
      ] as const
    ).forEach(([l, [c, i]]) => {
      l.color.set(c);
      l.intensity = i;
    });
    this.fill.intensity = k.fill;
  }
  private portrait() {
    const a = this.camera.aspect;
    return a < 1 ? 0.85 / Math.max(a, 0.55) : 1;
  }
  resize() {
    const w = this.el.clientWidth,
      h = this.el.clientHeight;
    if (!w || !h) return;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.applyRig();
  }
  applyRig() {
    const R = this.rig;
    const d2r = Math.PI / 180;
    const th =
        (R.theta + this.drift * Math.sin(((performance.now() - this.t0) / 12000) * Math.PI * 2)) *
        d2r,
      ph = R.phi * d2r;
    const r = R.r * this.portrait();
    const T = new THREE.Vector3(R.tx, R.ty, R.tz);
    this.camera.position.set(
      T.x + r * Math.cos(ph) * Math.sin(th),
      T.y + r * Math.sin(ph),
      T.z + r * Math.cos(ph) * Math.cos(th),
    );
    this.camera.lookAt(T);
    if (this.camera.fov !== R.fov) this.camera.fov = R.fov;
    const w = this.el.clientWidth || 1,
      h = this.el.clientHeight || 1;
    if (this.viewShift || this.viewShiftY)
      this.camera.setViewOffset(w, h, this.viewShift * w, this.viewShiftY * h, w, h);
    else this.camera.clearViewOffset();
    this.camera.updateProjectionMatrix();
    if (this.keyFollow) {
      const k = th + 40 * d2r;
      this.key.position.set(T.x + 3.6 * Math.sin(k), 4, T.z + 3.6 * Math.cos(k));
      this.key.target.position.copy(T);
    }
  }
  /** Coordonnées écran (px, dans this.el) d'un point monde. */
  project(p: THREE.Vector3) {
    const s = p.clone().project(this.camera);
    return {
      x: ((s.x + 1) / 2) * this.el.clientWidth,
      y: ((1 - s.y) / 2) * this.el.clientHeight,
      behind: s.z > 1,
    };
  }

  /**
   * Charge un GLB, le met à l'échelle (hauteur cible en unités scène), le pose au sol (y = 0, centré en x/z)
   * et prépare chaque mesh (plan de coupe, ombres, puis `onMesh` pour la matière). Rejette après `timeout` ms.
   */
  private async loadNormalized(
    url: string,
    height: number,
    timeout: number,
    onMesh: (m: THREE.Mesh) => void,
  ) {
    const gltf = await Promise.race([
      this.loader.loadAsync(url),
      new Promise<never>((_, rej) => setTimeout(() => rej(new Error('délai dépassé')), timeout)),
    ]);
    const obj = gltf.scene;
    const box = new THREE.Box3().setFromObject(obj);
    const size = box.getSize(new THREE.Vector3());
    const c = box.getCenter(new THREE.Vector3());
    const s = height / size.y;
    obj.scale.setScalar(s);
    obj.position.set(-c.x * s, -box.min.y * s, -c.z * s);
    obj.traverse((o: any) => {
      if (o.isMesh) {
        o.material.clippingPlanes = [this.clip];
        onMesh(o);
        o.castShadow = o.receiveShadow = true;
      }
    });
    return obj;
  }

  /** Chaise : celle des photos (shoot-blender/scripts/chaise_web.py). Matières : `metal` (barre carrée polie), `cuir`, `passant`, `tranche`, `patin`. */
  async loadChair(p: PieceSpec, timeout = 20000): Promise<THREE.Object3D> {
    if (p.model) {
      try {
        const obj = await this.loadNormalized(p.model, CHAIR_H, timeout, (o: any) => {
          const m = o.material;
          m.envMapIntensity = m.name === 'metal' ? 1.9 : 1.15;
        });
        const wrap = new THREE.Group();
        wrap.add(obj);
        wrap.position.y = FLOOR;
        wrap.name = 'chair';
        return wrap;
      } catch (e) {
        console.warn('GLB indisponible, rendu procédural', e);
      }
    }
    const g = buildChair(p);
    g.traverse((o: any) => {
      if (o.isMesh) o.material.clippingPlanes = [this.clip];
    });
    return g;
  }
  /**
   * Sac : GLB modélisé d'après les photos (shoot-blender/scripts/sac_web.py). Matières nommées :
   * `cuir` (grain photo + teinte), `fil`, `tranche`, `doublure`, `metal` (rivets, pieds). Le couvercle est le nœud `couvercle`, pivot sur la charnière.
   * Repli : sac procédural.
   */
  async loadBag(p: PieceSpec, timeout = 20000): Promise<THREE.Object3D> {
    if (p.model) {
      try {
        const leather: THREE.MeshStandardMaterial[] = [];
        const obj = await this.loadNormalized(p.model, (p.height ?? 40) * CM, timeout, (o: any) => {
          const m = o.material as THREE.MeshStandardMaterial;
          m.envMapIntensity = m.name === 'metal' ? 1.2 : 1;
          if (m.name === 'cuir' && !leather.includes(m)) {
            leather.push(m);
            m.normalScale.setScalar(1.0);
            stitchLeather(m);
          }
        });
        this.bagLeather = leather.map((m) => ({ m, base: m.color.clone() }));
        // un mm du sac dans la scène : le relief des coutures garde sa hauteur quelle que soit l'échelle
        for (const m of leather) m.userData.mm = { value: 0.001 * obj.scale.x };
        this.bagLid = obj.getObjectByName('couvercle') ?? undefined;
        const wrap = new THREE.Group();
        wrap.add(obj);
        wrap.name = 'bag';
        return wrap;
      } catch (e) {
        console.warn('GLB du sac indisponible, rendu procédural', e);
      }
    }
    return this.makeBag(p, (32 * CM) / 0.9);
  }
  bagLeather: { m: THREE.MeshStandardMaterial; base: THREE.Color }[] = [];
  bagLid?: THREE.Object3D;
  /** Bandoulière (physique), accrochée aux nœuds `attache_g` / `attache_d` du sac. */
  strap?: Strap;
  /** Accroche la bandoulière au sac une fois celui-ci posé. `boxes` : obstacles (assise de la chaise). */
  attachStrap(bag: THREE.Object3D, boxes: { min: THREE.Vector3; max: THREE.Vector3 }[] = []) {
    const ag = bag.getObjectByName('attache_g'),
      ad = bag.getObjectByName('attache_d');
    if (!ag || !ad || !this.bagLeather.length) return;
    let metal: THREE.Material | undefined;
    const thread = new THREE.Color(0.022, 0.022, 0.055);
    bag.traverse((o: any) => {
      if (o.isMesh && o.material.name === 'metal') metal = o.material;
    });
    if (this.strap) {
      this.scene.remove(this.strap.mesh, this.strap.stitches, this.strap.keeper, this.strap.rivet);
    }
    const st = new Strap(
      ag.parent!,
      ag,
      ad,
      this.bagLeather[0].m,
      metal ?? this.bagLeather[0].m,
      thread,
    );
    st.floorY = FLOOR;
    st.boxes = boxes;
    st.reset();
    this.scene.add(st.mesh, st.stitches, st.keeper, st.rivet);
    this.strap = st;
    // la sangle est déjà posée quand le sac apparaît : raide, elle ne « tombe » pas à l'écran
    st.settle(5);
  }
  /** Coloris du sac : hex, ou null pour la couleur d'origine (lavande du modèle). */
  setBagTint(hex: string | null, duration = 0.8) {
    for (const { m, base } of this.bagLeather) {
      const to = hex ? new THREE.Color(hex) : base;
      gsap.to(m.color, {
        r: to.r,
        g: to.g,
        b: to.b,
        duration: reduce ? 0 : duration,
        ease: 'power2.inOut',
      });
    }
  }
  /**
   * Ouvre ou ferme le couvercle, comme une main le ferait : il se soulève, ralentit en haut et retombe
   * un peu sur sa charnière ; à la fermeture il accélère et se pose avec un léger rebond. Renvoie la timeline.
   */
  setBagOpen(open: boolean) {
    const lid = this.bagLid;
    if (!lid) return gsap.timeline();
    const d2r = Math.PI / 180;
    const r = lid.rotation;
    gsap.killTweensOf(r);
    if (reduce) {
      r.x = open ? -104 * d2r : 0;
      return gsap.timeline();
    }
    const tl = gsap.timeline();
    if (open)
      tl.to(r, { x: -109 * d2r, duration: 1.35, ease: 'power2.inOut' }).to(r, {
        x: -104 * d2r,
        duration: 0.6,
        ease: 'sine.out',
      });
    else
      tl.to(r, { x: -1.5 * d2r, duration: 1.0, ease: 'power2.in' }).to(r, {
        x: 0,
        duration: 0.28,
        ease: 'power1.out',
      });
    // le claquement du couvercle fait bouger la sangle
    tl.call(() => this.strap?.nudge(open ? 0.35 : 0.8), [], open ? 0.15 : 1.0);
    return tl;
  }
  private bagRestY?: number;
  /** Montre le dessous du sac : il se soulève et bascule vers la caméra (fond, pieds de maintien), puis se repose. */
  setBagBottom(show: boolean) {
    const b = this.current?.name === 'bag' ? this.current : this.bag;
    if (!b) return gsap.timeline();
    const d2r = Math.PI / 180;
    this.bagRestY ??= b.position.y;
    const y0 = this.bagRestY;
    const st = this.strap;
    gsap.killTweensOf([b.position, b.rotation, st].filter(Boolean));
    if (st) st.hold = 0;
    const tl = gsap.timeline();
    if (show)
      tl.to(b.position, { y: y0 + 0.34, duration: 1.1, ease: 'power2.inOut' }, 0).to(
        b.rotation,
        { x: -105 * d2r, duration: 1.3, ease: 'power2.inOut' },
        0.15,
      );
    else
      tl.to(b.rotation, { x: 0, duration: 1.1, ease: 'power2.inOut' }, 0).to(
        b.position,
        { y: y0, duration: 1.0, ease: 'power2.inOut' },
        0.25,
      );
    // la bandoulière, tombée derrière, repasse d'un bloc au-dessus du sac, se repose devant, puis redevient libre
    if (st && !show)
      tl.fromTo(st, { swing: 3.5 }, { swing: 0, duration: 1.5, ease: 'power2.inOut' }, 0.15)
        .to(st, { hold: 1, duration: 0.5, ease: 'power1.in' }, 0.1)
        .to(st, { hold: 0, duration: 0.5, ease: 'power1.out' }, 1.75);
    if (reduce) {
      tl.progress(1);
      if (st && !show) {
        st.reset();
        st.settle(5);
      }
    }
    return tl;
  }
  makeBag(p: PieceSpec, scale: number) {
    const b = buildBag(p);
    b.scale.setScalar(scale);
    return b;
  }
  /** Hauteur de l'assise (raycast vertical sur la chaise). */
  private findSeat(chair: THREE.Object3D) {
    chair.updateMatrixWorld(true);
    const rc = new THREE.Raycaster();
    const hits: number[] = [];
    const box = new THREE.Box3().setFromObject(chair);
    const c = box.getCenter(new THREE.Vector3());
    for (const dx of [-0.06, 0, 0.06])
      for (const dz of [0.02, 0.06, 0.1]) {
        rc.set(new THREE.Vector3(c.x + dx, 2, c.z + dz), new THREE.Vector3(0, -1, 0));
        const hit = rc
          .intersectObject(chair, true)
          .find((h) => h.point.y < box.min.y + 0.75 * (box.max.y - box.min.y));
        if (hit) hits.push(hit.point.y);
      }
    hits.sort((a, b) => a - b);
    return hits.length ? hits[hits.length >> 1] : FLOOR + 0.45 * CHAIR_H;
  }

  /** La scène de la home : le sac posé sur l'assise d'Aplomb. Le sac est prêt tout de suite, la chaise ensuite. */
  stageDuo(chairSpec: PieceSpec, bagSpec: PieceSpec) {
    this.shadow.scale.setScalar(0.75);
    const bagReady = this.loadBag(bagSpec).then((bag) => {
      bag.rotation.y = 0.3;
      bag.position.set(0.0, this.seatY, 0.04);
      // sous la lumière de la chaise (plus forte que celle de la fiche), le cuir est assombri pour garder sa teinte et son grain
      for (const { m, base } of this.bagLeather) {
        m.color.multiplyScalar(0.6);
        base.copy(m.color);
        m.envMapIntensity = 0.7;
      }
      this.bag = bag;
      this.scene.add(bag);
      return bag;
    });
    const ready = Promise.all([this.loadChair(chairSpec), bagReady]).then(([chair, bag]) => {
      this.chair = chair;
      this.scene.add(chair);
      this.seatY = this.findSeat(chair);
      bag.position.y = this.seatY;
      const cb = new THREE.Box3().setFromObject(chair);
      this.attachStrap(bag, [
        {
          min: new THREE.Vector3(cb.min.x, this.seatY - 0.06, cb.min.z),
          max: new THREE.Vector3(cb.max.x, this.seatY, cb.max.z),
        },
      ]);
      return chair;
    });
    return { bagReady, ready };
  }
  /** Fiche produit : une pièce seule. */
  async showSingle(spec: PieceSpec) {
    let obj: THREE.Object3D;
    if (spec.kind === 'sac') {
      this.setLook(LOOK_BAG);
      this.renderer.toneMapping = LOOK_BAG.tone;
      this.renderer.toneMappingExposure = LOOK_BAG.exposure;
      obj = await this.loadBag(spec);
      obj.position.y = FLOOR;
      obj.rotation.y = -0.35;
      this.shadow.scale.setScalar(0.5);
    } else {
      obj = await this.loadChair(spec);
      this.shadow.scale.setScalar(0.75);
    }
    obj.traverse((o: any) => {
      if (o.isMesh) o.material.clippingPlanes = [this.clip];
    });
    this.current = obj;
    this.scene.add(obj);
    if (spec.kind === 'sac') this.attachStrap(obj);
    return obj;
  }
  /** Révélation de bas en haut par plan de coupe (+ anneau laiton). */
  reveal(obj: THREE.Object3D, duration = 1.2) {
    const box = new THREE.Box3().setFromObject(obj);
    const top = box.max.y + 0.02;
    const size = box.getSize(new THREE.Vector3());
    const c = box.getCenter(new THREE.Vector3());
    if (reduce || duration === 0) {
      this.clip.constant = 10;
      return gsap.timeline();
    }
    this.ring.position.set(c.x, FLOOR, c.z);
    this.ring.scale.setScalar((Math.max(size.x, size.z) * 1.05) / 0.88);
    this.ring.visible = true;
    const st = { c: FLOOR - 0.01 };
    this.clip.constant = st.c;
    const ringMat = this.ring.material as THREE.MeshBasicMaterial;
    const tl = gsap.timeline({
      onComplete: () => {
        this.clip.constant = 10;
        this.ring.visible = false;
      },
    });
    tl.to(
      st,
      {
        c: top,
        duration,
        ease: 'expo.out',
        onUpdate: () => {
          this.clip.constant = st.c;
          this.ring.position.y = st.c;
        },
      },
      0,
    ).fromTo(
      ringMat,
      { opacity: 0.6 },
      { opacity: 0, duration: duration * 0.9, ease: 'power2.in' },
      0,
    );
    return tl;
  }

  /* ---------- points d'intérêt ---------- */
  addHotspots(
    groups: { obj: THREE.Object3D; list: Hotspot[] }[],
    container: HTMLElement = this.el,
  ) {
    injectHotspotStyles();
    this.hs.forEach((x) => x.dot.remove());
    this.hsEl = container;
    let n = 0;
    this.hs = groups.flatMap((g, gi) =>
      g.list.map((h, i) => {
        const dot = document.createElement('button');
        const idx = n++;
        dot.type = 'button';
        dot.className = 'hs-dot';
        dot.setAttribute('aria-label', h.label);
        dot.tabIndex = -1;
        dot.innerHTML = `<span class="hs-tag"><span class="hs-n">${String(i + 1).padStart(2, '0')}</span><span class="hs-l">${h.label}</span></span>`;
        dot.addEventListener('click', (e) => {
          e.stopPropagation();
          this.el.dispatchEvent(new CustomEvent('hotspot-click', { detail: { index: idx } }));
        });
        dot.addEventListener('pointerdown', (e) => e.stopPropagation());
        container.appendChild(dot);
        return { obj: g.obj, h, dot, group: gi };
      }),
    );
    return this.hs.length;
  }
  hotspotWorld(i: number) {
    const it = this.hs[i];
    it.obj.updateMatrixWorld();
    return it.obj.localToWorld(new THREE.Vector3(...it.h.position));
  }
  setActive(i: number) {
    this.hsActive = i;
    this.hs.forEach((x, j) => x.dot.classList.toggle('is-active', j === i));
  }
  /** Rig qui regarde un point d'intérêt (fiche). */
  rigFor(i: number, r = 1.7): Partial<Rig> {
    const it = this.hs[i];
    const p = this.hotspotWorld(i);
    const box = new THREE.Box3().setFromObject(it.obj);
    const c = box.getCenter(new THREE.Vector3());
    const dir = p.clone().sub(c);
    dir.y = 0;
    if (dir.lengthSq() < 1e-4) dir.set(0.3, 0, 1);
    const theta = (Math.atan2(dir.x, dir.z) * 180) / Math.PI;
    const t = c.clone().lerp(p, it.obj.name === 'bag' ? 0.35 : 0.6);
    const phi = p.y < c.y - 0.15 ? -2 : p.y > c.y + 0.2 ? 22 : 12;
    const view = it.h.view;
    return { theta: view?.[0] ?? theta, phi: view?.[1] ?? phi, r, tx: t.x, ty: t.y, tz: t.z };
  }
  to(r: Partial<Rig>, vars: gsap.TweenVars = {}) {
    // l'azimut prend le chemin le plus court
    if (r.theta !== undefined) {
      let d = ((((r.theta - this.rig.theta) % 360) + 540) % 360) - 180;
      r = { ...r, theta: this.rig.theta + d };
    }
    return gsap.to(this.rig, {
      ...r,
      duration: reduce ? 0 : 1.4,
      ease: 'expo.inOut',
      overwrite: 'auto',
      ...vars,
    });
  }
  private updateHotspots() {
    if (!this.hs.length || !this.hsEl) return;
    const w = this.hsEl.clientWidth,
      h = this.hsEl.clientHeight;
    this.hs.forEach(({ obj, dot }, i) => {
      const p = this.hotspotWorld(i);
      const c = new THREE.Box3().setFromObject(obj).getCenter(new THREE.Vector3());
      const n = p.clone().sub(c);
      n.y *= 0.3;
      const toCam = this.camera.position.clone().sub(p);
      const facing = n.length() < 0.06 || n.normalize().dot(toCam.normalize()) > -0.15;
      const s = p.clone().project(this.camera);
      const inView = s.z < 1 && Math.abs(s.x) < 0.98 && Math.abs(s.y) < 0.95;
      dot.style.transform = `translate3d(${((s.x + 1) / 2) * w}px, ${((1 - s.y) / 2) * h}px, 0) translate(-50%, -50%)`;
      const show = facing && inView && (this.hsMode === 'all' || i === this.hsActive);
      dot.classList.toggle('is-hidden', !show);
    });
  }
  /** ?debug=hs : clic → point monde et local (par raycast). */
  private debugClicks() {
    (window as any).__viewer = this;
    this.renderer.domElement.addEventListener('click', (e) => {
      const r = this.renderer.domElement.getBoundingClientRect();
      const m = new THREE.Vector2(
        ((e.clientX - r.left) / r.width) * 2 - 1,
        -((e.clientY - r.top) / r.height) * 2 + 1,
      );
      const rc = new THREE.Raycaster();
      rc.setFromCamera(m, this.camera);
      const hit = rc.intersectObjects(
        [this.chair, this.bag, this.current].filter(Boolean) as THREE.Object3D[],
        true,
      )[0];
      if (!hit) return console.log('[hs] rien');
      let root = hit.object;
      while (root.parent && root.parent !== this.scene) root = root.parent;
      const local = root.worldToLocal(hit.point.clone());
      console.log(
        '[hs]',
        root.name,
        'monde',
        hit.point.toArray().map((v) => +v.toFixed(3)),
        'local',
        local.toArray().map((v) => +v.toFixed(3)),
      );
    });
  }
}

let hsStyled = false;
function injectHotspotStyles() {
  if (hsStyled) return;
  hsStyled = true;
  const st = document.createElement('style');
  st.textContent = `
  .hs-dot{position:absolute;left:0;top:0;width:10px;height:10px;padding:0;border:1px solid #141414;border-radius:50%;background:rgba(255,255,255,.5);cursor:pointer;z-index:3;transition:opacity .5s cubic-bezier(0.22,1,0.36,1),border-color .4s,background .4s;will-change:transform;color:#141414}
  .hs-dot::before{content:'';position:absolute;inset:-13px;border-radius:50%}
  .hs-dot::after{content:'';position:absolute;inset:-1px;border:1px solid #141414;border-radius:50%;animation:hs-pulse 2.6s cubic-bezier(0.22,1,0.36,1) infinite;pointer-events:none}
  .hs-dot:hover,.hs-dot.is-active,.hs-dot:focus-visible{border-color:#B59A6A;background:#B59A6A;outline:none}
  .hs-dot.is-active::after{border-color:#B59A6A}
  .hs-dot.is-hidden{opacity:0;pointer-events:none}
  .hs-tag{position:absolute;left:calc(100% + 6px);top:50%;transform:translateY(-50%);display:flex;align-items:center;gap:8px;white-space:nowrap;font-family:var(--mono);font-size:11px;letter-spacing:.08em;text-transform:uppercase;pointer-events:none;opacity:0;transition:opacity .5s cubic-bezier(0.22,1,0.36,1)}
  .hs-tag::before{content:'';width:40px;height:1px;background:#B59A6A;order:0;transform:scaleX(0);transform-origin:left;transition:transform .7s cubic-bezier(0.22,1,0.36,1)}
  .hs-n{color:#B59A6A}
  .light .hs-dot{border-color:#141414;color:#141414;background:rgba(255,255,255,.5)} .light .hs-dot::after{border-color:#141414}
  .hs-dot.is-active .hs-tag,.hs-dot:hover .hs-tag{opacity:1}
  .hs-dot.is-active .hs-tag::before,.hs-dot:hover .hs-tag::before{transform:none}
  @keyframes hs-pulse{0%{transform:scale(1);opacity:.7}100%{transform:scale(2.6);opacity:0}}
  @media (max-width:900px){.hs-l{display:none}}
  @media (prefers-reduced-motion: reduce){.hs-dot::after{animation:none}}
  `;
  document.head.appendChild(st);
}
