// Point d'entrée unique de GSAP : les plugins sont enregistrés une seule fois ici.
// Importer gsap, ScrollTrigger et SplitText depuis ce module, jamais directement depuis 'gsap/…'.
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';

gsap.registerPlugin(ScrollTrigger, SplitText);

export { gsap, ScrollTrigger, SplitText };
