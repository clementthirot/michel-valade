# Parcours de commande et intégration Stripe Checkout

État : **mode démonstration** (aucune clé, aucun appel réseau, aucun débit). Ce document décrit ce qui
existe, et ce qu'il faut brancher pour encaisser réellement avec Stripe Checkout (page hébergée).

Vérifié sur la référence API Stripe « Create a Checkout Session » (version `2026-11-18.endive`) le 7 décembre 2026.

## 1. Architecture

```
Fiche pièce ──► /commande/<slug>[?coloris=…] ──► lib/checkout.ts ──► provider
                       (Astro statique)              │
                                                      ├─ demo   : sessionStorage → /commande/merci?demo=1&ref=…
                                                      └─ stripe : POST PUBLIC_CHECKOUT_ENDPOINT
                                                                    │  (fonction serveur, clé secrète)
                                                                    ▼
                                                     stripe.checkout.sessions.create → { url }
                                                                    │
                                     window.location ◄──────────────┘
                                          │
                              checkout.stripe.com (page hébergée)
                                          │
                     success_url ─► /commande/merci?session_id={CHECKOUT_SESSION_ID}
                     cancel_url  ─► /commande/<slug>?coloris=…
                     webhook     ─► /stripe-webhook (décompte de l'édition, numéro d'exemplaire)
```

| Fichier | Rôle |
| --- | --- |
| `src/data/catalog.ts` | Catalogue commande (montants en centimes, coloris, Price IDs, pays, délai, mention). Autonome, importable côté serveur. `src/data/pieces.ts` y lit les prix. |
| `src/lib/checkout.ts` | `startCheckout()` : validation client, puis `openDemoCheckout` ou `openStripeCheckout`. |
| `src/pages/commande/[slug].astro` | Page de commande (aplomb, fermoir) ; formulaire : `src/scripts/order/form.ts`. |
| `src/pages/commande/merci.astro` | Confirmation (lit la commande démo dans `sessionStorage`). |
| `functions/create-checkout-session.ts` | Exemple de fonction serveur + webhook, **non branché**, hors build Astro. |

Règles :

- Le navigateur n'envoie **que des identifiants** (`slug`, `variant`, `quantity`, `delivery`, `country`, `email`, `name`). Le serveur relit le prix dans le catalogue ou utilise un Price Stripe. Jamais de montant venant du client.
- `redirectToCheckout()` de Stripe.js est déprécié : on redirige simplement vers `session.url` renvoyée par l'API (`ui_mode` par défaut : `hosted_page`). Stripe.js n'est pas nécessaire.
- Pas de panier mixte en V1 : une session = une pièce (chaise et sac n'ont ni le même délai ni le même mode).

### Lier la fiche à la commande

```astro
<a class="btn" href={u(`/commande/${piece.slug}`)}>Commander — 250 €</a>
<a class="btn" href={u(`/commande/fermoir?coloris=${encodeURIComponent(coloris)}`)}>Rejoindre la précommande</a>
```

`?coloris=` accepte le libellé (`Sauge`, `Rose%20poudré`), l'identifiant (`rose-poudre`) ou un mot (`poudre`).

## 2. Variables d'environnement

Côté site (publiques, lues au build par Vite, préfixe `PUBLIC_`) :

| Variable | Valeurs | Défaut |
| --- | --- | --- |
| `PUBLIC_CHECKOUT_PROVIDER` | `demo` \| `stripe` | `demo` |
| `PUBLIC_CHECKOUT_ENDPOINT` | URL de la fonction, ex. `https://istel-design.com/api/create-checkout-session` | — |

Côté fonction serveur (secrètes, **jamais** `PUBLIC_`) : `STRIPE_SECRET_KEY` (idéalement une clé restreinte : Checkout Sessions en écriture, PaymentIntents/SetupIntents en écriture), `STRIPE_WEBHOOK_SECRET`, `SITE_URL` (avec le base path éventuel), `ALLOWED_ORIGIN`, `SHIPPING_RATE_FR`, `SHIPPING_RATE_EU`, `PREORDER_STRATEGY` (`closed` | `payment` | `setup`), `PREORDER_SHIP_DATE`.

Le site étant statique (GitHub Pages), la fonction vit chez un hébergeur de fonctions (Cloudflare, Netlify, Vercel) ; d'où le CORS (`ALLOWED_ORIGIN`, en-têtes `Content-Type` et `Idempotency-Key`).

## 3. Préparer le compte Stripe

1. Produits : « Chaise Aplomb » (un Price 250,00 EUR) et « Sac Fermoir » (un Price 600,00 EUR **par coloris**, pour la logistique). Reporter les `price_…` dans `stripePriceId` du catalogue. Sans Price, la fonction utilise `price_data` (montant du catalogue).
2. Shipping Rates : `Offerte — France métropolitaine` (0 €) et `Europe` (montant à définir, caisse bois pour la chaise). Reporter les `shr_…`.
3. Moyens de paiement gérés depuis le Dashboard (cartes, Apple Pay, Google Pay, Link… s'activent sans code).
4. Webhook vers `/stripe-webhook` avec les événements `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `checkout.session.async_payment_failed`, `checkout.session.expired`.
5. Branding (logo, couleurs ivoire/encre), CGV et politique de confidentialité dans les réglages publics.

## 4. Fonction serveur : création de la Checkout Session

Code complet : `functions/create-checkout-session.ts` (handler Web standard `Request → Response`). Extrait :

```ts
import Stripe from 'stripe';
import { catalog, findVariant, isCatalogSlug, FREE_SHIPPING_COUNTRIES } from '../src/data/catalog';

const stripe = new Stripe(env.STRIPE_SECRET_KEY, { httpClient: Stripe.createFetchHttpClient() });

// … revalidation : slug, quantité (≤ maxQuantity), coloris, pays ∈ shippingCountries, stock de l'édition
const priceId = variant?.stripePriceId ?? item.stripePriceId;
const session = await stripe.checkout.sessions.create(
  {
    mode: 'payment',
    line_items: [
      priceId
        ? { price: priceId, quantity }
        : { quantity, price_data: { currency: 'eur', unit_amount: item.unitAmount,
            product_data: { name: `${item.kindLabel} ${item.name}`, metadata } } },
    ],
    // livraison (absent si remise à l'atelier)
    shipping_address_collection: { allowed_countries: [country] },
    shipping_options: [{ shipping_rate: FREE_SHIPPING_COUNTRIES.includes(country) ? env.SHIPPING_RATE_FR : env.SHIPPING_RATE_EU }],
    phone_number_collection: { enabled: true },
    customer_creation: 'always',
    customer_email: email,                     // préremplissage facultatif
    locale: 'fr',
    submit_type: 'pay',
    client_reference_id: `${item.slug}-${variant?.id ?? 'standard'}`,
    metadata: { slug, piece, coloris, edition: '12', quantite, livraison },
    payment_intent_data: { metadata, description },
    custom_text: {
      submit: { message: 'Réalisée à la commande en 6 à 8 semaines. Édition numérotée de 12 : numéro attribué à l’expédition, certificat joint.' },
    },
    success_url: `${site}/commande/merci?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${site}/commande/${slug}`,
    expires_at: Math.floor(Date.now() / 1000) + 35 * 60,
  },
  { idempotencyKey: `checkout-${req.headers.get('Idempotency-Key')}` },
);
return Response.json({ url: session.url });
```

Points de vigilance :

- **Idempotence** : le front envoie un `Idempotency-Key` (UUID par tentative) que la fonction transmet à Stripe. Un double clic ne crée pas deux sessions.
- **`expires_at`** : entre 30 minutes et 24 heures après la création (24 h par défaut). On fixe ~35 min pour ne pas bloquer un exemplaire trop longtemps.
- **Pays** : on restreint `allowed_countries` au pays choisi sur le site, ce qui garde vraie la règle « offerte en France métropolitaine » (les DROM ont leurs propres codes ISO et ne sont pas dans la liste). Liste actuelle : France + 26 pays de l'UE. Suisse, Royaume-Uni, Monaco : à confirmer (douane, TVA).
- **`custom_text`** : 1 200 caractères maximum par message (`submit`, `shipping_address`, `after_submit`, `terms_of_service_acceptance`).
- **Protection de l'endpoint** : Stripe recommande de valider côté serveur et de limiter la création répétée de sessions (rate limit par IP, Turnstile/hCaptcha si abus).
- **TVA** : `automatic_tax: { enabled: true }` si Stripe Tax est activé (à décider avec le comptable). Les prix affichés sont TTC.
- **Facture** : `invoice_creation: { enabled: true }` pour une facture PDF après paiement (optionnel, payant).

## 5. Webhook : décompte de l'édition et numéro d'exemplaire

La page `success_url` n'est **pas** une preuve de paiement (l'utilisateur peut fermer l'onglet). Seul le webhook fait foi.

- `checkout.session.completed` : si `payment_status` vaut `paid` (ou `no_payment_required` en mode setup), on confirme la réservation, on attribue les numéros d'exemplaire suivants (ex. `04`, `05`) et on les écrit dans `payment_intent.metadata.exemplaires`. Si `payment_status` vaut `unpaid` (virement SEPA, etc.), on attend `checkout.session.async_payment_succeeded`.
- `checkout.session.expired` et `checkout.session.async_payment_failed` : on libère la réservation.
- Le traitement doit être **idempotent** (Stripe peut renvoyer un événement) : `confirm(session.id)` ne doit attribuer des numéros qu'une fois.
- Vérifier la signature sur le **corps brut** : `stripe.webhooks.constructEventAsync(rawBody, signature, secret, undefined, Stripe.createSubtleCryptoProvider())`.
- Stock : il faut un stockage avec opérations atomiques (Upstash Redis `INCRBY`, Cloudflare D1 ou Durable Object, Postgres). Les KV à cohérence éventuelle ne protègent pas de la survente. Quand l'édition est complète, la fonction répond 409 et la fiche peut afficher « Édition complète — être prévenu d'une prochaine série ».
- Pour afficher le stock restant (« 7/12 ») sur le site statique : un petit endpoint `GET /edition/<slug>` ou un rebuild déclenché par le webhook.

## 6. Précommande du sac Fermoir

Le sac n'est pas prêt : le site ne dit jamais « disponible ». En démo, « Rejoindre la précommande » est une **inscription sur liste** (nom, e-mail, coloris), sans débit. Côté serveur, `PREORDER_STRATEGY=closed` (défaut) renvoie 409 tant que la marque n'a pas tranché. Options :

1. **`payment` : paiement intégral à la commande** (recommandé dès qu'une date ferme existe). `mode: 'payment'`, date d'expédition affichée sur la fiche, la page de commande et dans `custom_text.submit` (« Précommande : expédition au plus tard le … »). Le plus simple, sans échec de paiement ultérieur. CGV : rétractation 14 jours et remboursement en cas de retard (à faire valider par un juriste).
2. **`setup` : empreinte sans débit**. `mode: 'setup'` + `currency: 'eur'` + `customer_creation: 'always'` ; Checkout enregistre la carte (SetupIntent). À l'expédition, PaymentIntent `off_session: true, confirm: true` sur le moyen de paiement enregistré. Risques : la banque peut exiger une nouvelle authentification SCA (prévoir un e-mail avec lien de paiement), et le stockage de carte implique une information RGPD claire. Variante : acompte en `mode: 'payment'` avec `payment_intent_data.setup_future_usage: 'off_session'`, solde à l'expédition.
3. **Exclu : capture manuelle** (`payment_intent_data.capture_method: 'manual'`). Une autorisation carte en ligne expire en général au bout de 7 jours (moins chez certains réseaux pour les paiements initiés par le marchand). Au-delà, elle tombe et le paiement passe en `canceled`. Incompatible avec une pièce expédiée dans plusieurs semaines ; l'autorisation étendue n'est ouverte qu'à certains cas éligibles.

Avec un Price par coloris (ou `metadata.coloris`), la logistique lit directement la variante dans le Dashboard.

## 7. Page de retour

- Démo : `/commande/merci?demo=1&ref=APL-…` relit `sessionStorage` (référence, pièce, coloris, total).
- Stripe : `/commande/merci?session_id=cs_…`. La page affiche un message générique. Pour un récapitulatif exact, ajouter un endpoint `GET /checkout-session?id=…` qui appelle `stripe.checkout.sessions.retrieve(id)` et ne renvoie que les champs utiles (statut, pièce, coloris, montant), sans données personnelles complètes.

## 8. Mise en production (check-list)

- [ ] Prix, édition, délais confirmés par la marque ; catalogue et `pieces.ts` alignés.
- [ ] Price IDs et Shipping Rates créés (test puis live), reportés dans le catalogue et l'environnement.
- [ ] Fonction déployée, CORS restreint, rate limit, stockage atomique de l'édition.
- [ ] Webhook configuré et testé (`stripe listen --forward-to …`, `stripe trigger checkout.session.completed`).
- [ ] CGV (rétractation, précommande, réparation, livraison Europe), mentions légales, politique de confidentialité.
- [ ] `PUBLIC_CHECKOUT_PROVIDER=stripe` et `PUBLIC_CHECKOUT_ENDPOINT` au build ; retirer la mention « mode démonstration ».
- [ ] Test de bout en bout en mode test : carte 3DS, abandon (cancel_url), expiration (libération du stock).
