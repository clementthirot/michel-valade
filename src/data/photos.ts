// Catalogue photo : la chaise et le sac sont des rendus de la scène 3D (shoot-blender/) depuis le 2026-12-18 ; les photos
// détourées sur fond béton ont été retirées (historique git). Fichiers dans public/photos/<nom>-<largeur>.<avif|webp>,
// largeurs 640, 1080, 1600, format 4:5. Masters 2400 × 3000 : /mnt/project-files/catalogue/.
// Une photo = un nom (clé) + un texte alternatif. Les pages passent par <Photo name="…" />.
export const PHOTO_WIDTHS = [640, 1080, 1600] as const;

export const photos = {
  // Sac Fermoir : images de synthèse de la même scène 3D (shoot-blender/scripts/shoot_sac.py), sac aux vraies cotes
  'sac-anse-nouee':
    'Le sac à arc fermé sur une enfilade en chêne, la bandoulière posée en boucle devant lui',
  'sac-face': 'Le sac à arc de face, couvercle fermé, la bandoulière retombant de chaque côté',
  'sac-dos': 'Le sac à arc de dos : le creux du corps et les deux charnières en cuir rivetées',
  'sac-profil': 'Le sac à arc de profil : le corps étroit et la bandoulière posée sur le bois',
  'sac-trois-quarts': 'Le sac à arc vu de trois quarts, la bandoulière tombant devant l’enfilade',
  'sac-porte-face':
    'Le sac à arc suspendu par sa bandoulière à une patère noire, dans la lumière d’un volet',
  'sac-ouvert': 'Le sac à arc ouvert : le couvercle relevé, la doublure imprimée à l’intérieur',
  'sac-ouvert-cote': 'Le sac à arc ouvert vu d’en haut, la doublure et les deux pattes intérieures',
  'sac-fond': 'Le dessous du sac à arc : cinq pieds en métal doré sur le veau grainé',
  'sac-chaise': 'Le sac à arc posé sur l’assise tressée de la chaise à lanières',
  'sac-detail-grain':
    'Détail du sac à arc : le grain du veau lavande et les coutures au fil sombre',
  'sac-detail-doublure':
    'Détail du sac à arc ouvert : la doublure à motif d’éventails et une patte intérieure',
  'sac-detail-charniere':
    'Détail du sac à arc : une charnière en cuir cousue, fixée par deux rivets',
  'sac-detail-cote': 'Détail du sac à arc : la bandoulière cousue sur le côté du corps',
  'sac-detail-passant':
    'Détail du sac à arc : le passant en cuir et les trous de réglage de la bandoulière',
  // Portraits des artisans (fournis par Clément, 2026-12-18, noir et blanc)
  'artisan-michel': 'Michel, de Metal Nature, en portrait devant un mur de pierre',
  'artisan-harmonie': 'Armonie, de Brunette Paris, à son établi, une pièce de cuir entre les mains',
  // Scène 3D (Blender, shoot-blender/) : images de synthèse exportées par tools/photos/scene.mjs
  'scene-ensemble':
    'La chaise à lanières dans un salon aux murs de chaux, le sac à arc posé sur l’enfilade derrière elle',
  'scene-chaise-trois-quarts':
    'La chaise à lanières vue de trois quarts, la lumière d’un volet à barres sur le cuir et le tapis',
  'scene-chaise-profil':
    'La chaise à lanières de profil : la ligne d’acier, du pied avant au dossier',
  'scene-chaise-face': 'La chaise à lanières vue de face, à hauteur d’assise',
  'scene-chaise-assise': 'L’assise de la chaise à lanières vue d’en haut, sangles de cuir croisées',
  'scene-chaise-angle':
    'Détail de la chaise à lanières : l’acier plié sous le bord de l’assise en cuir',
  'scene-chaise-passants':
    'Détail de la chaise à lanières : deux passants de cuir autour du longeron en acier',
  'scene-chaise-dossier': 'Le dossier de la chaise à lanières, sangles larges repliées sur l’acier',
  'scene-chaise-montant':
    'Détail de la chaise à lanières : le montant d’acier et le passant du dossier',
  'scene-chaise-pieds': 'Le pied de la chaise à lanières et son embout noir sur un tapis de laine',
  'scene-chaise-dos': 'La chaise à lanières vue de trois quarts arrière, face à la fenêtre',
  'scene-sac': 'Le sac à arc lavande sur une enfilade en chêne, la bandoulière tombant devant',
  'scene-chaise-sac':
    'Le sac à arc sur l’enfilade, le dossier de la chaise à lanières au premier plan',
} as const;

export type PhotoName = keyof typeof photos;
