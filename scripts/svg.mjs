// SVG primitives shared by every card.
//
// The canvas is 900 units wide, close to the width GitHub shows a README at.
// A README image cannot load anything external, so each card embeds the exact
// JetBrains Mono glyphs it uses. `swap` matters: without it a browser that paints
// before the font is decoded can leave the text blank.
//
// Every card runs the same 12 second loop: its parts build up one after another,
// hold, clear together, and build again. The markup itself is the finished card,
// so reduced motion simply shows that.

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
export function cells(points, size, fill, r = 0) {
  const s = r2(size - 2 * r);
  const turn = (dx, dy) => (r ? `a${r} ${r} 0 0 1 ${dx} ${dy}` : "");
  const shape = `h${s}${turn(r, r)}v${s}${turn(-r, r)}h-${s}${turn(-r, -r)}v-${s}z`;
  const d = points.map(([x, y]) => `M${r2(x + r)} ${r2(y)}${shape}`).join("");
  return `<path${fill ? ` fill="${fill}"` : ""} d="${d}"/>`;
}
export function pixels(rows, x, y, pitch, fill, gap = 1) {
  const pts = [];
  rows.forEach((row, r) => [...row].forEach((c, i) => c === "1" && pts.push([x + i * pitch, y + r * pitch])));
  return cells(pts, r2(pitch - gap), fill);
}
// kind: pop (scale in), rise (fade up), flip (turn over), drop (fall into place),
// draw (grow downwards), flash (one brief highlight).
export const anim = (kind, delay, body) => `<g class="${kind}" style="--d:${+delay.toFixed(3)}s">${body}</g>`;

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

const LOOP = 12; // seconds
const KINDS = {
  // Starting state, share of the loop spent arriving, and an optional overshoot.
  pop: { from: "transform:scale(.12)", arrive: 2.6, via: "1.5%{opacity:1;transform:scale(1.08)}" },
  rise: { from: "transform:translateY(5px)", arrive: 3 },
  flip: { from: "transform:perspective(320px) rotateY(-89deg)", arrive: 4 },
  drop: { from: "transform:translateY(-17px)", arrive: 1.8 },
  draw: { from: "transform:scaleY(0)", arrive: 4 },
};
const css =
  "text{font:600 16px JBM,ui-monospace,Menlo,Consolas,monospace;font-variant-ligatures:none;white-space:pre}.flash{opacity:0}" +
  `@media (prefers-reduced-motion:no-preference){${[...Object.keys(KINDS), "flash"].map((k) => `.${k}`).join()}` +
  `{transform-box:fill-box;transform-origin:center;animation:${LOOP}s ease-out calc(var(--d) - var(--phase)) infinite both}` +
  `${[...Object.keys(KINDS), "flash"].map((k) => `.${k}{animation-name:${k}}`).join("")}.draw{transform-origin:top}` +
  `.glint{animation:glint ${LOOP}s ease-in-out infinite}}` +
  Object.entries(KINDS).map(([k, { from, arrive, via = "" }]) =>
    `@keyframes ${k}{0%,84%,100%{opacity:0;${from}}${via}${arrive}%,81%{opacity:1;transform:none}}`).join("") +
  "@keyframes flash{0%,7%,100%{opacity:0}1.5%,3%{opacity:1}}" +
  "@keyframes glint{0%,14%,48%,81%,100%{transform:none}30%,31%,64%,65%{transform:translateX(var(--run))}}";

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
    // Cards below the header start inside the hold: browsers may freeze
    // offscreen images on their first frame, which would otherwise be empty.
    async finish({ h, alt, body, frame, phase = 2.4 }) {
      frame ??= box(1, 1, w - 2, h - 2, t.bg, 16, ` stroke="${t.border}" stroke-width="1.5"`);
      return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" style="--phase:${phase}s">\n<title>${esc(alt)}</title>\n` +
        `<style>${await fontCss(chars)}${css}</style>\n${frame}\n${body}\n</svg>\n`;
    },
  };
}
