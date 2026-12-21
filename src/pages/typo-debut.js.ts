// Amorce du labo typo (?typo), chargée par Base.astro seulement quand le labo est actif.
import { instrumenter } from '../lib/typo/instrument';
import { amorcerLabo } from '../lib/typo/lab-boot';

export const prerender = true;
export const GET = () =>
  new Response(`(${amorcerLabo.toString()})(${instrumenter.toString()});\n`, {
    headers: { 'Content-Type': 'application/javascript' },
  });
