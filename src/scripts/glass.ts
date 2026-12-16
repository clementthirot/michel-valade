// Mur de verre cannelé devant la scène 3D du header : la scène est rendue dans une texture,
// puis une passe plein écran la fait voir à travers des colonnes de verre (réfraction, dispersion, reflets).
import * as THREE from 'three';
import { GLASS_GLSL } from './glass-glsl';
import type { Viewer } from './viewer';

export type WallLayout = { x0: number; x1: number; top: number; bottom: number; colW: number }; // px CSS, y depuis le bas
const hex = (h: string) => { const n = parseInt(h.slice(1), 16); return new THREE.Vector3((n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255); };

export function glassWall(v: Viewer, layout: () => WallLayout, bg = { c0: '#F6F5F2', c1: '#D9D8D4', at: [0.62, 0.38] as [number, number] }) {
  const r = v.renderer;
  const rt = new THREE.WebGLRenderTarget(2, 2, { type: THREE.HalfFloatType, samples: 4 });
  const u = {
    tScene: { value: rt.texture }, uRes: { value: new THREE.Vector2() }, uWall: { value: new THREE.Vector4() },
    uColW: { value: 50 }, uShow: { value: 0 }, uOpen: { value: 0 }, uDpr: { value: 1 },
    uLight: { value: new THREE.Vector2(0.4, 0.6) },
    uBg0: { value: hex(bg.c0) }, uBg1: { value: hex(bg.c1) }, uBgC: { value: new THREE.Vector2(bg.at[0], bg.at[1]) },
  };
  const mat = new THREE.ShaderMaterial({
    uniforms: u, depthTest: false, depthWrite: false,
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: /* glsl */ `
      uniform sampler2D tScene; uniform vec2 uRes, uLight, uBgC; uniform vec4 uWall; uniform vec3 uBg0, uBg1;
      uniform float uColW, uShow, uOpen, uDpr; varying vec2 vUv;
      // fond : reprend le dégradé CSS de la section (radial, centre uBgC, arrêt à 62 %)
      vec3 bg(vec2 uv){ float d = length((uv - uBgC) / .877); return mix(uBg0, uBg1, clamp(d / .62, 0., 1.)); }
      vec3 src(vec2 uv){
        uv = clamp(uv, 0., 1.); vec4 s = texture2D(tScene, uv); vec3 c = s.rgb / max(s.a, 1e-4);
        #ifdef TONE_MAPPING
        c = toneMapping(c);
        #endif
        c = linearToOutputTexel(vec4(c, 1.)).rgb;
        return mix(bg(uv), c, clamp(s.a, 0., 1.));
      }
      ${GLASS_GLSL}
      void main(){ gl_FragColor = vec4(glassScene(vUv * uRes, uRes, uWall, uColW, uShow, uOpen, uLight, uDpr), 1.); }`,
  });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat); quad.frustumCulled = false;
  const scene = new THREE.Scene(); scene.add(quad);
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const light = { x: 0.4, y: 0.6, tx: 0.4, ty: 0.6 };
  addEventListener('pointermove', (e) => { light.tx = e.clientX / innerWidth; light.ty = 1 - e.clientY / innerHeight; }, { passive: true });

  const resize = () => {
    const s = r.getDrawingBufferSize(new THREE.Vector2()); rt.setSize(s.x, s.y);
    const k = r.getPixelRatio(); const L = layout();
    u.uRes.value.set(s.x, s.y); u.uDpr.value = k; u.uColW.value = L.colW * k;
    u.uWall.value.set(L.x0 * k, L.x1 * k, L.top * k, L.bottom * k);
  };
  v.post = {
    resize,
    render: () => {
      light.x += (light.tx - light.x) * 0.05; light.y += (light.ty - light.y) * 0.05; u.uLight.value.set(light.x, light.y);
      r.setRenderTarget(rt); r.render(v.scene, v.camera); r.setRenderTarget(null); r.render(scene, cam);
    },
  };
  resize();
  return u;
}
