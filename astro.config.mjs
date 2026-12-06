import { defineConfig } from 'astro/config';

export default defineConfig({
  site: 'https://example.com',
  server: { port: 4321 },
  devToolbar: { enabled: false },
  // Le POC ne garde que deux pièces. En statique, Astro génère des pages de redirection
  // (meta refresh) ; prévoir de vrais 301 côté hébergeur.
  redirects: {
    '/galerie': '/#pieces',
    '/entreprises': '/contact?motif=devis',
    '/pieces/halte': '/',
    '/pieces/lame': '/',
    '/r/halte': '/r/carte',
    '/r/lame': '/r/carte',
  },
});
