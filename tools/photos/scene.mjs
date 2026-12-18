// Rendus de la scène Blender (shoot-blender/renders/Cam_*.png, 4:5) -> public/photos/scene-*-<largeur>.<avif|webp>
// Usage : node tools/photos/scene.mjs
import sharp from 'sharp';
const views = {
  'scene-ensemble': 'Cam_01_ensemble', 'scene-chaise-trois-quarts': 'Cam_02_trois_quarts', 'scene-chaise-profil': 'Cam_03_profil',
  'scene-chaise-face': 'Cam_04_face_basse', 'scene-chaise-assise': 'Cam_05_assise_tressee', 'scene-chaise-angle': 'Cam_06_angle_acier',
  'scene-chaise-passants': 'Cam_07_passants', 'scene-chaise-dossier': 'Cam_08_dossier', 'scene-chaise-montant': 'Cam_09_montant',
  'scene-chaise-pieds': 'Cam_10_pieds_tapis', 'scene-chaise-dos': 'Cam_11_dos', 'scene-sac': 'Cam_12_sac', 'scene-chaise-sac': 'Cam_13_chaise_vers_sac',
};
for (const [name, cam] of Object.entries(views)) for (const w of [640, 1080, 1600]) {
  const im = sharp(`shoot-blender/renders/${cam}.png`).resize(w, w * 1.25);
  await im.clone().avif({ quality: 58 }).toFile(`public/photos/${name}-${w}.avif`);
  await im.clone().webp({ quality: 82 }).toFile(`public/photos/${name}-${w}.webp`);
}
