import { cite } from '../../lib/typo/config';

/** Une police absente laisse au texte la largeur que lui donne la police de repli. */
export function estInstallee(famille: string) {
  const contexte = document.createElement('canvas').getContext('2d')!;
  const largeur = (police: string) => {
    contexte.font = `72px ${police}`;
    return contexte.measureText('mmMWlli0Og&').width;
  };
  return ['monospace', 'serif'].some(
    (repli) => largeur(`${cite(famille)}, ${repli}`) !== largeur(repli),
  );
}
