// Le formulaire de commande (pages/commande/[slug].astro) : récapitulatif tenu à jour, puis envoi au paiement.
import {
  catalog,
  computeTotals,
  findVariant,
  type CatalogSlug,
  type Delivery,
} from '../../data/catalog';
import { CheckoutError, startCheckout, type Order } from '../../lib/checkout';
import { formatAmount } from '../../lib/format';
import { clamp } from '../../lib/math';
import { query, queryAll } from '../dom';

const form = query<HTMLFormElement>('#order-form');
const slug = form.dataset.slug as CatalogSlug;
const item = catalog[slug];
const inForm = <T extends Element = HTMLElement>(selector: string) => query<T>(selector, form);

const errorMessage = inForm('[data-error]');
const pendingMessage = inForm('[data-status]');
const submitButton = inForm<HTMLButtonElement>('button[type="submit"]');

export function initOrderForm() {
  selectColourFromUrl();
  for (const button of queryAll<HTMLButtonElement>('[data-qty]', form))
    button.addEventListener('click', () => {
      const input = inForm<HTMLInputElement>('input[name="quantity"]');
      const quantity = Number(input.value) + Number(button.dataset.qty);
      input.value = String(clamp(quantity, 1, item.maxQuantity));
      updateSummary();
    });
  inForm<HTMLInputElement>('input[name="quantity"]').addEventListener(
    'change',
    keepQuantityInRange,
  );
  form.addEventListener('input', (event) => {
    clearError(event.target as HTMLElement);
    updateSummary();
  });
  form.addEventListener('change', updateSummary);
  form.addEventListener('submit', submitOrder);
  addEventListener('pageshow', updateSummary); // le bouton Précédent rétablit les champs après coup
  updateSummary();
}

function keepQuantityInRange({ target }: Event) {
  const input = target as HTMLInputElement;
  input.value = String(clamp(Math.round(Number(input.value)) || 1, 1, item.maxQuantity));
}

/** ?coloris=Sauge (ou sauge, rose-poudre, poudre…) */
function selectColourFromUrl() {
  const variant = findVariant(item, new URLSearchParams(location.search).get('coloris'));
  if (variant)
    inForm<HTMLInputElement>(`input[name="variant"][value="${variant.id}"]`).checked = true;
}

function readOrder(): Order {
  const data = new FormData(form);
  const field = (name: string) => (data.get(name) as string | null) ?? '';
  return {
    line: {
      slug,
      quantity: Number(field('quantity') || 1),
      variant: field('variant') || null,
    },
    delivery: (field('delivery') || 'shipping') as Delivery,
    country: field('country') || 'FR',
    email: field('email'),
    name: field('name'),
  };
}

function updateSummary() {
  const order = readOrder();
  const pickup = order.delivery === 'pickup';
  const quantity = clamp(Math.round(order.line.quantity) || 1, 1, item.maxQuantity);
  const { subtotal, shipping, total } = computeTotals({ ...order.line, quantity }, order);

  inForm('[data-country]').hidden = pickup;
  inForm<HTMLSelectElement>('select[name="country"]').disabled = pickup;

  const colour = item.variants.find(({ id }) => id === order.line.variant)?.name;
  if (colour) inForm('[data-variant-label]').textContent = colour;
  const line = `${quantity > 1 ? `${quantity} × ` : ''}${formatAmount(item.unitAmount)}`;
  setAmount('line', colour ? `${line} · ${colour}` : line);
  setAmount('subtotal', formatAmount(subtotal));
  setAmount('shipping', shippingLabel(pickup, shipping));
  setAmount('total', formatAmount(total) + (shipping === null ? ' + livraison' : ''));
}

function setAmount(row: 'line' | 'subtotal' | 'shipping' | 'total', text: string) {
  inForm(`[data-r="${row}"]`).textContent = text;
}

function shippingLabel(pickup: boolean, shipping: number | null) {
  if (pickup) return 'À l’atelier, offerte';
  return shipping === 0 ? 'Offerte' : 'Calculée à l’étape suivante';
}

async function submitOrder(event: SubmitEvent) {
  event.preventDefault();
  errorMessage.hidden = true;
  for (const field of queryAll('[aria-invalid]', form)) field.removeAttribute('aria-invalid');
  const order = readOrder();
  setPending(true);
  try {
    await startCheckout(order);
  } catch (error) {
    setPending(false);
    if (error instanceof CheckoutError) showError(error.message, error.field);
    else
      showError('Une erreur est survenue. Réessayez, ou écrivez-nous : nous répondons sous 48 h.');
  }
}

function setPending(pending: boolean) {
  submitButton.disabled = pending;
  pendingMessage.hidden = !pending;
}

function showError(message: string, fieldName?: string) {
  errorMessage.textContent = message;
  errorMessage.hidden = false;
  const field = fieldName && form.querySelector<HTMLElement>(`[name="${fieldName}"]`);
  if (!field) {
    submitButton.before(errorMessage);
    return;
  }
  // le message sous son champ, les deux au milieu de l'écran : l'en-tête fixe cacherait un champ calé en haut
  (field.closest('.field, .qty') ?? field).append(errorMessage);
  field.setAttribute('aria-invalid', 'true');
  field.focus({ preventScroll: true });
  field.scrollIntoView({ block: 'center' });
}

function clearError(field: HTMLElement) {
  if (!field.hasAttribute('aria-invalid')) return;
  field.removeAttribute('aria-invalid');
  errorMessage.hidden = true;
}
