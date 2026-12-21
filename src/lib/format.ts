// Formatage partagé par les pages, les scripts et la fonction serveur de paiement.
// Module pur : aucun import.meta, aucun DOM (il doit rester importable côté serveur).

/** 3 → « 03 » (numéros d'édition, compteurs). */
export const pad = (n: number) => String(n).padStart(2, '0');

/** Montant en centimes → « 250 € » / « 12,50 € » (espaces insécables, pas d'espace fine). */
export const formatAmount = (cents: number) =>
  new Intl.NumberFormat('fr-FR', {
    style: 'currency',
    currency: 'EUR',
    maximumFractionDigits: cents % 100 ? 2 : 0,
  })
    .format(cents / 100)
    .replace(/ /g, ' ');
