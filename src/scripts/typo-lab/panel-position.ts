// Place du panneau : coin bas droit par défaut, puis là où on l'a laissé, toujours dans l'écran.
import { clamp } from '../../lib/math';
import { enregistrer } from './apply';
import { champ, hote } from './panel-dom';
import { etat } from './state';

const MARGE = 8;
const PAS_CLAVIER = 24;

export function placerPanneau() {
  if (!etat.pos) return;
  const { width, height } = hote.getBoundingClientRect();
  const gauche = clamp(etat.pos[0], MARGE, Math.max(MARGE, innerWidth - width - MARGE));
  const haut = clamp(etat.pos[1], MARGE, Math.max(MARGE, innerHeight - height - MARGE));
  Object.assign(hote.style, {
    left: `${gauche}px`,
    top: `${haut}px`,
    right: 'auto',
    bottom: 'auto',
  });
}

/** Déplacement à la souris, au doigt ou aux flèches du clavier, par la poignée. */
export function rendreDeplacable() {
  const poignee = champ('poignee');
  poignee.onpointerdown = (event) => {
    const { left, top } = hote.getBoundingClientRect();
    const decalage = { x: event.clientX - left, y: event.clientY - top };
    poignee.setPointerCapture(event.pointerId);
    poignee.onpointermove = ({ clientX, clientY }) =>
      deplacer(clientX - decalage.x, clientY - decalage.y);
    poignee.onpointerup = poignee.onpointercancel = () => {
      poignee.onpointermove = null;
      enregistrer();
    };
  };
  poignee.onkeydown = (event) => {
    const directions: Record<string, [number, number]> = {
      ArrowLeft: [-1, 0],
      ArrowRight: [1, 0],
      ArrowUp: [0, -1],
      ArrowDown: [0, 1],
    };
    const direction = directions[event.key];
    if (!direction) return;
    event.preventDefault();
    const { left, top } = hote.getBoundingClientRect();
    deplacer(left + direction[0] * PAS_CLAVIER, top + direction[1] * PAS_CLAVIER);
    enregistrer();
  };
  addEventListener('resize', placerPanneau);
}

function deplacer(gauche: number, haut: number) {
  etat.pos = [gauche, haut];
  placerPanneau();
}
