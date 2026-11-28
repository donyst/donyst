#!/usr/bin/env node
// Fetches brand icons once and caches them on disk, so rendering never waits
// on the network and the committed cards stay byte-stable.
//
// Run: node scripts/icons.mjs
//
// Source: https://skillicons.dev -- 256x256 square brand tiles. An unknown
// slug comes back as a ~256-byte empty placeholder, which is rejected here
// rather than silently rendering a blank square.

import { mkdirSync, writeFileSync, existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const CACHE = join(ROOT, ".build", "icons");

// The skillicons slug set has no Assembly / Windows Terminal entry, so the
// lists below only name slugs that actually exist.
const TECH = [
  "ts", "js", "cs", "go", "py", "rust", "html", "css", "bash", "powershell",
  "react", "nodejs", "tauri", "docker", "git", "github", "githubactions",
  "linux", "redis", "postgres", "mongodb", "nginx", "vscode", "vite",
  "supabase", "firebase", "cloudflare", "vercel", "npm", "pnpm", "wasm", "cpp",
];

// GitHub language name -> skillicons slug. `null` = no brand icon exists, so
// the card falls back to the language's own colour dot.
export const LANG_SLUGS = {
  TypeScript: "ts",
  JavaScript: "js",
  "C#": "cs",
  Go: "go",
  HTML: "html",
  Python: "py",
  Rust: "rust",
  CSS: "css",
  Shell: "bash",
  PowerShell: "powershell",
  "C++": "cpp",
  Dockerfile: "docker",
  Assembly: null,
  Batchfile: null,
  Nix: null,
  Makefile: null,
  "RouterOS Script": null,
};

async function fetchIcon(slug, theme) {
  const file = join(CACHE, `${slug}-${theme}.svg`);
  if (existsSync(file)) {
    const cached = readFileSync(file, "utf8");
    if (cached.length > 400) return cached;
  }
  const res = await fetch(`https://skillicons.dev/icons?i=${slug}&theme=${theme}`, {
    headers: { "user-agent": "profile-readme-card-builder" },
  });
  const text = await res.text();
  if (!text.includes("<path") && !text.includes("<rect")) {
    throw new Error(`no icon for "${slug}" (${text.length} bytes)`);
  }
  writeFileSync(file, text);
  return text;
}

// skillicons wraps the tile in <svg ...><g><svg width=256 .../></g></svg>.
// Pull out the inner <svg> so it can be dropped into a card at any size.
function tileOf(svg) {
  const m = svg.match(/<svg[^>]*width="256"[^>]*viewBox="0 0 256 256"[^>]*>([\s\S]*?)<\/svg>/);
  return m ? m[1].trim() : null;
}

async function main() {
  mkdirSync(CACHE, { recursive: true });

  const wanted = new Set(TECH);
  for (const slug of Object.values(LANG_SLUGS)) if (slug) wanted.add(slug);

  const manifest = { slugs: [], missing: [], bodies: { dark: {}, light: {} } };

  for (const theme of ["dark", "light"]) {
    for (const slug of wanted) {
      try {
        const svg = await fetchIcon(slug, theme);
        const body = tileOf(svg);
        if (!body) throw new Error("unexpected markup");
        manifest.bodies[theme][slug] = body;
        if (theme === "dark" && !manifest.slugs.includes(slug)) manifest.slugs.push(slug);
      } catch (err) {
        if (theme === "dark") manifest.missing.push(`${slug}: ${err.message}`);
      }
    }
  }

  manifest.slugs.sort();
  writeFileSync(join(CACHE, "manifest.json"), JSON.stringify(manifest) + "\n");

  const resolved = Object.values(LANG_SLUGS).filter(Boolean).length;
  console.log(`cached ${manifest.slugs.length} icons x 2 themes -> .build/icons/`);
  if (manifest.missing.length) console.warn("missing:\n  " + manifest.missing.join("\n  "));
  console.log(`language map: ${resolved}/${Object.keys(LANG_SLUGS).length} languages have a brand icon`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
