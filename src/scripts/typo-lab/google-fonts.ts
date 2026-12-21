// Essai d'une police Google Fonts.
import { choisir } from './apply';
import { dire } from './panel-dom';
import { etat } from './state';

const GRAISSES = [100, 200, 300, 400, 500, 600, 700, 800, 900];

export async function essayerGoogle(saisie: string) {
  const famille = saisie.trim().replace(/\s+/g, ' ');
  if (!famille) return;
  if (!etat.google[famille]) {
    dire(`Chargement de ${famille}…`);
    const css = await telechargerCss(famille);
    if (!css) return;
    etat.google[famille] = resumerCss(css);
  }
  choisir({ type: 'google', famille });
}

/** L'ancienne API accepte une liste large de graisses et ne renvoie que celles qui existent. */
async function telechargerCss(famille: string) {
  const styles = [...GRAISSES, ...GRAISSES.map((graisse) => `${graisse}i`)].join(',');
  try {
    const reponse = await fetch(
      `https://fonts.googleapis.com/css?family=${encodeURIComponent(famille)}:${styles}&display=swap`,
    );
    if (reponse.ok) return await reponse.text();
    dire(
      `« ${famille} » est introuvable sur Google Fonts. Vérifiez l'orthographe et les majuscules.`,
    );
  } catch {
    dire(
      'Google Fonts ne répond pas, ou ne connaît pas ce nom. Vérifiez l’orthographe et la connexion.',
    );
  }
}

/** Ne garde que l'alphabet latin, et relève ce que la police propose. */
function resumerCss(css: string) {
  const blocs = css.match(/(\/\*[^*]*\*\/\s*)?@font-face\s*{[^}]*}/g) ?? [];
  const latins = blocs.filter((bloc) => /\/\* latin(-ext)? \*\//.test(bloc));
  const gardes = latins.length ? latins : blocs;
  const graisses = gardes.map((bloc) => Number(/font-weight:\s*(\d+)/.exec(bloc)?.[1] ?? 400));
  return {
    css: gardes.join('\n').replace(/\s*\n\s*/g, ''),
    graisses: [...new Set(graisses)].sort((a, b) => a - b),
    italique: gardes.some((bloc) => /font-style:\s*italic/.test(bloc)),
  };
}
