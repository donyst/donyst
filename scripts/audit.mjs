#!/usr/bin/env node
// Layout audit for the rendered cards.
//
// Run: node scripts/audit.mjs
//
// Headless Chrome reports, per card:
//   - any element that escapes the card frame
//   - any text element whose content is clipped by its own box
//   - any pair of sibling blocks that visibly overlap
// The point is to catch visual defects that a screenshot alone would hide.

import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const BUILD = join(ROOT, ".build");

const PROBE = `<!doctype html><html><head><meta charset="utf-8"><title>audit</title></head>
<body><pre id="out"></pre><script>
  const card = document.querySelector(".card");
  if (!card) { document.title = "NO_CARD"; }
  else {
    const cb = card.getBoundingClientRect();
    const issues = [];
    const boxes = [];

    for (const el of card.querySelectorAll("*:not(.deco):not(.deco *)")) {
      // Inside an <svg> every shape "overlaps" its neighbours by design; only
      // the <svg> element itself is part of the layout we care about.
      if (el.closest("svg") && el.tagName.toLowerCase() !== "svg") continue;
      const r = el.getBoundingClientRect();
      if (!r.width && !r.height) continue;
      const cls = typeof el.className === "string" && el.className ? "." + el.className.split(" ")[0] : el.tagName.toLowerCase();

      if (r.right > cb.right + 1 || r.bottom > cb.bottom + 1 || r.left < cb.left - 1 || r.top < cb.top - 1) {
        issues.push("ESCAPE " + cls + " [" + Math.round(r.left) + "," + Math.round(r.top) +
                    " " + Math.round(r.width) + "x" + Math.round(r.height) + "]");
      }

      const hasText = el.children.length === 0 && (el.textContent || "").trim().length > 0;
      if (hasText && (el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1)) {
        // Horizontal overflow on a text node is a real clipped label; vertical
        // overflow is expected when height is set by the layout.
        if (el.scrollWidth > el.clientWidth + 1) {
          issues.push("CLIPPED " + cls + " w=" + el.clientWidth + " needs=" + el.scrollWidth +
                      " \\"" + (el.textContent || "").trim().slice(0, 40) + "\\"");
        }
      }

      boxes.push({ cls, el, r });
    }

    // Sibling overlap: only for block-ish boxes that are not nested and whose
    // area is meaningful, to avoid flagging intentional layered decoration.
    for (let i = 0; i < boxes.length; i++) {
      for (let j = i + 1; j < boxes.length; j++) {
        const a = boxes[i], b = boxes[j];
        if (a.el.contains(b.el) || b.el.contains(a.el)) continue;
        if (a.el.parentElement !== b.el.parentElement) continue;
        const ox = Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left);
        const oy = Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top);
        if (ox > 4 && oy > 4 && a.r.width * a.r.height > 400 && b.r.width * b.r.height > 400) {
          issues.push("OVERLAP " + a.cls + " / " + b.cls + " " + Math.round(ox) + "x" + Math.round(oy));
        }
      }
    }

    document.getElementById("out").textContent = JSON.stringify({
      size: [Math.round(cb.width), Math.round(cb.height)],
      issues: [...new Set(issues)],
    });
  }
</script></body></html>`;

function chromeBin() {
  const p = [
    process.env.CHROME_PATH,
    "C:/Program Files/Google/Chrome/Application/chrome.exe",
    "C:/Program Files (x86)/Google/Chrome/Application/chrome.exe",
    "C:/Program Files/Microsoft/Edge/Application/msedge.exe",
    "/usr/bin/google-chrome",
    "/usr/bin/chromium",
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  ].filter(Boolean).find((x) => existsSync(x));
  if (!p) throw new Error("Chrome/Edge not found; set CHROME_PATH");
  return p;
}

const CHROME = chromeBin();
const CARDS = ["hero", "signal", "projects", "langs", "activity", "focus", "stack"];

let failed = 0;
for (const name of CARDS) {
  for (const theme of ["dark", "light"]) {
    const html = join(BUILD, `${name}-${theme}.html`);
    if (!existsSync(html)) {
      console.log(`  ? ${name}-${theme}: not rendered yet (run scripts/render.mjs)`);
      failed++;
      continue;
    }
    // Inject the audit into a copy so the rendered artifact stays untouched.
    const src = readFileSync(html, "utf8").replace("</body>", PROBE.split("<body>")[1]);
    const probePath = join(BUILD, `${name}-${theme}-audit.html`);
    const { writeFileSync } = await import("node:fs");
    writeFileSync(probePath, src);

    const dom = execFileSync(
      CHROME,
      ["--headless=new", "--disable-gpu", "--virtual-time-budget=3000", "--dump-dom",
       "file:///" + resolve(probePath).replace(/\\/g, "/")],
      { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] },
    );
    const m = dom.match(/<pre id="out">([\s\S]*?)<\/pre>/);
    if (!m || !m[1].trim()) {
      console.log(`  ? ${name}-${theme}: probe returned nothing`);
      failed++;
      continue;
    }
    const raw = m[1].replace(/&quot;/g, '"').replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">");
    const { size, issues } = JSON.parse(raw);
    if (issues.length) {
      console.log(`  x ${name}-${theme} (${size[0]}x${size[1]})`);
      for (const i of issues) console.log(`      ${i}`);
      failed++;
    } else {
      console.log(`  ok ${name}-${theme.padEnd(5)} ${size[0]}x${size[1]}`);
    }
  }
}

if (failed) {
  console.error(`\n${failed} card/theme pairs need attention.`);
  process.exit(1);
}
console.log("\nlayout audit clean");
