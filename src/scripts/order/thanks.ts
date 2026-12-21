// Page de remerciement (pages/commande/merci.astro) : détaille la commande passée en mode démonstration.
import { readDemoOrder, type DemoOrderRecord } from '../../lib/checkout';
import { formatAmount } from '../../lib/format';
import { query } from '../dom';

const NEXT_STEPS = {
  preorder: [
    'Nous vous prévenons par e-mail dès l’ouverture de la précommande.',
    'Le prix et la date d’expédition vous sont confirmés avant tout paiement.',
    'Votre sac sera fabriqué à la main, à la commande, dans nos ateliers.',
  ],
  payment: [
    'Votre chaise est fabriquée à l’atelier en 6 à 8 semaines.',
    'Nous vous écrivons sous 48 heures pour confirmer la livraison ou la remise en main propre à l’atelier.',
    'Une lanière à remplacer, un poli à reprendre : nous reprenons la chaise à l’atelier.',
  ],
};

/** Sans commande démo (vrai paiement, navigation privée), la page garde son texte générique. */
export function initThanks() {
  const params = new URLSearchParams(location.search);
  const order = params.get('demo') === '1' ? readDemoOrder(params.get('ref')) : null;
  if (!order) return;
  if (order.mode === 'preorder') writePreorderHeading(order);
  else writeOrderHeading(order);
  fillSummary(order);
  listNextSteps(NEXT_STEPS[order.mode]);
  query('[data-demo]').hidden = false;
}

const setText = (selector: string, text: string) => (query(selector).textContent = text);
const lowerFirst = (text: string) => text.charAt(0).toLowerCase() + text.slice(1);

function writePreorderHeading({ piece, variant }: DemoOrderRecord) {
  const colour = variant ? `, coloris ${variant},` : '';
  setText('[data-eyebrow]', 'Précommande · Confirmation');
  setText('[data-title]', 'Votre place est réservée.');
  setText(
    '[data-lead]',
    `Votre inscription à la précommande du ${lowerFirst(piece)}${colour} est enregistrée. Aucun débit n’a été effectué.`,
  );
}

function writeOrderHeading({ piece }: DemoOrderRecord) {
  setText('[data-eyebrow]', 'Commande · Confirmation');
  setText('[data-title]', 'Votre commande est enregistrée.');
  setText(
    '[data-lead]',
    `Merci. Votre ${lowerFirst(piece)} entre en réalisation à l’atelier. Nous vous répondons sous 48 heures.`,
  );
}

function fillSummary(order: DemoOrderRecord) {
  const { shipping, total } = order.totals;
  setText('[data-f="ref"]', order.ref);
  setText('[data-f="piece"]', order.piece);
  fillOptionalRow('variant', order.variant);
  fillOptionalRow('quantity', order.quantity > 1 ? String(order.quantity) : null);
  setText('[data-f="delivery"]', deliveryLabel(order));
  setText('[data-f="totalLabel"]', order.mode === 'preorder' ? 'Total à l’ouverture' : 'Total');
  setText('[data-f="total"]', formatAmount(total) + (shipping === null ? ' + livraison' : ''));
  query('[data-recap]').hidden = false;
}

function fillOptionalRow(name: string, value: string | null) {
  if (value) setText(`[data-f="${name}"]`, value);
  else query(`[data-row="${name}"]`).hidden = true;
}

function deliveryLabel({ delivery, totals }: DemoOrderRecord) {
  if (delivery === 'pickup') return 'Remise en main propre à l’atelier';
  return totals.shipping === 0 ? 'Offerte' : 'Calculée au paiement';
}

function listNextSteps(steps: string[]) {
  const list = query('[data-next]');
  steps.forEach((step, index) => {
    const entry = document.createElement('li');
    entry.innerHTML = `<span class="n">0${index + 1}</span>`;
    entry.append(step);
    list.append(entry);
  });
  list.hidden = false;
}
