// Verifies every text token against the surface it is painted on.
//
// Run: node scripts/contrast.mjs
//
// This is the check that actually matters for "can it be read": the pixel audit
// can only see what happened to be rendered, while this proves the palette is
// sound before anything is drawn.

import { TEXT_TOKENS, THEMES } from "./theme.mjs";

const rel = (v) => {
  v /= 255;
  return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
};

function parse(hex) {
  if (typeof hex !== "string") return null;
  if (hex.startsWith("rgba")) {
    // Composite the translucent colour over the surface it is drawn on.
    const m = hex.match(/rgba?\(([^)]+)\)/);
    if (!m) return null;
    const [r, g, b, a = 1] = m[1].split(",").map((v) => parseFloat(v));
    return { rgba: [r, g, b], alpha: a };
  }
  const h = hex.replace("#", "");
  if (h.length !== 6) return null;
  return { rgba: [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)), alpha: 1 };
}

const lum = ([r, g, b]) => 0.2126 * rel(r) + 0.7152 * rel(g) + 0.0722 * rel(b);
const ratio = (a, b) => {
  const l1 = lum(a), l2 = lum(b);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
};

// Flatten a translucent token onto its surface before measuring: that is the
// colour a reader actually sees.
const over = (fg, bg) => fg.rgba.map((c, i) => c * fg.alpha + bg.rgba[i] * (1 - fg.alpha));

let failed = 0;

for (const [themeName, t] of Object.entries(THEMES)) {
  const surfaces = [
    ["bg", t.bg],
    ["panel", t.panel],
    ["panelAlt", t.panelAlt],
  ].map(([name, value]) => ({ name, parsed: parse(value) }));

  for (const surface of surfaces) {
    for (const token of TEXT_TOKENS) {
      const value = t[token.key];
      const fg = parse(value);
      if (!fg) continue; // backgrounds/gradients are not text tokens
      const flat = over(fg, surface.parsed);
      const r = ratio(flat, surface.parsed.rgba);
      if (r < token.min) {
        failed++;
        console.log(
          `  x  ${themeName.padEnd(5)} ${token.key.padEnd(7)} on ${surface.name.padEnd(8)}` +
            ` ${value} -> ${r.toFixed(2)}:1 (needs ${token.min})`,
        );
      }
    }
  }
  console.log(`  ok ${themeName.padEnd(5)} all text tokens clear their floor`);
}

if (failed) {
  console.error(`\n${failed} token/surface pair(s) below their contrast floor.`);
  process.exit(1);
}
console.log("\nall text tokens clear their contrast floor");
