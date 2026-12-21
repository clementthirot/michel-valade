// Service worker généré au build : le nom du cache change à chaque déploiement,
// donc le cache est renouvelé quand une pièce est publiée (pas de minuterie).
import { u } from '../lib/url';
import { pieces } from '../data/pieces';

export const prerender = true;

export function GET() {
  // `reload` : sans lui, le nouveau cache se remplirait avec les pages d'avant, gardées 10 min par le navigateur.
  const version = Date.now().toString(36);
  // Préchargement : accueil, contact et les deux fiches (le GLB reste hors cache).
  const precache = ['/', '/contact/', '/artisans/', ...pieces.map((p) => `/pieces/${p.slug}/`)].map(
    u,
  );
  const body = `const CACHE = 'mnbp-${version}';
const PRECACHE = ${JSON.stringify(precache)};
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(PRECACHE.map((x) => new Request(x, { cache: 'reload' })))).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  if (new URL(e.request.url).pathname.startsWith(${JSON.stringify(u('/admin'))})) return; // l'éditeur de textes ne passe jamais par le cache
  e.respondWith(caches.match(e.request).then((hit) => hit || fetch(e.request).then((res) => {
    if (res.ok && !new URL(e.request.url).pathname.endsWith('.glb')) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); }
    return res;
  }).catch(() => caches.match(${JSON.stringify(u('/'))}))));
});
`;
  return new Response(body, { headers: { 'Content-Type': 'application/javascript' } });
}
