/**
 * EXEMPLE NON BRANCHÉ : fonction serveur de création de Checkout Session + webhook.
 * Hors de src/, donc ignorée par `astro build`. Voir docs/stripe-checkout.md.
 *
 * Handler au format Web standard (Request → Response) : fonctionne tel quel sur Cloudflare
 * Workers/Pages Functions, Vercel (runtime edge ou Node avec `export const POST`) et Netlify
 * Functions v2. Dépendance : `npm i stripe` (non installée dans ce dépôt).
 *
 * Variables d'environnement (serveur uniquement, jamais préfixées PUBLIC_) :
 *   STRIPE_SECRET_KEY        sk_test_… / sk_live_… (ou clé restreinte rk_…)
 *   STRIPE_WEBHOOK_SECRET    whsec_…
 *   SITE_URL                 https://istel-design.com (+ base path éventuel, sans / final)
 *   ALLOWED_ORIGIN           origine autorisée en CORS (souvent = SITE_URL sans chemin)
 *   SHIPPING_RATE_FR         shr_… (livraison offerte, France métropolitaine)
 *   SHIPPING_RATE_EU         shr_… (Europe)
 *   PREORDER_STRATEGY        closed (défaut) | payment | setup
 *   PREORDER_SHIP_DATE       ex. « 15 mars 2027 », obligatoire si PREORDER_STRATEGY=payment
 */
import Stripe from 'stripe';
import {
  catalog,
  findVariant,
  isCatalogSlug,
  FREE_SHIPPING_COUNTRIES,
  type CatalogItem,
} from '../src/data/catalog';

type Env = Record<string, string | undefined>;

// ---------------------------------------------------------------------------------------------
// Stock de l'édition. À brancher sur un stockage avec opérations atomiques (Upstash Redis INCRBY,
// Cloudflare D1/Durable Object, Postgres…). Les blobs/KV « eventually consistent » ne suffisent pas.
// ---------------------------------------------------------------------------------------------
export interface EditionStore {
  /** Exemplaires vendus + réservés par des sessions encore ouvertes. */
  committed(slug: string): Promise<number>;
  /** Réserve qty exemplaires pour une session (libérée à l'expiration). */
  hold(slug: string, sessionId: string, qty: number, expiresAt: number): Promise<void>;
  release(sessionId: string): Promise<void>;
  /** Transforme la réservation en vente et renvoie les numéros attribués (ex. [4, 5]). Idempotent par sessionId. */
  confirm(sessionId: string): Promise<number[]>;
}
declare const editionStore: EditionStore; // à fournir

const json = (body: unknown, status = 200, env: Env = {}) =>
  new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json',
      'Access-Control-Allow-Origin': env.ALLOWED_ORIGIN ?? '',
      'Access-Control-Allow-Headers': 'Content-Type, Idempotency-Key',
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
    },
  });

const stripeFor = (env: Env) =>
  new Stripe(env.STRIPE_SECRET_KEY!, {
    httpClient: Stripe.createFetchHttpClient(), // runtimes edge (pas de module http Node)
    // apiVersion : laisser celle épinglée par le SDK, ou fixer explicitement la version du compte.
  });

type Body = {
  slug?: string;
  quantity?: number;
  variant?: string | null;
  delivery?: 'shipping' | 'pickup';
  country?: string;
  email?: string;
  name?: string;
};

// ---------------------------------------------------------------------------------------------
// POST /create-checkout-session
// ---------------------------------------------------------------------------------------------
export async function createCheckoutSession(req: Request, env: Env): Promise<Response> {
  if (req.method === 'OPTIONS') return json(null, 204, env);
  if (req.method !== 'POST') return json({ error: 'Méthode non autorisée.' }, 405, env);

  const body = (await req.json().catch(() => ({}))) as Body;

  // 1. Revalidation serveur : on ne croit RIEN de ce qu'envoie le navigateur, surtout pas un prix.
  if (!body.slug || !isCatalogSlug(body.slug)) return json({ error: 'Pièce inconnue.' }, 400, env);
  const item: CatalogItem = catalog[body.slug];
  const quantity = Number(body.quantity ?? 1);
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > item.maxQuantity)
    return json({ error: 'Quantité invalide.' }, 400, env);
  const variant = item.variants.length ? findVariant(item, body.variant ?? null) : undefined;
  if (item.variants.length && !variant) return json({ error: 'Coloris invalide.' }, 400, env);
  const delivery = body.delivery === 'pickup' ? 'pickup' : 'shipping';
  const country = (body.country ?? 'FR').toUpperCase();
  if (delivery === 'shipping' && !item.shippingCountries.includes(country))
    return json({ error: 'Pays non desservi.' }, 400, env);
  const email =
    body.email && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(body.email) ? body.email : undefined;

  // 2. Stock de l'édition (vendus + sessions ouvertes).
  const committed = await editionStore.committed(item.slug);
  if (committed + quantity > item.edition)
    return json(
      { error: 'L’édition est complète. Écrivez-nous pour être prévenu d’une prochaine série.' },
      409,
      env,
    );

  const stripe = stripeFor(env);
  const site = env.SITE_URL!.replace(/\/$/, '');
  const metadata: Stripe.MetadataParam = {
    slug: item.slug,
    piece: `${item.kindLabel} ${item.name}`,
    coloris: variant?.name ?? '',
    edition: `${item.edition}`,
    quantite: `${quantity}`,
    livraison: delivery,
    nom: (body.name ?? '').slice(0, 200),
  };
  // Une session expire au plus tôt 30 min après sa création (et 24 h par défaut).
  // On garde une marge : 35 min de réservation de l'exemplaire.
  const expiresAt = Math.floor(Date.now() / 1000) + 35 * 60;

  // 3. Précommande : stratégie choisie par la marque.
  if (item.mode === 'preorder') {
    const strategy = env.PREORDER_STRATEGY ?? 'closed';
    if (strategy === 'closed')
      return json(
        {
          error:
            'La précommande n’est pas encore ouverte. Laissez-nous votre e-mail, nous vous prévenons.',
        },
        409,
        env,
      );
    if (strategy === 'setup') {
      // Enregistre la carte sans débit ; PaymentIntent off_session à l'expédition (voir la doc).
      const session = await stripe.checkout.sessions.create(
        {
          mode: 'setup',
          currency: item.currency, // requis en mode setup (sans allowed_payment_method_types)
          customer_creation: 'always', // pour rattacher le moyen de paiement à un Customer
          customer_email: email,
          locale: 'fr',
          client_reference_id: `${item.slug}-${variant?.id ?? 'standard'}`,
          metadata,
          setup_intent_data: {
            metadata,
            description: `Précommande ${item.name} ${variant?.name ?? ''}`.trim(),
          },
          custom_text: {
            submit: {
              message:
                'Aucun débit aujourd’hui. Votre carte sera débitée à l’expédition ; nous vous préviendrons avant.',
            },
          },
          success_url: `${site}/commande/merci?session_id={CHECKOUT_SESSION_ID}`,
          cancel_url: `${site}/commande/${item.slug}${variant ? `?coloris=${variant.id}` : ''}`,
          expires_at: expiresAt,
        },
        { idempotencyKey: idemKey(req) },
      );
      await editionStore.hold(item.slug, session.id, quantity, expiresAt);
      return json({ url: session.url }, 200, env);
    }
    if (strategy === 'payment' && !env.PREORDER_SHIP_DATE)
      return json({ error: 'Date d’expédition non définie.' }, 500, env);
    // strategy === 'payment' : on continue avec le flux normal, date d'expédition affichée.
  }

  // 4. Flux standard : paiement intégral, capture automatique.
  const priceId = variant?.stripePriceId ?? item.stripePriceId;
  const lineItem: Stripe.Checkout.SessionCreateParams.LineItem = priceId
    ? { price: priceId, quantity }
    : {
        quantity,
        price_data: {
          currency: item.currency,
          unit_amount: item.unitAmount,
          product_data: {
            name: `${item.kindLabel} ${item.name}${variant ? ` · ${variant.name}` : ''}`,
            metadata,
          },
        },
      };

  const free = FREE_SHIPPING_COUNTRIES.includes(country);
  const shippingParams: Partial<Stripe.Checkout.SessionCreateParams> =
    delivery === 'pickup'
      ? {} // remise à l'atelier : pas d'adresse, pas de frais
      : {
          // On restreint au pays choisi : la règle « offerte en France » reste vraie.
          shipping_address_collection: {
            allowed_countries: [
              country,
            ] as Stripe.Checkout.SessionCreateParams.ShippingAddressCollection.AllowedCountry[],
          },
          shipping_options: [
            { shipping_rate: free ? env.SHIPPING_RATE_FR! : env.SHIPPING_RATE_EU! },
          ],
          phone_number_collection: { enabled: true }, // utile au transporteur
        };

  const shipLine =
    item.mode === 'preorder'
      ? `Précommande : expédition au plus tard le ${env.PREORDER_SHIP_DATE}.`
      : `${item.leadTime}.`;

  const session = await stripe.checkout.sessions.create(
    {
      mode: 'payment',
      line_items: [lineItem],
      ...shippingParams,
      customer_creation: 'always',
      customer_email: email,
      locale: 'fr',
      submit_type: 'pay',
      client_reference_id: `${item.slug}-${variant?.id ?? 'standard'}`,
      metadata,
      payment_intent_data: {
        metadata,
        description: `${item.kindLabel} ${item.name}${variant ? ` ${variant.name}` : ''} ×${quantity}`,
      },
      custom_text: {
        submit: {
          message: `${shipLine} Édition numérotée de ${item.edition} : numéro attribué à l’expédition, certificat joint.`,
        },
        ...(delivery === 'shipping'
          ? {
              shipping_address: {
                message:
                  'Livraison en France et en Europe. Pour une remise à l’atelier, revenez à l’étape précédente.',
              },
            }
          : {}),
      },
      success_url: `${site}/commande/merci?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${site}/commande/${item.slug}${variant ? `?coloris=${variant.id}` : ''}`,
      expires_at: expiresAt,
    },
    { idempotencyKey: idemKey(req) },
  );

  await editionStore.hold(item.slug, session.id, quantity, expiresAt);
  return json({ url: session.url }, 200, env);
}

const idemKey = (req: Request) => {
  const k = req.headers.get('Idempotency-Key');
  return k && /^[\w-]{8,64}$/.test(k) ? `checkout-${k}` : undefined;
};

// ---------------------------------------------------------------------------------------------
// POST /stripe-webhook : checkout.session.completed / async_payment_succeeded / expired
// Le corps doit être lu BRUT (texte) pour vérifier la signature.
// ---------------------------------------------------------------------------------------------
export async function stripeWebhook(req: Request, env: Env): Promise<Response> {
  const stripe = stripeFor(env);
  const signature = req.headers.get('stripe-signature');
  if (!signature) return new Response('Signature manquante', { status: 400 });
  let event: Stripe.Event;
  try {
    event = await stripe.webhooks.constructEventAsync(
      await req.text(),
      signature,
      env.STRIPE_WEBHOOK_SECRET!,
      undefined,
      Stripe.createSubtleCryptoProvider(),
    );
  } catch {
    return new Response('Signature invalide', { status: 400 });
  }

  switch (event.type) {
    case 'checkout.session.completed':
    case 'checkout.session.async_payment_succeeded': {
      const session = event.data.object as Stripe.Checkout.Session;
      // Moyens de paiement différés (virement SEPA…) : completed arrive avec payment_status 'unpaid',
      // on attend alors async_payment_succeeded. En mode setup : 'no_payment_required'.
      if (session.payment_status === 'unpaid') break;
      const numbers = await editionStore.confirm(session.id); // idempotent : Stripe peut renvoyer l'événement
      const label = numbers.map((n) => String(n).padStart(2, '0')).join(', ');
      if (typeof session.payment_intent === 'string')
        await stripe.paymentIntents.update(session.payment_intent, {
          metadata: { exemplaires: label },
        });
      if (typeof session.setup_intent === 'string')
        await stripe.setupIntents.update(session.setup_intent, {
          metadata: { exemplaires: label },
        });
      // + e-mail à l'atelier (Michel / Armonie), réponse au client sous 48 h.
      break;
    }
    case 'checkout.session.expired':
    case 'checkout.session.async_payment_failed': {
      await editionStore.release((event.data.object as Stripe.Checkout.Session).id);
      break;
    }
  }
  return new Response('ok', { status: 200 });
}

// Exemples d'adaptateurs (décommenter selon l'hébergeur) :
// Cloudflare Pages Functions : export const onRequest = ({ request, env }) => createCheckoutSession(request, env);
// Vercel (app/api/…/route.ts) : export const POST = (req: Request) => createCheckoutSession(req, process.env);
// Netlify Functions v2       : export default (req: Request) => createCheckoutSession(req, process.env);
