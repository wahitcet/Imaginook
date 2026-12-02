// Usage: in an empty folder run `npm i @resvg/resvg-js@2`, copy this file there and run `node make-icons.js`.
// It writes the PNGs straight into assets/.
// Builds the Imaginook app icons from the default creature drawing (exported from /dev-gallery).
const fs = require('fs');
const path = require('path');
const { Resvg } = require('@resvg/resvg-js');

const OUT = 'C:/projects/Imaginook/assets';

// Creature drawing in its own coordinate space (body centered near x=100, y=111).
const creature = `
<ellipse cx="100" cy="188" rx="62" ry="7" fill="#2B2D42" fill-opacity="0.12"/>
<ellipse cx="38" cy="140" rx="15" ry="9" fill="#7B5CFF" stroke="#2B2D42" stroke-width="3" transform="rotate(-30 38 140)"/>
<g transform="translate(200 0) scale(-1 1)"><ellipse cx="38" cy="140" rx="15" ry="9" fill="#7B5CFF" stroke="#2B2D42" stroke-width="3" transform="rotate(-30 38 140)"/></g>
<g stroke="#2B2D42" stroke-width="3" stroke-linejoin="round">
  <path d="M80 76 Q68 44 58 32 Q82 46 94 72 Z" fill="#FFE066"/>
  <path d="M120 76 Q132 44 142 32 Q118 46 106 72 Z" fill="#FFE066"/>
</g>
<g fill="#7B5CFF" stroke="#2B2D42" stroke-width="3"><ellipse cx="76" cy="180" rx="16" ry="9"/><ellipse cx="124" cy="180" rx="16" ry="9"/></g>
<path d="M38 120 A62 58 0 1 0 162 120 A62 58 0 1 0 38 120 Z" fill="#7B5CFF"/>
<g clip-path="url(#body)">
  <ellipse cx="100" cy="167" rx="34" ry="21" fill="#FFE066" fill-opacity="0.9"/>
  <ellipse cx="72" cy="86" rx="26" ry="16" fill="#FFFFFF" fill-opacity="0.28" transform="rotate(-25 72 86)"/>
</g>
<path d="M38 120 A62 58 0 1 0 162 120 A62 58 0 1 0 38 120 Z" fill="none" stroke="#2B2D42" stroke-width="4" stroke-linejoin="round"/>
<circle cx="66" cy="134" r="7" fill="#FF8FA3" fill-opacity="0.55"/>
<circle cx="134" cy="134" r="7" fill="#FF8FA3" fill-opacity="0.55"/>
<circle cx="78" cy="105" r="14" fill="#FFFFFF" stroke="#2B2D42" stroke-width="3"/>
<circle cx="80" cy="105" r="6" fill="#2B2D42"/>
<circle cx="82.1" cy="102.9" r="1.8" fill="#FFFFFF"/>
<circle cx="122" cy="105" r="14" fill="#FFFFFF" stroke="#2B2D42" stroke-width="3"/>
<circle cx="124" cy="105" r="6" fill="#2B2D42"/>
<circle cx="126.1" cy="102.9" r="1.8" fill="#FFFFFF"/>
<path d="M82 140 Q100 158 118 140" stroke="#2B2D42" stroke-width="4" fill="none" stroke-linecap="round"/>`;

const defs = `<defs>
  <clipPath id="body"><path d="M38 120 A62 58 0 1 0 162 120 A62 58 0 1 0 38 120 Z"/></clipPath>
  <radialGradient id="bg" cx="50%" cy="42%" r="70%">
    <stop offset="0" stop-color="#FFF3C4"/>
    <stop offset="0.55" stop-color="#FFD66B"/>
    <stop offset="1" stop-color="#FFB547"/>
  </radialGradient>
</defs>`;

function star(cx, cy, r, color) {
  const pts = [];
  for (let i = 0; i < 10; i++) {
    const rad = i % 2 === 0 ? r : r * 0.45;
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    pts.push(`${(cx + rad * Math.cos(a)).toFixed(1)} ${(cy + rad * Math.sin(a)).toFixed(1)}`);
  }
  return `<path d="M${pts.join(' L')} Z" fill="${color}"/>`;
}

// Background: warm sunny glow with a few sparkles (kept near the corners, away from the creature).
const background = (size) => `
<rect width="${size}" height="${size}" fill="url(#bg)"/>
${star(size * 0.18, size * 0.2, size * 0.045, '#FFFFFF')}
${star(size * 0.84, size * 0.26, size * 0.03, '#FFFFFF')}
${star(size * 0.8, size * 0.82, size * 0.04, '#FFFFFF')}
${star(size * 0.15, size * 0.78, size * 0.025, '#FFFFFF')}
<circle cx="${size * 0.3}" cy="${size * 0.1}" r="${size * 0.012}" fill="#FFFFFF" fill-opacity="0.8"/>
<circle cx="${size * 0.9}" cy="${size * 0.55}" r="${size * 0.01}" fill="#FFFFFF" fill-opacity="0.8"/>`;

// Places the creature so its drawing box (x 20..180, y 28..196) fills `span` of the canvas.
function placed(size, span, inner = creature) {
  const k = (size * span) / 168;
  const tx = size / 2 - 100 * k;
  const ty = size / 2 - 112 * k;
  return `<g transform="matrix(${k} 0 0 ${k} ${tx} ${ty})">${inner}</g>`;
}

function render(file, size, body) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">${defs}${body}</svg>`;
  const png = new Resvg(svg, { fitTo: { mode: 'width', value: size } }).render().asPng();
  fs.writeFileSync(path.join(OUT, file), png);
  console.log(file, png.length, 'bytes');
}

// Full icon (Play Store listing, older launchers, web).
render('icon.png', 1024, background(1024) + placed(1024, 0.74));
// Android adaptive icon: the launcher crops to a circle/squircle inside the middle 66%.
render('android-icon-background.png', 1024, background(1024));
render('android-icon-foreground.png', 1024, placed(1024, 0.52));
// Monochrome (Android 13 themed icons): only the shape matters.
const silhouette = creature
  .replace(/<ellipse cx="100" cy="188"[^>]*\/>/, '')
  .replace(/fill="#[0-9A-Fa-f]{6}"/g, 'fill="#000000"')
  .replace(/stroke="#[0-9A-Fa-f]{6}"/g, 'stroke="#000000"')
  .replace(/fill-opacity="[0-9.]+"/g, '');
// Eyes and smile are cut out of the silhouette, so the themed icon still has a face.
const face = `<circle cx="78" cy="105" r="12" fill="#000"/><circle cx="122" cy="105" r="12" fill="#000"/>
<path d="M82 140 Q100 158 118 140" stroke="#000" stroke-width="7" fill="none" stroke-linecap="round"/>`;
const monoDefs = `<mask id="face" maskUnits="userSpaceOnUse" x="-100" y="-100" width="400" height="400">
  <rect x="-100" y="-100" width="400" height="400" fill="#fff"/>${face}<circle cx="80" cy="105" r="5" fill="#fff"/><circle cx="124" cy="105" r="5" fill="#fff"/></mask>`;
render('android-icon-monochrome.png', 1024, monoDefs + placed(1024, 0.52, `<g mask="url(#face)">${silhouette}</g>`));
render('splash-icon.png', 1024, placed(1024, 0.8));
render('favicon.png', 48, background(48) + placed(48, 0.8));
