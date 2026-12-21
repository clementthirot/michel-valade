// Couche d'abstraction du paiement. Aucune clé ici : le site est statique.
//
//  - openDemoCheckout (par défaut) : aucun appel réseau, aucun débit. La commande est gardée dans
//    sessionStorage et l'on redirige vers /commande/merci?demo=1&ref=…
//  - openStripeCheckout : POST JSON vers PUBLIC_CHECKOUT_ENDPOINT, une fonction serveur qui crée la
//    Checkout Session (voir functions/create-checkout-session.ts et docs/stripe-checkout.md)
//    et renvoie { url } ; on redirige alors vers la page Stripe hébergée.
//
// Sélection : PUBLIC_CHECKOUT_PROVIDER = 'demo' | 'stripe' (défaut 'demo').
//
// Précommande du sac Fermoir (mode 'preorder')
//  - En démo : simple inscription sur la liste de précommande, aucun débit.
//  - Avec Stripe, deux options viables (décision à prendre par la marque) :
//      1. Paiement intégral (Checkout mode 'payment') dès qu'une date d'expédition ferme est connue,
//         affichée sur la fiche et dans Checkout (custom_text). Le plus simple et le plus lisible.
//      2. Empreinte de carte sans débit (Checkout mode 'setup'), puis PaymentIntent off_session à
//         l'expédition. Prévoir l'échec SCA (nouvelle authentification par lien e-mail) et le RGPD.
//    À exclure : l'autorisation avec capture manuelle (payment_intent_data.capture_method = 'manual').
//    Une autorisation carte expire en général au bout de 7 jours (moins pour certains réseaux),
//    bien avant l'expédition d'une pièce faite à la commande ; le paiement passe alors en 'canceled'.

import {
  catalog,
  computeTotals,
  findVariant,
  isCatalogSlug,
  type CatalogItem,
  type CatalogSlug,
  type Delivery,
  type OrderLine,
  type OrderTotals,
} from '../data/catalog';
import { u } from './url';

export type Order = {
  line: OrderLine;
  delivery: Delivery;
  country: string; // ISO alpha-2 (ignoré si remise à l'atelier, mais conservé)
  email: string;
  name: string;
};

/** Ouvre le paiement et renvoie l'adresse où envoyer le client. */
type CheckoutProvider = (order: Order) => Promise<string>;

export class CheckoutError extends Error {
  constructor(
    message: string,
    public field?: 'variant' | 'quantity' | 'country' | 'email' | 'name' | 'slug',
  ) {
    super(message);
  }
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** Validation côté client. La fonction serveur refait ces contrôles : ne jamais s'y fier seule. */
function validateOrder(order: Order): Order {
  const { slug, quantity } = order.line;
  if (!isCatalogSlug(slug)) throw new CheckoutError('Pièce inconnue.', 'slug');
  const item = catalog[slug];
  const variant = findVariant(item, order.line.variant)?.id ?? null;
  const email = order.email.trim();
  const name = order.name.trim();
  const contactRequired = item.mode === 'preorder';

  if (!Number.isInteger(quantity) || quantity < 1 || quantity > item.maxQuantity)
    throw new CheckoutError(
      item.maxQuantity === 1
        ? 'Une pièce par commande.'
        : `De 1 à ${item.maxQuantity} pièces par commande.`,
      'quantity',
    );
  if (item.variants.length && !variant)
    throw new CheckoutError('Choisissez un coloris.', 'variant');
  if (order.delivery === 'shipping' && !item.shippingCountries.includes(order.country))
    throw new CheckoutError(
      'Nous livrons en France et dans l’Union européenne. Pour un autre pays, écrivez-nous.',
      'country',
    );
  if ((contactRequired || email) && !EMAIL_PATTERN.test(email))
    throw new CheckoutError('Indiquez une adresse e-mail valide.', 'email');
  if (contactRequired && name.length < 2) throw new CheckoutError('Indiquez votre nom.', 'name');
  return { ...order, line: { slug, quantity, variant }, email, name };
}

/** Commande démo, lue par /commande/merci. */
export type DemoOrderRecord = {
  ref: string;
  mode: CatalogItem['mode'];
  piece: string;
  variant: string | null; // libellé
  quantity: number;
  totals: OrderTotals;
  delivery: Delivery;
};
const DEMO_STORAGE_KEY = 'mnbp:checkout-demo';

const openDemoCheckout: CheckoutProvider = async ({ line, delivery, country }) => {
  const item = catalog[line.slug];
  const record: DemoOrderRecord = {
    ref: createReference(line.slug),
    mode: item.mode,
    piece: item.name,
    variant: item.variants.find(({ id }) => id === line.variant)?.name ?? null,
    quantity: line.quantity,
    totals: computeTotals(line, { delivery, country }),
    delivery,
  };
  try {
    sessionStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(record));
  } catch {
    /* navigation privée : la page merci affiche un texte générique */
  }
  return u(`/commande/merci?demo=1&ref=${encodeURIComponent(record.ref)}`);
};

function createReference(slug: CatalogSlug) {
  const prefix = slug === 'aplomb' ? 'APL' : 'FER';
  const time = Date.now().toString(36).slice(-5);
  const random = Math.random().toString(36).slice(2, 6);
  return `${prefix}-${time}${random}`.toUpperCase();
}

const openStripeCheckout: CheckoutProvider = async ({ line, delivery, country, email, name }) => {
  const endpoint = import.meta.env.PUBLIC_CHECKOUT_ENDPOINT;
  if (!endpoint)
    throw new CheckoutError(
      'Le paiement en ligne n’est pas encore ouvert. Écrivez-nous, nous vous répondons sous 48 h.',
    );
  const response = await fetch(endpoint, {
    method: 'POST',
    // Une clé par tentative : un double clic ou un réseau capricieux ne crée pas deux sessions.
    headers: { 'Content-Type': 'application/json', 'Idempotency-Key': crypto.randomUUID() },
    // On n'envoie que des identifiants : le serveur relit prix, Price IDs et stock.
    body: JSON.stringify({
      ...line,
      delivery,
      country,
      email: email || undefined,
      name: name || undefined,
    }),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok || typeof data.url !== 'string')
    throw new CheckoutError(
      data.error || 'Le paiement n’a pas pu être ouvert. Réessayez dans un instant.',
    );
  return data.url;
};

const openCheckout =
  import.meta.env.PUBLIC_CHECKOUT_PROVIDER === 'stripe' ? openStripeCheckout : openDemoCheckout;

/** Ouvre le paiement puis quitte la page (Stripe hébergé, ou page merci en démo). */
export async function startCheckout(order: Order) {
  location.assign(await openCheckout(validateOrder(order)));
}

export function readDemoOrder(ref: string | null): DemoOrderRecord | null {
  try {
    const record: DemoOrderRecord | null = JSON.parse(
      sessionStorage.getItem(DEMO_STORAGE_KEY) || 'null',
    );
    return record && (!ref || record.ref === ref) ? record : null;
  } catch {
    return null;
  }
}
