// Catalogue de commande : source unique des montants, partagée par le front (affichage, validation)
// et par la fonction serveur (functions/create-checkout-session.ts), qui ne doit JAMAIS faire
// confiance à un prix envoyé par le navigateur.
// Volontairement autonome (aucun import de pieces.ts ni de import.meta.env) pour pouvoir être
// importé tel quel côté serveur. Source unique des prix, éditions et coloris :
// src/data/pieces.ts les lit ici, ne jamais les recopier ailleurs.

export type CatalogSlug = 'aplomb' | 'fermoir';
export type CheckoutMode = 'payment' | 'preorder';

export type CatalogVariant = {
  id: string;                    // identifiant stable (metadata Stripe, URL)
  name: string;                  // libellé affiché : « Rose poudré »
  swatch: string;                // pastille (hex)
  stripePriceId: string | null;  // un Price Stripe par coloris (à remplir)
};

export type CatalogItem = {
  slug: CatalogSlug;
  name: string;
  kindLabel: string;
  unitAmount: number;            // en centimes
  currency: 'eur';
  mode: CheckoutMode;            // 'payment' : commande ferme ; 'preorder' : liste de précommande
  maxQuantity: number;
  edition: number;               // taille de l'édition numérotée
  variants: CatalogVariant[];    // vide = pièce sans coloris
  stripePriceId: string | null;  // Price unique quand il n'y a pas de variantes (à remplir)
  shippingCountries: string[];   // ISO 3166-1 alpha-2
  leadTime: string;
  legalNote: string;
};

// France + 26 autres États membres de l'UE (Stripe : shipping_address_collection.allowed_countries).
// Monaco, Suisse, Royaume-Uni, Norvège : à confirmer (douane, TVA).
export const EU_COUNTRIES = [
  'FR', 'AT', 'BE', 'BG', 'CY', 'CZ', 'DE', 'DK', 'EE', 'ES', 'FI', 'GR', 'HR', 'HU',
  'IE', 'IT', 'LT', 'LU', 'LV', 'MT', 'NL', 'PL', 'PT', 'RO', 'SE', 'SI', 'SK',
] as const;

// Livraison offerte en France métropolitaine ; ailleurs, calculée par Stripe (shipping_options).
export const FREE_SHIPPING_COUNTRIES = ['FR'];

export const catalog: Record<CatalogSlug, CatalogItem> = {
  aplomb: {
    slug: 'aplomb',
    name: 'Chaise à lanières',
    kindLabel: 'Chaise',
    unitAmount: 25000,
    currency: 'eur',
    mode: 'payment',
    maxQuantity: 2,
    edition: 12,
    variants: [],
    stripePriceId: null,
    shippingCountries: [...EU_COUNTRIES],
    leadTime: 'Réalisée à la commande en 6 à 8 semaines',
    legalNote: 'Pièce réalisée à la commande. Droit de rétractation de 14 jours à réception, conditions détaillées dans les CGV.',
  },
  fermoir: {
    slug: 'fermoir',
    name: 'Sac à arc',
    kindLabel: 'Sac',
    unitAmount: 60000,
    currency: 'eur',
    mode: 'preorder',
    maxQuantity: 1,
    edition: 8,
    variants: [
      { id: 'lavande', name: 'Lavande', swatch: '#b9addb', stripePriceId: null },
      { id: 'rose-poudre', name: 'Rose poudré', swatch: '#ecc6c2', stripePriceId: null },
      { id: 'sauge', name: 'Sauge', swatch: '#b9cdb5', stripePriceId: null },
      { id: 'bleu-brume', name: 'Bleu brume', swatch: '#bcd2e8', stripePriceId: null },
      { id: 'sable', name: 'Sable', swatch: '#e6d5b9', stripePriceId: null },
    ],
    stripePriceId: null,
    shippingCountries: [...EU_COUNTRIES],
    leadTime: 'En préparation : date d’expédition annoncée à l’ouverture de la précommande',
    legalNote: 'Inscription sans engagement ni débit. Le prix et la date d’expédition vous seront confirmés avant tout paiement.',
  },
};

export const catalogSlugs = Object.keys(catalog) as CatalogSlug[];
export const isCatalogSlug = (s: string): s is CatalogSlug => s in catalog;

export type Delivery = 'shipping' | 'pickup';

/** Ligne de commande telle qu'envoyée au fournisseur de paiement (jamais de prix côté client). */
export type OrderLine = {
  slug: CatalogSlug;
  quantity: number;
  variant: string | null;        // CatalogVariant.id
};

/** Normalise une saisie libre (« Rose poudré », « rose-poudre », « poudre ») vers un id de coloris. */
const fold = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
export function findVariant(item: CatalogItem, input: string | null | undefined): CatalogVariant | undefined {
  if (!input) return undefined;
  const k = fold(input);
  return item.variants.find((v) => v.id === k || fold(v.name) === k) ?? item.variants.find((v) => v.id.split('-').includes(k));
}

export type OrderTotals = {
  subtotal: number;              // centimes
  shipping: number | null;       // 0 = offerte ; null = calculée à l'étape suivante (Stripe)
  total: number;                 // hors livraison quand shipping est null
  currency: 'eur';
};

export function computeTotals(line: OrderLine, opts: { delivery: Delivery; country: string }): OrderTotals {
  const item = catalog[line.slug];
  const subtotal = item.unitAmount * line.quantity;
  const shipping = opts.delivery === 'pickup' || FREE_SHIPPING_COUNTRIES.includes(opts.country) ? 0 : null;
  return { subtotal, shipping, total: subtotal + (shipping ?? 0), currency: item.currency };
}

// Formatage des montants : voir src/lib/format.ts (réexporté ici pour les imports existants).
export { formatAmount } from '../lib/format';
