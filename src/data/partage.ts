// Images de partage (og:image, 1200 × 630), celles qu'affichent WhatsApp, iMessage, LinkedIn… quand on envoie un lien.
// Générées par tools/partage/images.mjs. Une page choisit la sienne avec <Base share="…">.
import aplomb from '../textes/aplomb.json';
import fermoir from '../textes/fermoir.json';

export const SHARE_SIZE = { width: '1200', height: '630' } as const;

export const shareImages = {
  accueil: {
    file: '/partage/accueil.jpg',
    alt: `${fermoir.nom} en cuir lavande, posé sur l’assise en cuir tressé de la ${aplomb.nom}`,
  },
  aplomb: {
    file: '/partage/chaise.jpg',
    alt: `${aplomb.nom} : structure en acier poli, assise et dossier en cuir tressé`,
  },
  fermoir: {
    file: '/partage/sac.jpg',
    alt: `${fermoir.nom} en cuir grainé lavande, sur une enfilade en chêne`,
  },
  artisans: {
    file: '/partage/artisans.jpg',
    alt: 'Portraits de Michel, de Metal Nature, et d’Armonie, de Brunette Paris',
  },
} as const;

export type ShareImage = keyof typeof shareImages;
