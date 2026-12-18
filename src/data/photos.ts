// Catalogue photo (2026-12-16) : photos de la chaise par Clément, détourées et posées sur un fond béton,
// ombre et lumière de studio refaites ; celles du sac sont des rendus de la scène 3D depuis le 2026-12-18. Fichiers dans public/photos/<nom>-<largeur>.<avif|webp>,
// largeurs 640, 1080, 1600, format 4:5. Masters 2400 × 3000 : /mnt/project-files/catalogue/.
// Une photo = un nom (clé) + un texte alternatif. Les pages passent par <Photo name="…" />.
export const PHOTO_WIDTHS = [640, 1080, 1600] as const;

export const photos = {
  // Chaise Aplomb
  'chaise-face': 'Aplomb vue de trois quarts : acier poli, assise et dossier en sangles de cuir tressées',
  'chaise-trois-quarts': 'Aplomb vue de côté, le dossier cintré au-dessus de l’assise tressée',
  'chaise-trois-quarts-droite': 'Aplomb vue de trois quarts arrière droit',
  'chaise-dossier': 'Aplomb de dos, le dossier en cuir tressé vu de près',
  'chaise-dos': 'Aplomb vue de l’arrière, la structure en acier poli',
  'chaise-dos-trois-quarts': 'Aplomb vue de trois quarts arrière gauche',
  'chaise-detail-acier': 'Détail d’Aplomb : angle de la structure en acier poli sous l’assise',
  'chaise-detail-tressage': 'Détail d’Aplomb : sangles de veau croisées et tendues sur l’acier',
  // Sac Fermoir : images de synthèse de la même scène 3D (shoot-blender/scripts/shoot_sac.py), sac aux vraies cotes
  'sac-anse-nouee': 'Fermoir fermé sur une enfilade en chêne, la bandoulière posée en boucle devant lui',
  'sac-face': 'Fermoir de face, couvercle fermé, la bandoulière retombant de chaque côté',
  'sac-dos': 'Fermoir de dos : le creux du corps et les deux charnières en cuir rivetées',
  'sac-profil': 'Fermoir de profil : le corps étroit et la bandoulière posée sur le bois',
  'sac-trois-quarts': 'Fermoir vu de trois quarts, la bandoulière tombant devant l’enfilade',
  'sac-porte-face': 'Fermoir suspendu par sa bandoulière à une patère noire, dans la lumière d’un volet',
  'sac-ouvert': 'Fermoir ouvert : le couvercle relevé, la doublure imprimée à l’intérieur',
  'sac-ouvert-cote': 'Fermoir ouvert vu d’en haut, la doublure et les deux pattes intérieures',
  'sac-fond': 'Le dessous de Fermoir : cinq pieds en métal doré sur le veau grainé',
  'sac-chaise': 'Fermoir posé sur l’assise tressée d’Aplomb',
  'sac-detail-grain': 'Détail de Fermoir : le grain du veau lavande et les coutures au fil sombre',
  'sac-detail-doublure': 'Détail de Fermoir ouvert : la doublure à motif d’éventails et une patte intérieure',
  'sac-detail-charniere': 'Détail de Fermoir : une charnière en cuir cousue, fixée par deux rivets',
  'sac-detail-cote': 'Détail de Fermoir : la bandoulière cousue sur le côté du corps',
  'sac-detail-passant': 'Détail de Fermoir : le passant en cuir et les trous de réglage de la bandoulière',
  // Portraits des artisans (fournis par Clément, 2026-12-18, noir et blanc)
  'artisan-michel': 'Michel, de Metal Nature, en portrait devant un mur de pierre',
  'artisan-harmonie': 'Harmonie, de Brunette Paris, à son établi, une pièce de cuir entre les mains',
  // Scène 3D (Blender, shoot-blender/) : images de synthèse exportées par tools/photos/scene.mjs
  'scene-ensemble': 'Aplomb dans un salon aux murs de chaux, Fermoir posé sur l’enfilade derrière elle',
  'scene-chaise-trois-quarts': 'Aplomb vue de trois quarts, la lumière d’un volet à barres sur le cuir et le tapis',
  'scene-chaise-profil': 'Aplomb de profil : la ligne d’acier, du pied avant au dossier',
  'scene-chaise-face': 'Aplomb vue de face, à hauteur d’assise',
  'scene-chaise-assise': 'L’assise d’Aplomb vue d’en haut, sangles de cuir croisées',
  'scene-chaise-angle': 'Détail d’Aplomb : l’acier plié sous le bord de l’assise en cuir',
  'scene-chaise-passants': 'Détail d’Aplomb : deux passants de cuir autour du longeron en acier',
  'scene-chaise-dossier': 'Le dossier d’Aplomb, sangles larges repliées sur l’acier',
  'scene-chaise-montant': 'Détail d’Aplomb : le montant d’acier et le passant du dossier',
  'scene-chaise-pieds': 'Le pied d’Aplomb et son embout noir sur un tapis de laine',
  'scene-chaise-dos': 'Aplomb vue de trois quarts arrière, face à la fenêtre',
  'scene-sac': 'Fermoir lavande sur une enfilade en chêne, la bandoulière tombant devant',
  'scene-chaise-sac': 'Fermoir sur l’enfilade, le dossier d’Aplomb au premier plan',
} as const;

export type PhotoName = keyof typeof photos;
