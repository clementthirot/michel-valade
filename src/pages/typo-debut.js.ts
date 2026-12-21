// Amorce du labo typo (?typo), chargée par Base.astro seulement quand le labo est actif.
import { instrumenter, debutLabo } from '../lib/typo';

export const prerender = true;
export const GET = () =>
  new Response(`(${debutLabo.toString()})(${instrumenter.toString()});\n`, {
    headers: { 'Content-Type': 'application/javascript' },
  });
