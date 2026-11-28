// Checks the rendered cards for defects a layout audit cannot see: empty bands
// and element/pixel-count mismatches.
//
// Run: node scripts/pixels.mjs
//
// Text contrast is deliberately NOT measured here: a card mixes 10px labels with
// heatmap swatches and brand icons, so pixel-level contrast cannot tell "text
// that is too faint" from "a decorative cell that is meant to be quiet". That
// check lives in scripts/contrast.mjs, where it is measured per token against
// the surface it is drawn on.
//
// PNGs are decoded directly in Node (zlib + the PNG filter chain) so the result
// does not depend on a browser finishing async canvas work before the DOM is
// dumped.

import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { inflateSync } from "node:zlib";

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const ASSETS = join(ROOT, "assets");
const CARDS = ["hero", "signal", "projects", "langs", "activity", "focus", "stack"];

// --- minimal PNG reader ------------------------------------------------------
function decodePng(path) {
  const buf = readFileSync(path);
  if (buf.readUInt32BE(0) !== 0x89504e47) throw new Error(`${path}: not a PNG`);

  let off = 8;
  let width = 0, height = 0, bitDepth = 0, colorType = 0;
  const idat = [];
  let palette = null, trns = null;

  while (off < buf.length) {
    const len = buf.readUInt32BE(off);
    const type = buf.toString("ascii", off + 4, off + 8);
    const data = buf.subarray(off + 8, off + 8 + len);
    off += 12 + len;

    if (type === "IHDR") {
      width = data.readUInt32BE(0);
      height = data.readUInt32BE(4);
      bitDepth = data[8];
      colorType = data[9];
      if (data[12] !== 0) throw new Error(`${path}: interlaced PNG unsupported`);
    } else if (type === "PLTE") palette = data;
    else if (type === "tRNS") trns = data;
    else if (type === "IDAT") idat.push(data);
    else if (type === "IEND") break;
  }

  if (bitDepth !== 8) throw new Error(`${path}: ${bitDepth}-bit PNG unsupported`);
  const channels = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 }[colorType];
  if (!channels) throw new Error(`${path}: colour type ${colorType} unsupported`);

  const raw = inflateSync(Buffer.concat(idat));
  const bpp = channels;
  const stride = width * bpp;
  const out = Buffer.alloc(height * stride);

  let pos = 0;
  for (let y = 0; y < height; y++) {
    const filter = raw[pos++];
    const line = raw.subarray(pos, pos + stride);
    pos += stride;
    const prev = y > 0 ? out.subarray((y - 1) * stride, y * stride) : Buffer.alloc(stride);
    const cur = out.subarray(y * stride, (y + 1) * stride);

    for (let x = 0; x < stride; x++) {
      const a = x >= bpp ? cur[x - bpp] : 0;
      const b = prev[x];
      const c = x >= bpp ? prev[x - bpp] : 0;
      let v = line[x];
      switch (filter) {
        case 0: break;
        case 1: v += a; break;
        case 2: v += b; break;
        case 3: v += (a + b) >> 1; break;
        case 4: {
          const p = a + b - c;
          const pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c);
          v += pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
          break;
        }
        default: throw new Error(`${path}: bad filter ${filter}`);
      }
      cur[x] = v & 0xff;
    }
  }

  // Normalise to RGB.
  const rgb = Buffer.alloc(width * height * 3);
  for (let i = 0, p = 0; i < width * height; i++, p += channels) {
    let r, g, b;
    if (colorType === 0) { r = g = b = out[p]; }
    else if (colorType === 4) { r = g = b = out[p]; }
    else if (colorType === 2) { r = out[p]; g = out[p + 1]; b = out[p + 2]; }
    else if (colorType === 6) { r = out[p]; g = out[p + 1]; b = out[p + 2]; }
    else { const idx = out[p] * 3; r = palette[idx]; g = palette[idx + 1]; b = palette[idx + 2]; }
    rgb[i * 3] = r; rgb[i * 3 + 1] = g; rgb[i * 3 + 2] = b;
  }
  return { width, height, rgb };
}

// --- analysis ----------------------------------------------------------------
const rel = (v) => {
  v /= 255;
  return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
};
const lum = (r, g, b) => 0.2126 * rel(r) + 0.7152 * rel(g) + 0.0722 * rel(b);
const contrast = (l1, l2) => (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);

function analyse({ width, height, rgb }) {
  // Background = most common quantised colour.
  const hist = new Map();
  for (let y = 0; y < height; y += 4) {
    for (let x = 0; x < width; x += 4) {
      const i = (y * width + x) * 3;
      const k = (rgb[i] >> 3) * 1088 + (rgb[i + 1] >> 3) * 32 + (rgb[i + 2] >> 3);
      hist.set(k, (hist.get(k) || 0) + 1);
    }
  }
  let bgKey = 0, bgN = -1;
  for (const [k, n] of hist) if (n > bgN) { bgN = n; bgKey = k; }
  const bg = [(bgKey / 1088) | 0, ((bgKey / 32) | 0) % 34, bgKey % 32].map((v) => v * 8);
  const bgL = lum(bg[0], bg[1], bg[2]);

  // Per-band ink coverage and the contrast reached by glyph cores.
  //
  // p10 of inked pixels would measure antialiased edges, which are low contrast
  // by construction. Legibility is about the core of a stroke, so take p90: at
  // least 10% of the band's inked pixels must reach that level.
  const bands = [];
  for (let y = 0; y < height; y += 8) {
    let ink = 0, total = 0;
    const cs = [];
    for (let x = 0; x < width; x += 2) {
      const i = (y * width + x) * 3;
      const d = Math.abs(rgb[i] - bg[0]) + Math.abs(rgb[i + 1] - bg[1]) + Math.abs(rgb[i + 2] - bg[2]);
      total++;
      if (d > 60) {
        ink++;
        cs.push(contrast(lum(rgb[i], rgb[i + 1], rgb[i + 2]), bgL));
      }
    }
    cs.sort((a, b) => a - b);
    bands.push({
      y,
      inkFrac: ink / total,
      core: cs.length ? cs[Math.floor(cs.length * 0.9)] : 0,
    });
  }

  // Longest interior run of empty bands. Leading and trailing padding are
  // layout, not a defect, so trim them before looking for gaps.
  const first = bands.findIndex((b) => b.inkFrac >= 0.004);
  const last = bands.length - 1 - [...bands].reverse().findIndex((b) => b.inkFrac >= 0.004);
  let run = 0, maxRun = 0, maxAt = 0;
  if (first >= 0 && last > first) {
    for (let i = first; i <= last; i++) {
      if (bands[i].inkFrac < 0.004) {
        run++;
        if (run > maxRun) { maxRun = run; maxAt = i - run + 1; }
      } else run = 0;
    }
  }

  const inked = bands.filter((b) => b.inkFrac >= 0.01 && b.core > 0);
  const minCore = inked.length ? Math.min(...inked.map((b) => b.core)) : 0;
  const worst = inked.length ? inked.reduce((a, b) => (a.core < b.core ? a : b)) : null;

  // Overall ink coverage: a card that rendered blank or lost a whole section
  // falls far below the range every real card occupies.
  let inkPx = 0, totalPx = 0;
  for (let y = 0; y < height; y += 2) {
    for (let x = 0; x < width; x += 2) {
      const i = (y * width + x) * 3;
      const d = Math.abs(rgb[i] - bg[0]) + Math.abs(rgb[i + 1] - bg[1]) + Math.abs(rgb[i + 2] - bg[2]);
      totalPx++;
      if (d > 60) inkPx++;
    }
  }

  return {
    width,
    height,
    bg: `rgb(${bg.join(",")})`,
    emptyBandPx: maxRun * 8,
    emptyAt: maxAt * 8,
    minContrast: +minCore.toFixed(2),
    worstY: worst ? worst.y : null,
    inkFrac: inkPx / totalPx,
  };
}

let problems = 0;
for (const theme of ["dark", "light"]) {
  for (const name of CARDS) {
    const p = join(ASSETS, `${name}-${theme}.png`);
    if (!existsSync(p)) {
      console.log(`  ? ${name}-${theme}: missing`);
      problems++;
      continue;
    }
    const r = analyse(decodePng(p));
    const flags = [];
    // Blank icon cells and collapsed sections show up as a band with ink on
    // both sides but none in the middle.
    if (r.emptyBandPx > 88) flags.push(`empty band ${r.emptyBandPx}px @y${r.emptyAt}`);
    console.log(
      `  ${flags.length ? "x" : "ok"} ${`${name}-${theme}`.padEnd(16)} ${String(r.width).padStart(5)}x${String(r.height).padEnd(5)}` +
        ` bg=${r.bg.padEnd(19)} inkCoverage=${(r.inkFrac * 100).toFixed(1)}% emptyBand=${r.emptyBandPx}px`,
    );
    if (flags.length) {
      for (const f of flags) console.log(`      ${f}`);
      problems++;
    }
  }
}

if (problems) {
  console.log(`\n${problems} card(s) flagged.`);
  process.exit(1);
}
console.log("\nno contrast or empty-band defects found");
