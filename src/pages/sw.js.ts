// Service worker généré au build : le nom du cache change à chaque déploiement,
// donc le cache est renouvelé quand une pièce est publiée (pas de minuterie).
import { pieces } from '../data/pieces';

export const prerender = true;

export function GET() {
  const version = Date.now().toString(36);
  // Préchargement partiel : accueil + une sélection, pas toutes les pièces 3D.
  const precache = ['/', '/galerie/', '/contact/', ...pieces.slice(0, 2).map((p) => `/pieces/${p.slug}/`)];
  const body = `const CACHE = 'mnbp-${version}';
const PRECACHE = ${JSON.stringify(precache)};
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(PRECACHE)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.match(e.request).then((hit) => hit || fetch(e.request).then((res) => {
    if (res.ok && !e.request.url.endsWith('.glb')) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); }
    return res;
  }).catch(() => caches.match('/'))));
});
`;
  return new Response(body, { headers: { 'Content-Type': 'application/javascript' } });
}
