// Dessin au trait de l'écran de chargement : la chaise et le sac, dans l'angle exact de l'ouverture de l'accueil.
// Mode d'emploi : README.md. Écrit src/data/croquis.json.
import { writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { traceEdges } from './trait.mjs';
import * as weave from './tressage.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const site = process.argv[2] ?? 'http://127.0.0.1:4321/';
const output = new URL('../../src/data/croquis.json', import.meta.url);
const STRAP_SETTLING_MS = 4000;

/** Dans l'ordre du dessin : angle de pli (degrés) au-delà duquel une arête se trace, ou lignes relevées à la main. */
const materials = {
  'chair/metal': 35,
  'chair/patin': 50,
  'chair/cuir': { views: weave.views, camera: cameraOf(weave.tracedFrom) },
  'chair/passant': 50,
  'bag/cuir': 50,
  'bag/metal': 60,
};

const { meshes, view } = await readScene();
const lines = traceEdges(meshes, cameraOf(view), {
  materials,
  minLength: 16,
  tolerance: 0.5,
});
const inMillimeters = lines.map((line) => line.flat().map((v) => Math.round(v * 1000)));
writeFileSync(output, JSON.stringify(inMillimeters) + '\n');
console.log(`${lines.length} traits écrits dans src/data/croquis.json`);

function cameraOf({ theta, phi, r, tx, ty, tz, fov }) {
  const [azimuth, elevation] = [theta, phi].map((degrees) => (degrees * Math.PI) / 180);
  const eye = [
    tx + r * Math.cos(elevation) * Math.sin(azimuth),
    ty + r * Math.sin(elevation),
    tz + r * Math.cos(elevation) * Math.cos(azimuth),
  ];
  return { eye, target: [tx, ty, tz], fov };
}

/** Ouvre l'accueil et relève la géométrie de la scène, une fois la bandoulière posée. */
async function readScene() {
  const browser = await chromium.launch({
    args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'],
  });
  const page = await browser.newPage({
    viewport: { width: 1000, height: 600 },
    reducedMotion: 'reduce',
  });
  await page.goto(site);
  const scene = await page.evaluate(async (settling) => {
    const { createChairStage, VIEWS } = await import('/src/scripts/home/chair-stage.ts');
    const { viewer } = await createChairStage();
    await new Promise((resolve) => setTimeout(resolve, settling));
    viewer.scene.updateMatrixWorld(true);
    const meshes = [];
    viewer.scene.traverse((object) => {
      if (!object.isMesh || !object.material.name) return;
      let root = object;
      while (root.parent !== viewer.scene) root = root.parent;
      const piece = root.name === 'chair' ? 'chair' : 'bag';
      const { position } = object.geometry.attributes;
      const point = object.position.clone();
      const positions = [];
      for (let i = 0; i < position.count; i++)
        positions.push(...point.fromBufferAttribute(position, i).applyMatrix4(object.matrixWorld));
      const index = object.geometry.index && [...object.geometry.index.array];
      meshes.push({ material: `${piece}/${object.material.name}`, positions, index });
    });
    return { meshes, view: VIEWS.opening };
  }, STRAP_SETTLING_MS);
  await browser.close();
  return scene;
}
