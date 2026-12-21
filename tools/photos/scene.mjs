// Rendus de la scène Blender (shoot-blender/renders/Cam_*.png, 4:5) -> public/photos/scene-*-<largeur>.<avif|webp>
// et du sac (shoot-blender/renders/sac/<nom>.png, rendus par shoot-blender/scripts/shoot_sac.py) -> public/photos/<nom>-…
// Usage : node tools/photos/scene.mjs [noms…]
import { existsSync, readdirSync } from 'node:fs';
import sharp from 'sharp';
const views = {
  'scene-ensemble': 'Cam_01_ensemble',
  'scene-chaise-trois-quarts': 'Cam_02_trois_quarts',
  'scene-chaise-profil': 'Cam_03_profil',
  'scene-chaise-face': 'Cam_04_face_basse',
  'scene-chaise-assise': 'Cam_05_assise_tressee',
  'scene-chaise-angle': 'Cam_06_angle_acier',
  'scene-chaise-passants': 'Cam_07_passants',
  'scene-chaise-dossier': 'Cam_08_dossier',
  'scene-chaise-montant': 'Cam_09_montant',
  'scene-chaise-pieds': 'Cam_10_pieds_tapis',
  'scene-chaise-dos': 'Cam_11_dos',
  'scene-sac': 'Cam_12_sac',
  'scene-chaise-sac': 'Cam_13_chaise_vers_sac',
};
const files = Object.fromEntries(
  Object.entries(views).map(([name, cam]) => [name, `shoot-blender/renders/${cam}.png`]),
);
// le dossier du sac passe en dernier : il remplace aussi les vues de la chaise où le sac apparaît
const bag = 'shoot-blender/renders/sac';
if (existsSync(bag))
  for (const f of readdirSync(bag)) if (f.endsWith('.png')) files[f.slice(0, -4)] = `${bag}/${f}`;
const only = process.argv.slice(2);
for (const [name, file] of Object.entries(files))
  if (!only.length || only.includes(name))
    for (const w of [640, 1080, 1600]) {
      const im = sharp(file).resize(w, w * 1.25);
      await im.clone().avif({ quality: 58 }).toFile(`public/photos/${name}-${w}.avif`);
      await im.clone().webp({ quality: 82 }).toFile(`public/photos/${name}-${w}.webp`);
    }
