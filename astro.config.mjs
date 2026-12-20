import { defineConfig } from 'astro/config';

// Sur GitHub Pages (project page), le workflow passe SITE_URL et BASE_PATH.
// Domaine prévu : istel-design.com (valeur par défaut, à mettre aussi dans le workflow quand il sera branché).
// En local, rien à régler : le site reste servi à la racine.
const base = process.env.BASE_PATH || '/';
const b = base.replace(/\/$/, '');

export default defineConfig({
  site: process.env.SITE_URL || 'https://istel-design.com',
  base,
  server: { port: 4321 },
  devToolbar: { enabled: false },
  // Le POC ne garde que deux pièces. En statique, Astro génère des pages de redirection
  // (meta refresh) ; prévoir de vrais 301 côté hébergeur.
  redirects: {
    '/galerie': b + '/#pieces',
    '/atelier': b + '/artisans',
    '/entreprises': b + '/contact?motif=devis',
    '/pieces/halte': b + '/',
    '/pieces/lame': b + '/',
    '/r/halte': b + '/r/carte',
    '/r/lame': b + '/r/carte',
  },
});
