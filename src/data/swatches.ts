// Nuancier de la page des artisans : les cuirs de Brunette Paris et les finitions de Metal Nature.

type LeatherSwatch = {
  name: string;
  description: string;
  colour: string;
  /** grenu : pleine fleur ; fort : taurillon grainé ; lisse : veau box. */
  grain: 'grenu' | 'fort' | 'lisse';
};

export const leatherSwatches: LeatherSwatch[] = [
  { name: 'Noir', description: 'Veau pleine fleur · végétal', colour: '#1f1b19', grain: 'grenu' },
  { name: 'Cognac', description: 'Veau pleine fleur · végétal', colour: '#8a5230', grain: 'grenu' },
  { name: 'Fauve', description: 'Taurillon grainé · végétal', colour: '#a67a4e', grain: 'fort' },
  { name: 'Ébène', description: 'Veau box · minéral', colour: '#231c1a', grain: 'lisse' },
  {
    name: 'Naturel',
    description: 'Veau pleine fleur · non teint',
    colour: '#dcc29c',
    grain: 'grenu',
  },
];

type MetalSwatch = { name: string; description: string; background: string };

const BRUSH_MARKS =
  'repeating-linear-gradient(0deg, rgba(255,255,255,.08) 0 1px, transparent 1px 3px)';

export const metalSwatches: MetalSwatch[] = [
  {
    name: 'Brut ciré',
    description: 'Acier · calamine, cire',
    background: 'linear-gradient(120deg, #3b3936, #6d6a65 45%, #34322f)',
  },
  {
    name: 'Brossé',
    description: 'Acier · brossé main',
    background: `${BRUSH_MARKS}, linear-gradient(110deg, #7d8287, #d4d7da 45%, #8a8f94)`,
  },
  {
    name: 'Bruni',
    description: 'Acier · brunissage',
    background: 'linear-gradient(120deg, #15171c, #3a4150 50%, #121318)',
  },
  {
    name: 'Sablé',
    description: 'Acier · microbillage',
    background: 'linear-gradient(120deg, #8e9195, #a9acaf)',
  },
  {
    name: 'Laiton patiné',
    description: 'Laiton · patine main',
    background: 'linear-gradient(120deg, #7a6236, #c9a86a 50%, #8a6e3c)',
  },
];
