// Draws the app icon, splash and notification artwork from one shape.
// Run from a folder where `sharp` is installed:  node make-brand-art.mjs <output folder>
import sharp from 'sharp';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';

const out = process.argv[2];
mkdirSync(out, { recursive: true });

// Four-pointed star with softly curved sides, centred on x,y
const star = (x, y, r, k = 0.17) => {
  const q = r * k;
  return `M${x} ${y - r}Q${x + q} ${y - q} ${x + r} ${y}Q${x + q} ${y + q} ${x} ${y + r}Q${x - q} ${y + q} ${x - r} ${y}Q${x - q} ${y - q} ${x} ${y - r}Z`;
};

// The mark lives in a 100 x 100 box
const mark = (fill) => `
  <g fill="${fill}" stroke="${fill}" stroke-width="4" stroke-linejoin="round">
    <path d="${star(45, 54, 39)}"/>
    <path d="${star(82, 19, 14)}"/>
  </g>
  <circle cx="83" cy="84" r="6" fill="${fill}"/>`;

const gradient = `<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
  <stop offset="0" stop-color="#0294a5"/><stop offset="1" stop-color="#7d7bf2"/></linearGradient></defs>`;

const svg = (size, body) =>
  Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">${gradient}${body}</svg>`);

// Places the mark in the middle of a square canvas, filling `share` of it
const placed = (size, share, fill) => {
  const scale = (size * share) / 100;
  const offset = (size - 100 * scale) / 2;
  return `<g transform="translate(${offset} ${offset}) scale(${scale})">${mark(fill)}</g>`;
};

// A userSpaceOnUse gradient keeps one sweep across all three shapes of the mark
const gradientMark = (size, share) => {
  const scale = (size * share) / 100;
  const offset = (size - 100 * scale) / 2;
  return `<defs><linearGradient id="m" gradientUnits="userSpaceOnUse" x1="8" y1="12" x2="92" y2="92">
    <stop offset="0" stop-color="#0294a5"/><stop offset="1" stop-color="#7d7bf2"/></linearGradient></defs>
    <g transform="translate(${offset} ${offset}) scale(${scale})">${mark('url(#m)')}</g>`;
};

const save = (name, size, body) => sharp(svg(size, body)).png({ compressionLevel: 9 }).toFile(join(out, name));
const full = (size) => `<rect width="${size}" height="${size}" fill="url(#g)"/>`;

await Promise.all([
  save('icon.png', 1024, full(1024) + placed(1024, 0.56, '#ffffff')),
  // Android crops adaptive icons to the middle 66 of 108 units, so the mark stays well inside
  save('icon-foreground.png', 1024, placed(1024, 0.4, '#ffffff')),
  save('icon-background.png', 1024, full(1024)),
  save('icon-monochrome.png', 1024, placed(1024, 0.4, '#ffffff')),
  save('splash.png', 1024, gradientMark(1024, 0.94)),
  save('notification.png', 96, placed(96, 0.86, '#ffffff')),
]);
