import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';

export type PieceSpec = { kind: string; model?: string; palette: { leather: string; metal: string } };

/* ---------- matières procédurales ---------- */
function leatherTexture(hex: string) {
  const c = document.createElement('canvas'); c.width = c.height = 512;
  const g = c.getContext('2d')!;
  g.fillStyle = hex; g.fillRect(0, 0, 512, 512);
  const img = g.getImageData(0, 0, 512, 512);
  for (let i = 0; i < img.data.length; i += 4) {
    const n = (Math.random() - 0.5) * 18;
    img.data[i] += n; img.data[i + 1] += n; img.data[i + 2] += n;
  }
  g.putImageData(img, 0, 0);
  // pores
  for (let i = 0; i < 2600; i++) {
    g.fillStyle = `rgba(0,0,0,${Math.random() * 0.18})`;
    g.beginPath(); g.arc(Math.random() * 512, Math.random() * 512, Math.random() * 1.6, 0, 7); g.fill();
  }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const leatherMat = (hex: string) => new THREE.MeshPhysicalMaterial({ map: leatherTexture(hex), roughness: 0.6, sheen: 0.25, sheenRoughness: 0.6, sheenColor: new THREE.Color(hex).multiplyScalar(1.6), clearcoat: 0.08, clearcoatRoughness: 0.7, envMapIntensity: 0.5 });
const metalMat = (hex: string) => new THREE.MeshStandardMaterial({ color: hex, metalness: 1, roughness: 0.22 });

function tube(points: THREE.Vector3[], r: number, mat: THREE.Material) {
  const curve = new THREE.CatmullRomCurve3(points, false, 'catmullrom', 0.08);
  return new THREE.Mesh(new THREE.TubeGeometry(curve, 160, r, 20, false), mat);
}

function buildChair(p: PieceSpec) {
  const g = new THREE.Group(); const m = metalMat(p.palette.metal); const l = leatherMat(p.palette.leather);
  const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
  for (const s of [-1, 1]) {
    // une ligne continue : pied avant -> assise -> dossier -> pied arrière
    g.add(tube([V(0.42 * s, 0, 0.45), V(0.42 * s, 0.44, 0.42), V(0.42 * s, 0.46, -0.38), V(0.42 * s, 1.02, -0.5), V(0.42 * s, 1.06, -0.52)], 0.018, m));
    g.add(tube([V(0.42 * s, 0.46, -0.38), V(0.4 * s, 0.2, -0.44), V(0.4 * s, 0, -0.46)], 0.018, m));
  }
  g.add(tube([V(-0.42, 1.04, -0.51), V(0.42, 1.04, -0.51)], 0.016, m));
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.06, 0.84, 24, 2, 24), l);
  const pos = seat.geometry.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) { const x = pos.getX(i), z = pos.getZ(i); if (pos.getY(i) > 0) pos.setY(i, pos.getY(i) + 0.03 * Math.cos(x * 3.4) * Math.cos(z * 3.4)); }
  seat.geometry.computeVertexNormals(); seat.position.set(0, 0.48, 0.02); g.add(seat);
  const bgeo = new THREE.BoxGeometry(0.8, 0.3, 0.03, 32, 4, 1);
  const bp = bgeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < bp.count; i++) { const x = bp.getX(i); bp.setZ(i, bp.getZ(i) + 0.22 * x * x); }
  bgeo.computeVertexNormals();
  const back = new THREE.Mesh(bgeo, l); back.position.set(0, 0.86, -0.5); back.rotation.x = -0.18; g.add(back);
  g.position.y = -0.55; return g;
}

function buildBag(p: PieceSpec) {
  const g = new THREE.Group(); const m = metalMat(p.palette.metal); const l = leatherMat(p.palette.leather);
  const geo = new THREE.BoxGeometry(0.9, 0.62, 0.3, 40, 30, 16);
  const pos = geo.attributes.position as THREE.BufferAttribute; const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    // corps arrondi, plus étroit en haut
    const t = (v.y + 0.31) / 0.62; v.z *= 1 - 0.55 * t * t; v.x *= 1 - 0.08 * t;
    const k = 0.12; const ax = Math.abs(v.x), ay = Math.abs(v.y);
    if (ax > 0.45 - k && ay > 0.31 - k) { const dx = ax - (0.45 - k), dy = ay - (0.31 - k); const d = Math.hypot(dx, dy); if (d > k) { v.x = Math.sign(v.x) * (0.45 - k + dx / d * k); v.y = Math.sign(v.y) * (0.31 - k + dy / d * k); } }
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals(); g.add(new THREE.Mesh(geo, l));
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.018, 24, 96, Math.PI), m); handle.position.y = 0.3; g.add(handle);
  const clasp = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.05, 0.02), m); clasp.position.set(0, 0.16, 0.1); g.add(clasp);
  const seam = new THREE.Mesh(new THREE.TorusGeometry(0.0, 0, 3, 3), m); g.add(seam);
  g.position.y = -0.2; return g;
}

/* ---------- viewer ---------- */
export class Viewer {
  renderer: THREE.WebGLRenderer; scene = new THREE.Scene(); camera: THREE.PerspectiveCamera; controls?: OrbitControls;
  current?: THREE.Object3D; spin = 0.25; autoRotate = true; private raf = 0; private loader: GLTFLoader;
  offsetX = 0;
  constructor(public el: HTMLElement, opts: { interactive?: boolean; offsetX?: number } = {}) {
    this.offsetX = opts.offsetX ?? 0;
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping; this.renderer.toneMappingExposure = 0.9;
    this.renderer.shadowMap.enabled = true;
    el.appendChild(this.renderer.domElement);
    this.camera = new THREE.PerspectiveCamera(32, 1, 0.1, 50); this.camera.position.set(0, 0.3, 4.4);
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.55;
    const key = new THREE.SpotLight('#FFD8B0', 30, 14, 0.95, 1); key.position.set(2.5, 4, 2.5); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.radius = 6; key.shadow.bias = -0.0004; this.scene.add(key);
    const rim = new THREE.DirectionalLight('#DDE8FF', 1.4); rim.position.set(-3, 2, -3); this.scene.add(rim);
    const floor = new THREE.Mesh(new THREE.CircleGeometry(4, 64), new THREE.ShadowMaterial({ opacity: 0.35 }));
    floor.rotation.x = -Math.PI / 2; floor.position.y = -0.56; floor.receiveShadow = true; this.scene.add(floor);
    const draco = new DRACOLoader(); draco.setDecoderPath('https://www.gstatic.com/draco/versioned/decoders/1.5.7/');
    this.loader = new GLTFLoader(); this.loader.setDRACOLoader(draco);
    if (opts.interactive) {
      this.controls = new OrbitControls(this.camera, this.renderer.domElement);
      Object.assign(this.controls, { enableDamping: true, enablePan: false, minDistance: 2, maxDistance: 6, minPolarAngle: 0.5, maxPolarAngle: 1.7 });
      this.controls.target.set(0, -0.05, 0);
      this.controls.addEventListener('start', () => (this.autoRotate = false));
    }
    new ResizeObserver(() => this.resize()).observe(el); this.resize();
    const clock = new THREE.Clock();
    const loop = () => {
      this.raf = requestAnimationFrame(loop); const dt = clock.getDelta();
      if (this.current && this.autoRotate) this.current.rotation.y += dt * this.spin;
      this.controls?.update(); this.renderer.render(this.scene, this.camera);
    };
    loop();
  }
  resize() { const w = this.el.clientWidth, h = this.el.clientHeight; if (!w || !h) return; this.renderer.setSize(w, h, false); this.camera.aspect = w / h;
    // garder la pièce entière dans le cadre, même en portrait
    if (!this.controls) this.camera.position.z = w / h < 1 ? 4.4 / Math.max(w / h, 0.55) * 0.85 : 4.4;
    this.camera.lookAt(0, -0.05, 0); this.camera.updateProjectionMatrix(); }
  async build(p: PieceSpec): Promise<THREE.Object3D> {
    if (p.model) {
      try {
        const gltf = await this.loader.loadAsync(p.model);
        const obj = gltf.scene; const box = new THREE.Box3().setFromObject(obj); const size = box.getSize(new THREE.Vector3()); const c = box.getCenter(new THREE.Vector3());
        const s = 1.2 / Math.max(size.x, size.y, size.z); obj.scale.setScalar(s); obj.position.sub(c.multiplyScalar(s)); obj.position.y += (size.y * s) / 2 - 0.56;
        const wrap = new THREE.Group(); wrap.add(obj); return wrap;
      } catch (e) { console.warn('GLB indisponible, rendu procédural', e); }
    }
    return p.kind === 'sac' ? buildBag(p) : buildChair(p);
  }
  async show(p: PieceSpec) {
    const obj = await this.build(p);
    obj.traverse((o: any) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    if (this.current) this.scene.remove(this.current);
    obj.position.x += this.offsetX;
    this.current = obj; this.scene.add(obj); return obj;
  }
}
