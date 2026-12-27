// Préfixe un chemin interne avec le base path (ex. /michel-valade sur GitHub Pages).
// En local, BASE_URL vaut '/', donc les chemins restent inchangés.
const BASE = import.meta.env.BASE_URL.replace(/\/$/, '');
export const u = (path: string) => (path.startsWith('/') ? BASE + path : path);

/** Adresse complète (https://…) d'un chemin déjà passé par `u()` : partages, données pour les moteurs. */
export const absolute = (path: string) => new URL(path, import.meta.env.SITE).href;

/** Lien vers le formulaire de contact, pré-rempli (motif, pièce). */
export type ContactMotif = 'rendez-vous' | 'devis' | 'question';
export const contactHref = (motif: ContactMotif, piece?: string) =>
  u(`/contact?motif=${motif}${piece ? `&piece=${piece}` : ''}`);

/** Page de commande d'une pièce, coloris déjà choisi. */
export const orderHref = (slug: string, colour?: string) =>
  u(`/commande/${slug}`) + (colour ? `?coloris=${encodeURIComponent(colour)}` : '');
