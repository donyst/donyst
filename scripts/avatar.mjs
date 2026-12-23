#!/usr/bin/env node
// Turns the GitHub avatar into the pixel portrait in data/avatar.json.
// Run by hand after changing the avatar, then adjust `avatarCrop` if needed:
//   npm run avatar            (or: npm run avatar -- path/to/photo.jpg)
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import sharp from "sharp";

const ROOT = join(import.meta.dirname, "..");
const { login, avatarCrop: c } = JSON.parse(readFileSync(join(ROOT, "profile.config.json"), "utf8"));
const N = 60;
const LEVELS = 7;

let input = process.argv[2];
if (!input) {
  const res = await fetch(`https://avatars.githubusercontent.com/${login}?size=460`);
  if (!res.ok) throw new Error(`avatar download: HTTP ${res.status}`);
  input = Buffer.from(await res.arrayBuffer());
}
const photo = await sharp(input).resize(460, 460).png().toBuffer();
const px = await sharp(photo).extract({ left: c.left, top: c.top, width: c.size, height: c.size })
  .resize(N, N, { kernel: "lanczos3" }).greyscale().normalise({ lower: 3, upper: 96 }).sharpen({ sigma: 1.1, m1: 1.5, m2: 3 }).raw().toBuffer();

const rows = Array.from({ length: N }, (_, y) =>
  Array.from({ length: N }, (_, x) => Math.min(LEVELS - 1, Math.floor((px[y * N + x] / 256) * LEVELS))).join(""));
writeFileSync(join(ROOT, "data", "avatar.json"), JSON.stringify(rows, null, 1) + "\n");
console.log(`wrote data/avatar.json (${N}x${N})`);
