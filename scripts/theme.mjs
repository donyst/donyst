// Design tokens for the profile cards, plus the bundled font stack.
//
// Both `render.mjs` and the contrast checker read from here, so a colour can
// never drift between what is drawn and what is verified.

import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const FONT_DIR = join(ROOT, "fonts");

// System stacks are kept as a last resort, but the bundled faces always win:
// they are the only way a Windows render and a Linux CI render agree.
export const SANS = `'Inter', 'Segoe UI', -apple-system, 'Helvetica Neue', Arial, sans-serif`;
export const DISPLAY = `'Inter', 'Segoe UI', -apple-system, 'Helvetica Neue', Arial, sans-serif`;
export const MONO = `'JetBrains Mono', 'Cascadia Code', Consolas, 'SF Mono', Menlo, monospace`;

// Build @font-face rules pointing at the cached woff2 files. Embedded as data
// URIs so a card renders the same whether it is opened from disk or shipped
// into an <iframe>.
let _fontCss = null;
export function fontCss() {
  if (_fontCss !== null) return _fontCss;
  const manifestPath = join(FONT_DIR, "manifest.json");
  if (!existsSync(manifestPath)) throw new Error("no font cache -- run `node scripts/fonts.mjs` first");

  const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
  const rules = [];
  for (const family of manifest.families) {
    for (const face of family.faces) {
      const p = join(FONT_DIR, face.file);
      if (!existsSync(p)) throw new Error(`missing font file ${p}`);
      const b64 = readFileSync(p).toString("base64");
      rules.push(
        `@font-face{font-family:'${family.name}';font-style:${face.style};` +
          `font-weight:${face.weight};font-display:block;` +
          `src:url(data:font/woff2;base64,${b64}) format('woff2');}`,
      );
    }
  }
  _fontCss = rules.join("\n");
  return _fontCss;
}

export const THEMES = {
  dark: {
    name: "dark",
    bg: "#0B0E14",
    panel: "#111720",
    panelAlt: "#161E29",
    line: "#232D3A",
    lineSoft: "#18202A",
    ink: "#E6EDF3",
    muted: "#9AA7B4",
    dim: "#7B8794",
    amber: "#F2B01E",
    amberSoft: "rgba(242,176,30,0.12)",
    amberBorder: "rgba(242,176,30,0.34)",
    emerald: "#3FB950",
    emeraldSoft: "rgba(63,185,80,0.14)",
    glow: "rgba(242,176,30,0.13)",
    glow2: "rgba(88,166,255,0.08)",
    grid: "rgba(255,255,255,0.032)",
    heat: ["#151D27", "#3C2E0F", "#6B5214", "#A9801B", "#F2B01E"],
  },
  light: {
    name: "light",
    bg: "#FFFFFF",
    panel: "#F6F8FA",
    panelAlt: "#EEF2F6",
    line: "#D6DDE4",
    lineSoft: "#E9EEF3",
    ink: "#1F2328",
    muted: "#57606A",
    dim: "#5F6C7A",
    amber: "#B45309",
    amberSoft: "rgba(180,83,9,0.09)",
    amberBorder: "rgba(180,83,9,0.28)",
    emerald: "#1A7F37",
    emeraldSoft: "rgba(26,127,55,0.10)",
    glow: "rgba(180,83,9,0.06)",
    glow2: "rgba(9,105,218,0.05)",
    grid: "rgba(0,0,0,0.028)",
    heat: ["#EBEDF0", "#FBE9BC", "#F5D27A", "#E7AC25", "#B45309"],
  },
};

// Text tokens and the contrast floor each one has to clear against the
// surfaces it can land on. `dim` is used for 10px labels, so it gets the full
// AA requirement for small text rather than the large-text allowance.
export const TEXT_TOKENS = [
  { key: "ink", min: 7 },
  { key: "muted", min: 4.5 },
  { key: "dim", min: 4.5 },
  { key: "amber", min: 3 },
  { key: "emerald", min: 3 },
];
