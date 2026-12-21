// Textes éditables (src/textes/*.json, modifiés depuis /admin) : mise en forme minimale.
//   *mot*              → italique
//   [mot](/contact)    → lien (chemin du site ou https://)
//   retour à la ligne  → <br>
// Les espaces insécables avant « : ; ! ? » et autour des guillemets sont posées toutes seules.
import { u } from './url';
const echappe = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** Texte simple (titres d'onglet, attributs) : espaces insécables seulement. */
export const net = (s = '') => s.replace(/ ([:;!?»])/g, '\u00a0$1').replace(/« /g, '«\u00a0');

/** HTML à poser avec set:html. */
export const riche = (s = '') =>
  // insécables avant l'échappement : après, le « ; » des entités serait pris pour de la ponctuation
  echappe(net(s.trim()))
    .replace(
      /\[([^\]]+)\]\((\/[^)\s]*|https?:\/\/[^)\s]+)\)/g,
      (_, t, h) => `<a class="link" href="${u(h)}">${t}</a>`,
    )
    .replace(/\*([^*\n]+)\*/g, '<em>$1</em>')
    .replace(/\r?\n/g, '<br />');
