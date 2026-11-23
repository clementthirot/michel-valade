import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import gsap from 'gsap';

export type Hotspot = { label: string; text: string; position: [number, number, number] };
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
  offsetX = 0; scale = 1;
  private hs: { h: Hotspot; dot: HTMLButtonElement }[] = []; private hsActive = -1;
  private hsPanel?: HTMLElement; private hsEl?: HTMLElement;
  constructor(public el: HTMLElement, opts: { interactive?: boolean; offsetX?: number; scale?: number } = {}) {
    this.offsetX = opts.offsetX ?? 0; this.scale = opts.scale ?? 1;
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping; this.renderer.toneMappingExposure = 0.9;
    el.appendChild(this.renderer.domElement);
    this.camera = new THREE.PerspectiveCamera(32, 1, 0.1, 50); this.camera.position.set(0, 0.3, 4.4);
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.55;
    const key = new THREE.SpotLight('#FFD8B0', 30, 14, 0.95, 1); key.position.set(2.5, 4, 2.5); this.scene.add(key);
    const rim = new THREE.DirectionalLight('#DDE8FF', 1.4); rim.position.set(-3, 2, -3); this.scene.add(rim);
    // ombre de contact douce : dégradé radial, sans bord dur
    const sc = document.createElement('canvas'); sc.width = sc.height = 256;
    const sg = sc.getContext('2d')!; const grad = sg.createRadialGradient(128, 128, 0, 128, 128, 128);
    grad.addColorStop(0, 'rgba(0,0,0,1)'); grad.addColorStop(0.45, 'rgba(0,0,0,0.55)'); grad.addColorStop(1, 'rgba(0,0,0,0)');
    sg.fillStyle = grad; sg.fillRect(0, 0, 256, 256);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 2.2), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(sc), transparent: true, opacity: 0.35, depthWrite: false, toneMapped: false }));
    floor.rotation.x = -Math.PI / 2; floor.position.set(this.offsetX, -0.555, 0); floor.renderOrder = -1; this.scene.add(floor);
    const draco = new DRACOLoader(); draco.setDecoderPath('/draco/'); // décodeur servi localement (fonctionne hors ligne, PWA)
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
      this.controls?.update(); this.renderer.render(this.scene, this.camera); this.updateHotspots();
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

  /* ---------- points d'intérêt ---------- */
  addHotspots(list: Hotspot[], container: HTMLElement = this.el) {
    injectHotspotStyles();
    this.hs.forEach((x) => x.dot.remove()); this.hsPanel?.remove();
    this.hsEl = container;
    this.hs = list.map((h, i) => {
      const dot = document.createElement('button');
      dot.type = 'button'; dot.className = 'hs-dot'; dot.setAttribute('aria-label', h.label); dot.tabIndex = -1;
      dot.addEventListener('click', (e) => { e.stopPropagation(); this.focusHotspot(i); });
      dot.addEventListener('pointerdown', (e) => e.stopPropagation());
      container.appendChild(dot); return { h, dot };
    });
    const panel = document.createElement('div'); panel.className = 'hs-panel'; panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-live', 'polite');
    panel.innerHTML = '<div class="hs-head"><span class="hs-label"></span><button type="button" class="hs-close" aria-label="Fermer">×</button></div><p class="hs-text"></p>';
    panel.querySelector('.hs-close')!.addEventListener('click', () => this.closeHotspot());
    panel.addEventListener('pointerdown', (e) => e.stopPropagation());
    container.appendChild(panel); this.hsPanel = panel;
    addEventListener('keydown', (e) => { if (e.key === 'Escape' && this.hsActive >= 0) this.closeHotspot(); });
    return { focus: (i: number) => this.focusHotspot(i), close: () => this.closeHotspot() };
  }
  private hotspotWorld(h: Hotspot) { return this.current!.localToWorld(new THREE.Vector3(...h.position)); }
  focusHotspot(i: number) {
    const item = this.hs[i]; if (!item || !this.current) return;
    this.autoRotate = false; this.hsActive = i;
    this.hs.forEach((x, j) => x.dot.classList.toggle('is-active', j === i));
    const p = this.hotspotWorld(item.h);
    const base = new THREE.Vector3(this.offsetX, -0.05, 0);
    const target = base.clone().lerp(p, 0.35);
    const dir = p.clone().sub(base); dir.y = Math.max(dir.y, 0) * 0.5 + 0.18; if (dir.lengthSq() < 1e-4) dir.set(0, 0.4, 1); dir.normalize();
    const to = target.clone().add(dir.multiplyScalar(3.3));
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches; const d = reduce ? 0 : 1.4;
    gsap.to(this.camera.position, { x: to.x, y: to.y, z: to.z, duration: d, ease: 'expo.out', overwrite: true });
    if (this.controls) gsap.to(this.controls.target, { x: target.x, y: target.y, z: target.z, duration: d, ease: 'expo.out', overwrite: true });
    const panel = this.hsPanel!;
    panel.querySelector('.hs-label')!.textContent = `${String(i + 1).padStart(2, '0')} — ${item.h.label}`;
    panel.querySelector('.hs-text')!.textContent = item.h.text;
    panel.classList.add('is-open');
    this.el.dispatchEvent(new CustomEvent('hotspot', { detail: { index: i } }));
  }
  closeHotspot() {
    if (this.hsActive < 0) return; this.hsActive = -1;
    this.hs.forEach((x) => x.dot.classList.remove('is-active'));
    this.hsPanel?.classList.remove('is-open');
    if (this.controls) gsap.to(this.controls.target, { x: this.offsetX, y: -0.05, z: 0, duration: 1.2, ease: 'expo.out', overwrite: true });
    this.el.dispatchEvent(new CustomEvent('hotspot', { detail: { index: -1 } }));
  }
  private updateHotspots() {
    if (!this.hs.length || !this.current || !this.hsEl) return;
    const w = this.hsEl.clientWidth, h = this.hsEl.clientHeight;
    const center = new THREE.Vector3(); this.current.getWorldPosition(center); center.y = -0.05;
    for (const { h: spot, dot } of this.hs) {
      const p = this.hotspotWorld(spot);
      const n = p.clone().sub(center); const toCam = this.camera.position.clone().sub(p);
      const facing = n.length() < 0.15 || n.normalize().dot(toCam.normalize()) > -0.08;
      const s = p.clone().project(this.camera);
      const inView = s.z < 1 && Math.abs(s.x) < 1.05 && Math.abs(s.y) < 1.05;
      dot.style.transform = `translate3d(${((s.x + 1) / 2) * w}px, ${((1 - s.y) / 2) * h}px, 0) translate(-50%, -50%)`;
      dot.classList.toggle('is-hidden', !(facing && inView));
    }
  }
  async show(p: PieceSpec) {
    const obj = await this.build(p);
    obj.traverse((o: any) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    if (this.current) this.scene.remove(this.current);
    obj.position.x += this.offsetX;
    if (this.scale !== 1) { obj.scale.multiplyScalar(this.scale); obj.updateMatrixWorld(true); obj.position.y += -0.555 - new THREE.Box3().setFromObject(obj).min.y; }
    this.current = obj; this.scene.add(obj); return obj;
  }
}

let hsStyled = false;
function injectHotspotStyles() {
  if (hsStyled) return; hsStyled = true;
  const st = document.createElement('style');
  st.textContent = `
  .hs-dot{position:absolute;left:0;top:0;width:10px;height:10px;padding:0;border:1px solid #EDE9E2;border-radius:50%;background:rgba(18,18,18,.35);cursor:pointer;z-index:3;transition:opacity .5s cubic-bezier(0.22,1,0.36,1),border-color .4s,background .4s;will-change:transform}
  .hs-dot::before{content:'';position:absolute;inset:-13px;border-radius:50%}
  .hs-dot::after{content:'';position:absolute;inset:-1px;border:1px solid #EDE9E2;border-radius:50%;animation:hs-pulse 2.6s cubic-bezier(0.22,1,0.36,1) infinite;pointer-events:none}
  .hs-dot:hover,.hs-dot.is-active,.hs-dot:focus-visible{border-color:#B59A6A;background:#B59A6A;outline:none}
  .hs-dot.is-active::after{border-color:#B59A6A}
  .hs-dot.is-hidden{opacity:0;pointer-events:none}
  @keyframes hs-pulse{0%{transform:scale(1);opacity:.7}100%{transform:scale(2.6);opacity:0}}
  .hs-panel{position:absolute;left:28px;bottom:112px;z-index:4;width:min(320px,calc(100% - 56px));background:#121212;color:#EDE9E2;border:1px solid rgba(237,233,226,.14);border-radius:0;padding:18px 20px 20px;opacity:0;transform:translateY(8px);pointer-events:none;transition:opacity .6s cubic-bezier(0.22,1,0.36,1),transform .6s cubic-bezier(0.22,1,0.36,1)}
  .hs-panel.is-open{opacity:1;transform:none;pointer-events:auto}
  .hs-head{display:flex;justify-content:space-between;align-items:center;gap:16px;margin-bottom:10px}
  .hs-label{font-family:var(--mono);font-size:11px;letter-spacing:.08em;text-transform:uppercase;color:#B59A6A}
  .hs-close{background:none;border:0;color:#EDE9E2;font-size:18px;line-height:1;cursor:pointer;padding:0 2px;opacity:.7}
  .hs-close:hover,.hs-close:focus-visible{opacity:1}
  .hs-text{font-family:var(--serif);font-size:21px;line-height:1.3;margin:0}
  @media (prefers-reduced-motion: reduce){.hs-dot::after{animation:none}}
  `;
  document.head.appendChild(st);
}
