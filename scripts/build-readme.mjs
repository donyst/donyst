#!/usr/bin/env node
// Assembles README.md from the rendered cards plus the motion/badge URLs.
//
// Run: node scripts/build-readme.mjs
//
// Writing the README from a script (rather than by hand) keeps image paths,
// theme switching and the generated numbers in sync with what was actually
// rendered. If a card is missing, the build fails instead of emitting a
// broken <picture>.

import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const ASSETS = join(ROOT, "assets");
const DATA = JSON.parse(readFileSync(join(ROOT, "data", "profile.json"), "utf8"));
const MOTION = JSON.parse(readFileSync(join(ROOT, "data", "motion.json"), "utf8"));

const num = (n) => n.toLocaleString("en-US");

// A card is emitted as a theme-switching <picture>. `width` is always 100% of
// the README column, which GitHub renders at ~900px.
function card(name, alt) {
  for (const theme of ["dark", "light"]) {
    const p = join(ASSETS, `${name}-${theme}.png`);
    if (!existsSync(p)) throw new Error(`missing ${p} -- run scripts/render.mjs`);
  }
  return `<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/${name}-dark.png">
  <source media="(prefers-color-scheme: light)" srcset="assets/${name}-light.png">
  <img src="assets/${name}-light.png" alt="${alt}" width="100%">
</picture>`;
}

// Centred wrapper for a single card.
const centered = (name, alt) => `<p align="center">\n  ${card(name, alt).replace(/\n/g, "\n  ")}\n</p>`;

const b = MOTION.badges;

const readme = `<p align="center">
  ${card("hero", "Pham Minh Dong - @donyst").replace(/\n/g, "\n  ")}
</p>

<p align="center">
  <a href="${MOTION.typing}"><img src="${MOTION.typing}" alt="what I do"></a>
</p>

<p align="center">
  <a href="https://donixdev.com"><img alt="website" src="${b.website}"></a>
  <img alt="location" src="${b.location}">
  <img alt="focus" src="${b.focus}">
  <img alt="license" src="${b.license}">
</p>

---

### The short version

I'm **Dong** - a full-stack engineer from Vietnam. Most of my time goes into taking apart
undocumented APIs (*CapCut, TikTok Live, Google Sound Search, Messenger*) and putting them back
together as typed clients, reverse proxies and tools other people can actually build on.

Lately that means **AI infrastructure** - gateways that pool accounts, route models and keep
coding agents untethered from a single provider - and a **native Git client for Windows**
written in Rust + Tauri.

${centered("signal", "GitHub rank, commits, stars, followers and repositories")}

${centered("projects", "Featured repositories")}

${centered("langs", "Most used languages")}

${centered("activity", "Contribution activity for the past year")}

${centered("focus", "What I am working on right now")}

${centered("stack", "Languages, runtimes and infrastructure I use")}

---

### Worth a look

| | |
|---|---|
| **[kiro-cli-pool-proxy](https://github.com/donyst/kiro-cli-pool-proxy)** · \`Go\` · ★ 11 | A reverse proxy that pools multiple Kiro accounts behind one endpoint for \`kiro-cli\`, Claude Code, opencode and Codex. Single binary, embedded admin UI, auto region detection. |
| **[netvein](https://github.com/donyst/netvein)** · \`TypeScript\` | Local-first Chrome CDP reverse engineering and wire-level traffic MCP server for coding agents. Zero DOM bloat, stealth by default, 100% local. |
| **[reverse-vault](https://github.com/donyst/reverse-vault)** · \`notes\` · ★ 1 | Curated reverse-engineering notes: custom bytecode VM deobfuscation, anti-bot challenge solvers, protocol captures. |
| **[Mirai-Bot-V3](https://github.com/donyst/Mirai-Bot-V3)** · \`JavaScript\` · ★ 7 · 86 forks | A Facebook Messenger bot that stayed simple - and got forked more than anything else I've published. |

---

### Contribution grid

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/${MOTION.login}/${MOTION.login}/output/github-snake-dark.svg">
    <source media="(prefers-color-scheme: light)" srcset="https://raw.githubusercontent.com/${MOTION.login}/${MOTION.login}/output/github-snake.svg">
    <img alt="Contribution snake" src="https://raw.githubusercontent.com/${MOTION.login}/${MOTION.login}/output/github-snake.svg" width="100%">
  </picture>
</p>

<br>

<p align="center">
  <a href="https://github.com/${MOTION.login}"><img alt="GitHub" src="${MOTION.social.github}"></a>
</p>

<p align="center">
  <sub>This page is generated, not hand-painted. The cards are HTML rendered through headless
  Chrome at the exact width GitHub displays them, so the text stays sharp instead of being
  downscaled. Numbers come from the GitHub API (<code>${num(DATA.totals.authored)}</code> commits
  authored, <code>${num(DATA.totals.stars)}</code> stars) and are refreshed daily by
  <a href=".github/workflows/profile-cards.yml">GitHub Actions</a>. Last build:
  ${DATA.fetchedAt.slice(0, 10)}.</sub>
</p>
`;

writeFileSync(join(ROOT, "README.md"), readme);
console.log(`wrote README.md (${readme.length} bytes)`);
console.log(`  cards: hero, signal, projects, langs, activity, focus, stack`);
console.log(`  + typing banner, 4 badges, snake, footer`);
