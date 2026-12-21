// Couche d'abstraction du paiement. Aucune clé ici : le site est statique.
//
//  - demoProvider (par défaut) : aucun appel réseau, aucun débit. La commande est gardée dans
//    sessionStorage et l'on redirige vers /commande/merci?demo=1&ref=…
//  - stripeProvider : POST JSON vers PUBLIC_CHECKOUT_ENDPOINT, une fonction serveur qui crée la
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

export type CheckoutSession = { url: string };

export interface CheckoutProvider {
  readonly id: 'demo' | 'stripe';
  createSession(order: Order): Promise<CheckoutSession>;
}

export class CheckoutError extends Error {
  constructor(
    message: string,
    public field?: 'variant' | 'quantity' | 'country' | 'email' | 'name' | 'slug',
  ) {
    super(message);
  }
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** Validation côté client. La fonction serveur refait ces contrôles : ne jamais s'y fier seule. */
export function validateOrder(order: Order): Order {
  const { line } = order;
  if (!isCatalogSlug(line.slug)) throw new CheckoutError('Pièce inconnue.', 'slug');
  const item = catalog[line.slug];
  const q = Number(line.quantity);
  if (!Number.isInteger(q) || q < 1 || q > item.maxQuantity)
    throw new CheckoutError(
      item.maxQuantity === 1
        ? 'Une pièce par commande.'
        : `De 1 à ${item.maxQuantity} pièces par commande.`,
      'quantity',
    );
  let variant: string | null = null;
  if (item.variants.length) {
    const v = findVariant(item, line.variant);
    if (!v) throw new CheckoutError('Choisissez un coloris.', 'variant');
    variant = v.id;
  }
  if (order.delivery === 'shipping' && !item.shippingCountries.includes(order.country))
    throw new CheckoutError(
      'Nous livrons en France et dans l’Union européenne. Pour un autre pays, écrivez-nous.',
      'country',
    );
  const email = order.email.trim();
  const name = order.name.trim();
  const contactRequired = item.mode === 'preorder';
  if ((contactRequired || email) && !EMAIL_RE.test(email))
    throw new CheckoutError('Indiquez une adresse e-mail valide.', 'email');
  if (contactRequired && name.length < 2) throw new CheckoutError('Indiquez votre nom.', 'name');
  return { ...order, line: { slug: line.slug, quantity: q, variant }, email, name };
}

/** Commande démo, lue par /commande/merci. */
export type DemoOrderRecord = {
  ref: string;
  slug: CatalogSlug;
  mode: 'payment' | 'preorder';
  piece: string;
  variant: string | null; // libellé
  quantity: number;
  totals: OrderTotals;
  delivery: Delivery;
  country: string;
  email: string;
  name: string;
  createdAt: string;
};
export const DEMO_STORAGE_KEY = 'mnbp:checkout-demo';

const makeRef = (slug: CatalogSlug) => {
  const rand = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `${slug === 'aplomb' ? 'APL' : 'FER'}-${Date.now().toString(36).toUpperCase().slice(-5)}${rand}`;
};

export const demoProvider: CheckoutProvider = {
  id: 'demo',
  async createSession(raw) {
    const order = validateOrder(raw);
    const item = catalog[order.line.slug];
    const ref = makeRef(item.slug);
    const record: DemoOrderRecord = {
      ref,
      slug: item.slug,
      mode: item.mode,
      piece: item.name,
      variant: item.variants.find((v) => v.id === order.line.variant)?.name ?? null,
      quantity: order.line.quantity,
      totals: computeTotals(order.line, order),
      delivery: order.delivery,
      country: order.country,
      email: order.email,
      name: order.name,
      createdAt: new Date().toISOString(),
    };
    try {
      sessionStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(record));
    } catch {
      /* navigation privée : la page merci affiche un texte générique */
    }
    return { url: u(`/commande/merci?demo=1&ref=${encodeURIComponent(ref)}`) };
  },
};

export const stripeProvider: CheckoutProvider = {
  id: 'stripe',
  async createSession(raw) {
    const order = validateOrder(raw);
    const endpoint = import.meta.env.PUBLIC_CHECKOUT_ENDPOINT;
    if (!endpoint)
      throw new CheckoutError(
        'Le paiement en ligne n’est pas encore ouvert. Écrivez-nous, nous vous répondons sous 48 h.',
      );
    // On n'envoie que des identifiants : le serveur relit prix, Price IDs et stock.
    const res = await fetch(endpoint, {
      method: 'POST',
      // Une clé par tentative : un double clic ou un réseau capricieux ne crée pas deux sessions.
      headers: { 'Content-Type': 'application/json', 'Idempotency-Key': crypto.randomUUID() },
      body: JSON.stringify({
        slug: order.line.slug,
        quantity: order.line.quantity,
        variant: order.line.variant,
        delivery: order.delivery,
        country: order.country,
        email: order.email || undefined,
        name: order.name || undefined,
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || typeof data.url !== 'string')
      throw new CheckoutError(
        data.error || 'Le paiement n’a pas pu être ouvert. Réessayez dans un instant.',
      );
    return { url: data.url };
  },
};

export const providerId: 'demo' | 'stripe' =
  import.meta.env.PUBLIC_CHECKOUT_PROVIDER === 'stripe' ? 'stripe' : 'demo';
export const provider: CheckoutProvider = providerId === 'stripe' ? stripeProvider : demoProvider;

/** Crée la session puis quitte la page (Stripe hébergé, ou page merci en démo). */
export async function startCheckout(order: Order, p: CheckoutProvider = provider) {
  const { url } = await p.createSession(order);
  window.location.assign(url);
}

export function readDemoOrder(ref?: string | null): DemoOrderRecord | null {
  try {
    const rec = JSON.parse(
      sessionStorage.getItem(DEMO_STORAGE_KEY) || 'null',
    ) as DemoOrderRecord | null;
    if (!rec || (ref && rec.ref !== ref)) return null;
    return rec;
  } catch {
    return null;
  }
}
