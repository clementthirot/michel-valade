// Point d'entrée unique de GSAP : les plugins sont enregistrés une seule fois ici.
// Importer gsap, ScrollTrigger et splitText depuis ce module, jamais directement depuis 'gsap/…'.
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';

gsap.registerPlugin(ScrollTrigger, SplitText);

/** SplitText, qui remplace les espaces insécables par des espaces simples : on les remet avant la ponctuation. */
export const splitText = (target: HTMLElement, options: SplitText.Vars) =>
  SplitText.create(target, {
    prepareText: (text) => text.replace(/ (?=[:;!?»])/g, '\u00a0').replace(/« /g, '«\u00a0'),
    ...options,
  });

export { gsap, ScrollTrigger };
