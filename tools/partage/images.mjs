// Images de partage (og:image) : un panneau clair avec le nom de la marque, une ou deux photos du catalogue.
// Mode d'emploi : README.md. Écrit public/partage/<nom>.jpg.
import { mkdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const publicDir = fileURLToPath(new URL('../../public/', import.meta.url));
const outputDir = `${publicDir}partage/`;

/** Photos : [nom dans public/photos, cadrage, taille si « cover » ne convient pas]. */
const cards = {
  accueil: {
    lines: ['Le métal et le cuir,', 'faits à la main en France'],
    photos: [['sac-chaise', '50% 12%']],
  },
  chaise: {
    lines: ['Acier poli miroir,', 'cuir tressé à la main'],
    photos: [['scene-chaise-trois-quarts', '50% 35%']],
  },
  sac: {
    lines: ['Veau pleine fleur,', 'cousu au point sellier'],
    photos: [['sac-anse-nouee', '50% 45%']],
  },
  artisans: {
    lines: ['Michel, le métal', 'Armonie, le cuir'],
    photos: [
      ['artisan-michel', '45% 50%'],
      ['artisan-harmonie', '30% 0%', 'auto 102%'], // écarte le filet noir en bas du portrait
    ],
  },
};

const dataUrl = (file, type) =>
  `data:${type};base64,${readFileSync(publicDir + file).toString('base64')}`;
const font = dataUrl('fonts/mona-sans-semi-condensed-latin.woff2', 'font/woff2');

const style = `
  @font-face { font-family: Mona; src: url(${font}); font-weight: 200 900; }
  * { margin: 0; box-sizing: border-box; }
  body { display: flex; width: 1200px; height: 630px; background: #edeae4; color: #141414; font-family: Mona; }
  .panel { display: flex; flex-direction: column; justify-content: space-between; width: 450px; padding: 52px; }
  .brand { font-size: 120px; font-weight: 500; letter-spacing: 0.01em; line-height: 1; }
  .lines { font-size: 31px; line-height: 1.3; }
  .photo { flex: 1; }
`;
const page = ({ lines, photos }) => `<!doctype html><style>${style}</style>
  <div class="panel"><p class="brand">Istel</p><p class="lines">${lines.join('<br>')}</p></div>
  ${photos
    .map(([name, position, size = 'cover']) => {
      const url = dataUrl(`photos/${name}-1600.webp`, 'image/webp');
      return `<div class="photo" style="background-image:url(${url});background-position:${position};background-size:${size}"></div>`;
    })
    .join('')}`;

mkdirSync(outputDir, { recursive: true });
const browser = await chromium.launch();
const tab = await browser.newPage({ viewport: { width: 1200, height: 630 } });
for (const [name, card] of Object.entries(cards)) {
  await tab.setContent(page(card), { waitUntil: 'load' });
  await tab.evaluate(() => document.fonts.ready);
  await tab.screenshot({ path: `${outputDir}${name}.jpg`, type: 'jpeg', quality: 86 });
}
await browser.close();
