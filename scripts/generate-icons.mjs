// Generates app icons (favicon, PWA, Apple touch icon) from the die logo used in the design.
// Run: node scripts/generate-icons.mjs
import { writeFile } from "node:fs/promises";
import sharp from "sharp";

const AMBER = "#F0A23B";
const DARK = "#16120E";

const pips = (coords, r) =>
  coords.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${DARK}"/>`).join("");

// Rounded tile with transparent corners: favicon and "any" PWA icons.
const rounded = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
<rect x="16" y="16" width="480" height="480" rx="112" fill="${AMBER}"/>
${pips([[176, 176], [256, 256], [336, 336]], 38)}
</svg>`;

// Full-bleed square: Apple touch icon (iOS rounds the corners itself).
const fullBleed = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
<rect width="512" height="512" fill="${AMBER}"/>
${pips([[170, 170], [256, 256], [342, 342]], 40)}
</svg>`;

// Full-bleed with pips inside the maskable safe zone (Android adaptive icons).
const maskable = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
<rect width="512" height="512" fill="${AMBER}"/>
${pips([[190, 190], [256, 256], [322, 322]], 32)}
</svg>`;

const png = (svg, size, file) => sharp(Buffer.from(svg)).resize(size, size).png().toFile(file);

await writeFile("src/app/icon.svg", rounded);
await png(fullBleed, 180, "src/app/apple-icon.png");
await png(rounded, 192, "public/icons/icon-192.png");
await png(rounded, 512, "public/icons/icon-512.png");
await png(maskable, 512, "public/icons/icon-maskable-512.png");
console.log("Icons generated.");
