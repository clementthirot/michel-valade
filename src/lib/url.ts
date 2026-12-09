// Préfixe un chemin interne avec le base path (ex. /michel-valade sur GitHub Pages).
// En local, BASE_URL vaut '/', donc les chemins restent inchangés.
const BASE = import.meta.env.BASE_URL.replace(/\/$/, '');
export const u = (path: string) => (path.startsWith('/') ? BASE + path : path);
