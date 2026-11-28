#!/usr/bin/env node
// Builds the small always-animated pieces that are cheaper as a URL than as a
// rendered PNG: the typing banner and the social/profile badges.
//
// Run: node scripts/motion.mjs
//
// These are the only parts of the README that depend on a third-party service.
// Every URL below was checked; see `services.md`.

import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const OUT = join(ROOT, "data", "motion.json");

const LOGIN = "donyst";
const AMBER = "F2B01E";

// readme-typing-svg: animated typewriter lines. `font` must be URL-safe.
const typing = (() => {
  const lines = [
    "reverse-engineering undocumented APIs",
    "building AI gateways & Git tooling",
    "Rust · Go · TypeScript · C#",
    "shipping the reliability work nobody films",
  ];
  const p = new URLSearchParams({
    font: "JetBrains Mono",
    weight: "600",
    size: "22",
    pause: "1400",
    color: AMBER,
    center: "true",
    vCenter: "true",
    width: "820",
    height: "46",
    lines: lines.join(";"),
  });
  // URLSearchParams encodes spaces as '+', which the service accepts; ';' must
  // stay literal so it is restored afterwards.
  return `https://readme-typing-svg.demolab.com?${p.toString().replace(/%3B/g, ";")}`;
})();

// shields.io: flat-square chips that always match the card palette.
const chip = (label, value, color, extra = "") =>
  `https://img.shields.io/badge/${encodeURIComponent(label)}-${encodeURIComponent(value)}-${color}?style=flat-square&labelColor=12171F${extra}`;

const badges = {
  website: chip("donixdev.com", "visit", "F2B01E"),
  location: chip("location", "Vietnam", "3FB950"),
  focus: chip("focus", "AI gateways & RE", "39D2C0"),
  license: chip("license", "AGPL-3.0", "A78BFA"),
};

const social = {
  github: "https://img.shields.io/badge/GitHub-donyst-181717?style=flat-square&logo=github&logoColor=white",
  sponsor: "https://img.shields.io/badge/sponsor-thanks-F2B01E?style=flat-square&logo=githubsponsors&logoColor=12171F",
};

const data = {
  generatedAt: new Date().toISOString(),
  login: LOGIN,
  typing,
  badges,
  social,
  // Static, hand-picked tech wall rendered by skillicons (server-side SVG).
  skillWall: {
    dark: "https://skillicons.dev/icons?i=ts,js,react,nodejs,go,rust,cs,python,docker,git,linux,redis&theme=dark&perline=12",
    light: "https://skillicons.dev/icons?i=ts,js,react,nodejs,go,rust,cs,python,docker,git,linux,redis&theme=light&perline=12",
  },
};

writeFileSync(OUT, JSON.stringify(data, null, 2) + "\n");
console.log(`wrote ${OUT}`);
console.log(`  typing   ${typing.slice(0, 88)}...`);
console.log(`  badges   ${Object.keys(badges).join(", ")}`);
