// Point d'entrée unique de GSAP : les plugins sont enregistrés une seule fois ici.
// Importer gsap, ScrollTrigger et SplitText depuis ce module, jamais directement depuis 'gsap/…'.
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';
gsap.registerPlugin(ScrollTrigger, SplitText);

/** Courbes du site (la même que --ease en CSS pour 'out'). */
export const EASE = { out: 'expo.out', inOut: 'expo.inOut', soft: 'power2.inOut' } as const;

export { gsap, ScrollTrigger, SplitText };
