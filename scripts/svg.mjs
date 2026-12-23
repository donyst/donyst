// SVG primitives shared by every card.
//
// The canvas is 900 units wide, close to the width GitHub shows a README at.
// A README image cannot load anything external, so each card embeds the exact
// JetBrains Mono glyphs it uses. `swap` matters: without it a browser that paints
// before the font is decoded can leave the text blank.
//
// Motion only ever recolours or dims marks that are already visible: a frozen
// frame, or reduced motion, still shows the complete card.

import { readFileSync } from "node:fs";
import { join } from "node:path";
import * as simpleIcons from "simple-icons";
import subsetFont from "subset-font";

export const W = 900;
const FONT_DIR = join(import.meta.dirname, "..", "fonts");
const ADVANCE = 0.6; // JetBrains Mono is monospaced

export const esc = (v) =>
  String(v).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;" })[c]);
const r2 = (n) => +n.toFixed(2);
export const textWidth = (value, size) => [...value].length * size * ADVANCE;
export const clip = (value, width, size) => {
  const chars = [...value];
  const max = Math.floor(width / (size * ADVANCE));
  return chars.length <= max ? value : chars.slice(0, max - 1).join("").trimEnd() + "…";
};
export function wrap(value, width, size, maxLines) {
  const lines = [""];
  for (const w of value.split(/\s+/)) {
    const next = lines.at(-1) ? `${lines.at(-1)} ${w}` : w;
    if (textWidth(next, size) <= width || !lines.at(-1)) lines[lines.length - 1] = next;
    else lines.push(w);
  }
  if (lines.length > maxLines) throw new Error(`"${value}" needs ${lines.length} lines, only ${maxLines} fit`);
  return lines;
}

export const box = (x, y, w, h, fill, r = 0, extra = "") =>
  `<rect x="${r2(x)}" y="${r2(y)}" width="${r2(w)}" height="${r2(h)}"${r ? ` rx="${r}"` : ""}${fill ? ` fill="${fill}"` : ""}${extra}/>`;
// Many same-coloured squares as one path: far smaller than one <rect> each.
export function cells(points, size, fill) {
  const d = points.map(([x, y]) => `M${r2(x)} ${r2(y)}h${size}v${size}h-${size}z`).join("");
  return `<path${fill ? ` fill="${fill}"` : ""} d="${d}"/>`;
}
export function pixels(rows, x, y, pitch, fill, gap = 1) {
  const pts = [];
  rows.forEach((row, r) => [...row].forEach((c, i) => c === "1" && pts.push([x + i * pitch, y + r * pitch])));
  return cells(pts, r2(pitch - gap), fill);
}
export const wave = (body, delay, cls = "dim") => `<g class="${cls}" style="animation-delay:${r2(delay)}s">${body}</g>`;

const brand = new Map(Object.values(simpleIcons).filter((i) => i?.path).map((i) => [i.title.toLowerCase(), i.path]));
export function logo(name, x, y, size, color) {
  const path = brand.get(name.toLowerCase());
  if (!path) return null;
  return `<path fill="${color}" transform="translate(${r2(x)} ${r2(y)}) scale(${r2(size / 24)})" d="${path}"/>`;
}
const LINE = {
  globe: "M12 2a10 10 0 100 20 10 10 0 000-20z M2 12h20 M12 2c-6 6-6 14 0 20 M12 2c6 6 6 14 0 20",
  open: "M10 4H4v16h16v-6 M14 3h7v7 M21 3l-10 10",
  lock: "M5 11h14v10H5z M8 11V7a4 4 0 018 0v4",
  arrow: "M6 18L18 6 M8 6h10v10",
};
export const line = (name, x, y, size, color) =>
  `<path fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" ` +
  `transform="translate(${r2(x)} ${r2(y)}) scale(${r2(size / 24)})" d="${LINE[name]}"/>`;

// Same split Google Fonts uses for the bundled files.
const inRange = (c, ranges) => ranges.some(([a, b = a]) => c >= a && c <= b);
const fontFile = (c) => {
  if (inRange(c, [[0x102, 0x103], [0x110, 0x111], [0x128, 0x129], [0x168, 0x169], [0x1a0, 0x1a1], [0x1af, 0x1b0], [0x1ea0, 0x1ef9], [0x20ab]])) return "vietnamese";
  if (inRange(c, [[0x20, 0xff], [0x131], [0x152, 0x153], [0x2000, 0x206f], [0x20ac], [0x2122], [0x2191], [0x2193], [0x2212]])) return "latin";
  return "latin-ext";
};
const fontCache = new Map();
async function fontCss(chars) {
  const groups = Map.groupBy([...chars].sort(), (ch) => fontFile(ch.codePointAt(0)));
  let css = "";
  for (const [file, list] of [...groups].sort()) {
    const key = file + list.join("");
    if (!fontCache.has(key)) {
      const font = await subsetFont(readFileSync(join(FONT_DIR, `jetbrains-mono-${file}.woff2`)), list.join(""), {
        targetFormat: "woff2", variationAxes: { wght: 600 },
      });
      const range = list.map((ch) => `U+${ch.codePointAt(0).toString(16)}`).join(",");
      fontCache.set(key, `@font-face{font-family:JBM;font-display:swap;src:url(data:font/woff2;base64,${font.toString("base64")}) format("woff2");unicode-range:${range}}`);
    }
    css += fontCache.get(key);
  }
  return css;
}

const css = (t) => `text{font:600 16px JBM,ui-monospace,Menlo,Consolas,monospace;font-variant-ligatures:none;white-space:pre}
@media (prefers-reduced-motion:no-preference){
.dim{animation:dim 7s ease-in-out infinite}.glow{animation:glow 7s ease-in-out infinite}.ring{animation:ring 2.4s ease-out infinite;transform-box:fill-box;transform-origin:center}
}
@keyframes dim{0%,12%,100%{opacity:1}6%{opacity:.5}}
@keyframes glow{0%,14%,100%{fill:var(--c)}7%{fill:${t.shine}}}
@keyframes ring{0%{opacity:.9;transform:scale(.6)}80%,100%{opacity:0;transform:scale(1.7)}}`;

// One card. `text` records its glyphs and refuses to draw outside the canvas,
// so an over-long label fails the build instead of shipping clipped.
export function canvas(t, w = W) {
  const chars = new Set();
  return {
    t, w,
    text(x, y, value, size = 16, fill = t.ink, anchor = "start") {
      value = String(value).normalize("NFC");
      for (const ch of value) chars.add(ch);
      const tw = textWidth(value, size);
      const left = anchor === "end" ? x - tw : anchor === "middle" ? x - tw / 2 : x;
      if (left < 0 || left + tw > w) throw new Error(`"${value}" does not fit its card (${r2(left)}..${r2(left + tw)} of ${w})`);
      return `<text x="${r2(x)}" y="${r2(y)}" fill="${fill}"${anchor === "start" ? "" : ` text-anchor="${anchor}"`} style="font-size:${size}px">${esc(value)}</text>`;
    },
    async finish({ h, alt, body, frame }) {
      frame ??= box(1, 1, w - 2, h - 2, t.bg, 16, ` stroke="${t.border}" stroke-width="1.5"`);
      return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img">\n<title>${esc(alt)}</title>\n` +
        `<style>${await fontCss(chars)}${css(t)}</style>\n${frame}\n${body}\n</svg>\n`;
    },
  };
}
