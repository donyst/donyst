// Downloads the fonts the cards are designed with, so rendering is identical on
// Windows, Linux and CI runners.
//
// Run: node scripts/fonts.mjs
//
// Relying on a system font is a portability bug: "Segoe UI" exists on Windows
// and nowhere else, so a Linux CI runner silently falls back to DejaVu and the
// committed PNGs stop matching what was reviewed. Both fonts below are licensed
// for redistribution (SIL OFL), which is why they may be committed.
//
// Google's CSS API returns the *same* variable woff2 for every weight, so the
// response is deduplicated by content and each file is declared once with a
// weight range instead of being stored five times.

import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, readdirSync, unlinkSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const FONT_DIR = join(ROOT, "fonts");

const FAMILIES = [
  {
    slug: "inter",
    name: "Inter",
    css: "https://fonts.googleapis.com/css2?family=Inter:wght@100..900&display=swap",
  },
  {
    slug: "jetbrains-mono",
    name: "JetBrains Mono",
    css: "https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@100..800&display=swap",
  },
];

// A modern desktop UA is required, otherwise Google serves legacy ttf.
const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36";

// The cards are Latin; pulling every script would multiply the payload.
const SUBSETS = new Set(["latin", "latin-ext", "vietnamese"]);

async function fetchFamily(fam) {
  const res = await fetch(fam.css, { headers: { "user-agent": UA } });
  if (!res.ok) throw new Error(`${fam.css}: HTTP ${res.status}`);
  const css = await res.text();

  const blocks = [...css.matchAll(/\/\*\s*([\w-]+)\s*\*\/\s*@font-face\s*\{([\s\S]*?)\}/g)];
  if (!blocks.length) throw new Error(`${fam.slug}: no @font-face blocks`);

  const byHash = new Map();
  for (const [, subset, body] of blocks) {
    if (!SUBSETS.has(subset)) continue;
    const url = /url\((https:[^)]+\.woff2)\)/.exec(body)?.[1];
    if (!url) continue;
    const style = /font-style:\s*(\w+)/.exec(body)?.[1] ?? "normal";
    const range = /font-weight:\s*([\d\s]+)/.exec(body)?.[1]?.trim().replace(/\s+/g, " ") ?? "400";

    const bin = await fetch(url, { headers: { "user-agent": UA } });
    if (!bin.ok) throw new Error(`${url}: HTTP ${bin.status}`);
    const buf = Buffer.from(await bin.arrayBuffer());
    const hash = createHash("md5").update(buf).digest("hex");

    const key = `${hash}|${subset}|${style}`;
    if (!byHash.has(key)) byHash.set(key, { hash, subset, style, weight: range, buf });
    else byHash.get(key).weight = range; // merge weight ranges for the same file
  }

  if (!byHash.size) throw new Error(`${fam.slug}: no woff2 urls found`);

  const faces = [];
  for (const f of byHash.values()) {
    const file = `${fam.slug}-${f.subset}${f.style === "italic" ? "-italic" : ""}.woff2`;
    writeFileSync(join(FONT_DIR, file), f.buf);
    faces.push({ file, subset: f.subset, style: f.style, weight: f.weight });
  }
  return faces;
}

// Google sometimes splits a file per weight; render.mjs joins all faces for a
// family into one @font-face stack anyway.
function pruneStale(expected) {
  for (const f of readdirSync(FONT_DIR)) {
    if (!f.endsWith(".woff2")) continue;
    if (!expected.has(f)) unlinkSync(join(FONT_DIR, f));
  }
}

async function main() {
  mkdirSync(FONT_DIR, { recursive: true });

  const manifest = { generatedAt: new Date().toISOString(), families: [] };
  for (const fam of FAMILIES) {
    const faces = await fetchFamily(fam);
    manifest.families.push({ name: fam.name, slug: fam.slug, faces });
    console.log(`${fam.name}: ${faces.length} file(s)`);
  }

  pruneStale(new Set(manifest.families.flatMap((f) => f.faces.map((x) => x.file))));
  writeFileSync(join(FONT_DIR, "manifest.json"), JSON.stringify(manifest, null, 2) + "\n");

  // The OFL requires the licence to travel with the font files.
  writeFileSync(
    join(FONT_DIR, "LICENSE-NOTICE.txt"),
    `These fonts are redistributed with the card renderer so the committed PNGs
render identically on Windows, Linux and CI runners.

Inter (c) Rasmus Andersson -- SIL Open Font License 1.1
  https://github.com/rsms/inter
  https://github.com/rsms/inter/blob/master/LICENSE.txt

JetBrains Mono (c) JetBrains s.r.o. -- SIL Open Font License 1.1
  https://github.com/JetBrains/JetBrainsMono
  https://github.com/JetBrains/JetBrainsMono/blob/master/OFL.txt

Both are used unmodified. Subsets were served by Google Fonts.
`,
  );

  const count = manifest.families.flatMap((f) => f.faces).length;
  const bytes = manifest.families
    .flatMap((f) => f.faces)
    .reduce((s, f) => s + readFileSync(join(FONT_DIR, f.file)).length, 0);
  console.log(`\nwrote fonts/manifest.json -- ${count} files, ${(bytes / 1024).toFixed(0)} KB`);
}

if (process.argv[1] && process.argv[1].replace(/\\/g, "/").endsWith("scripts/fonts.mjs")) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
