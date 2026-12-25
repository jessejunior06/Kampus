// Draws the app icons from the "ST." monogram (src/lib/brand/monogram.mjs).
// Run from the repo root after changing the monogram: node scripts/make-icons.mjs
import { readFile, writeFile } from "node:fs/promises";
import { ImageResponse } from "next/og.js";
import sharp from "sharp";
import { FONT_NAME, FONT_PATH, INK, PAPER, monogram } from "../src/lib/brand/monogram.mjs";

const font = await readFile(FONT_PATH);
const fonts = [{ name: FONT_NAME, data: font, weight: 800, style: "normal" }];

async function png(size, options = {}) {
  const res = new ImageResponse(monogram({ size, ...options }), { width: size, height: size, fonts });
  return Buffer.from(await res.arrayBuffer());
}

// Android's adaptive icon crops to a circle about 66% wide, so the letters shrink to fit.
const ANDROID_SCALE = 0.72;

// iOS rejects icons with transparency: flatten onto paper.
await writeFile("mobile/assets/icon.png", await sharp(await png(1024)).flatten({ background: PAPER }).png().toBuffer());
await writeFile("mobile/assets/android-icon-foreground.png", await png(512, { scale: ANDROID_SCALE, background: null }));
await writeFile("mobile/assets/android-icon-background.png",
  await sharp({ create: { width: 512, height: 512, channels: 4, background: PAPER } }).png().toBuffer());
await writeFile("mobile/assets/android-icon-monochrome.png",
  await png(432, { scale: ANDROID_SCALE, background: null, ink: INK, dot: INK }));
await writeFile("mobile/assets/favicon.png", await png(48, { scale: 1.15 }));

// The website's favicon.ico: 16, 32 and 48 pixel PNGs inside one ICO file.
const sizes = [16, 32, 48];
const images = await Promise.all(sizes.map((s) => png(s, { scale: 1.15 })));
const header = Buffer.alloc(6 + 16 * sizes.length);
header.writeUInt16LE(0, 0);
header.writeUInt16LE(1, 2);
header.writeUInt16LE(sizes.length, 4);
let offset = header.length;
sizes.forEach((s, i) => {
  const at = 6 + 16 * i;
  header.writeUInt8(s, at);
  header.writeUInt8(s, at + 1);
  header.writeUInt16LE(1, at + 4);
  header.writeUInt16LE(32, at + 6);
  header.writeUInt32LE(images[i].length, at + 8);
  header.writeUInt32LE(offset, at + 12);
  offset += images[i].length;
});
await writeFile("src/app/favicon.ico", Buffer.concat([header, ...images]));
console.log("Icons written.");
