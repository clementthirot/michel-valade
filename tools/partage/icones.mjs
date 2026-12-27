// Icônes du site, toutes tirées de public/favicon.svg. Mode d'emploi : README.md.
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const publicDir = fileURLToPath(new URL('../../public/', import.meta.url));
const TILE = '#16140f';

const icon = (size) =>
  sharp(`${publicDir}favicon.svg`, { density: (72 * size) / 64 })
    .resize(size, size)
    .png();

/** Android rogne l'icône en rond : le monogramme est réduit pour rester dans la zone sûre. */
async function maskableIcon(size) {
  const inner = Math.round(size * 0.74);
  return sharp({ create: { width: size, height: size, channels: 3, background: TILE } })
    .composite([{ input: await icon(inner).toBuffer() }])
    .png();
}

/** Fichier .ico : un en-tête, une fiche de 16 octets par taille, puis les PNG. */
async function icoFile(sizes) {
  const images = await Promise.all(sizes.map((size) => icon(size).toBuffer()));
  const header = Buffer.alloc(6 + 16 * sizes.length);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(sizes.length, 4);
  let offset = header.length;
  sizes.forEach((size, i) => {
    const entry = 6 + 16 * i;
    header.writeUInt8(size, entry);
    header.writeUInt8(size, entry + 1);
    header.writeUInt16LE(1, entry + 4);
    header.writeUInt16LE(32, entry + 6);
    header.writeUInt32LE(images[i].length, entry + 8);
    header.writeUInt32LE(offset, entry + 12);
    offset += images[i].length;
  });
  return Buffer.concat([header, ...images]);
}

mkdirSync(`${publicDir}icones`, { recursive: true });
writeFileSync(`${publicDir}favicon.ico`, await icoFile([16, 32, 48]));
await icon(180).toFile(`${publicDir}icones/apple-touch-icon.png`);
await icon(192).toFile(`${publicDir}icones/icone-192.png`);
await icon(512).toFile(`${publicDir}icones/icone-512.png`);
await (await maskableIcon(512)).toFile(`${publicDir}icones/icone-512-ronde.png`);
