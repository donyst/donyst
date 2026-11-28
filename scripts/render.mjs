#!/usr/bin/env node
// Renders the profile cards to PNG with headless Chrome.
// Run: node scripts/render.mjs
//
// Cards are authored at 900 CSS px -- the width a GitHub README column
// actually renders at -- so nothing gets downscaled into fuzzy text.
//
// Each card is measured first (the page reports its own content height and
// any element that escaped the frame), then screenshotted at 2x. A layout
// mistake fails the run instead of shipping clipped text.

import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { DISPLAY, MONO, SANS, THEMES } from "./theme.mjs";

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const BUILD = join(ROOT, ".build");
const ASSETS = join(ROOT, "assets");
const DATA = JSON.parse(readFileSync(join(ROOT, "data", "profile.json"), "utf8"));

// `weeks` is [{ date, n }[]]; tolerate an older [{ days: [...] }] shape too.
const WEEKS = DATA.weeks.map((w) => ({ days: Array.isArray(w) ? w : w.days }));

// Brand icons, cached by scripts/icons.mjs. Each entry is the inner markup of a
// 256x256 tile, so it drops straight into a card at whatever size we draw.
const ICONS = (() => {
  const p = join(BUILD, "icons", "manifest.json");
  if (!existsSync(p)) throw new Error("no icon cache -- run `npm run icons` first");
  return JSON.parse(readFileSync(p, "utf8"));
})();

// GitHub language name -> skillicons slug. Languages without a brand mark
// (Assembly, Makefile, ...) keep their colour dot instead.
const LANG_SLUGS = {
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
};

// Draw a cached brand tile at `size` CSS px.
function icon(slug, size, theme) {
  const body = ICONS.bodies[theme]?.[slug] ?? ICONS.bodies.dark?.[slug];
  if (!body) return "";
  return `<svg width="${size}" height="${size}" viewBox="0 0 256 256"
    style="display:block;border-radius:${(size * 0.15).toFixed(2)}px;flex:0 0 auto">${body}</svg>`;
}

const W = 900;
const PAD = 38;

const num = (n) => (typeof n === "number" ? n.toLocaleString("en-US") : String(n ?? ""));
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

function baseCss(t) {
  return `
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body { width: ${W}px; overflow: hidden; background: ${t.bg}; }
  body { color: ${t.ink}; font-family: ${SANS}; -webkit-font-smoothing: antialiased; }
  .card { position: relative; width: ${W}px; overflow: hidden; background: ${t.bg}; }
  .label { font-family: ${MONO}; font-size: 10px; letter-spacing: .2em; text-transform: uppercase; color: ${t.dim}; }
  .num { font-variant-numeric: tabular-nums; }
  `;
}

// `h` of null renders unsized so the card can be measured.
function page(t, h, body) {
  const sizing = h
    ? `html, body { height: ${h}px; } .card { height: ${h}px; }`
    : `html, body { min-height: 1px; } .card { min-height: 1px; }`;
  return `<!doctype html><html><head><meta charset="utf-8"><title>pending</title>
<style>${baseCss(t)}${sizing}</style></head>
<body><div class="card">${body}</div>
<script>
  window.addEventListener("load", () => {
    const card = document.querySelector(".card");
    const cb = card.getBoundingClientRect();
    const bad = [];
    card.querySelectorAll("*:not(.deco):not(.deco *)").forEach((el) => {
      const b = el.getBoundingClientRect();
      if (!b.width && !b.height) return;
      if (b.right > cb.right + .5 || b.bottom > cb.bottom + .5 || b.left < cb.left - .5 || b.top < cb.top - .5) {
        const cls = typeof el.className === "string" && el.className ? "." + el.className.split(" ")[0] : el.tagName.toLowerCase();
        bad.push(cls + "[" + Math.round(b.left) + "," + Math.round(b.top) + " " + Math.round(b.width) + "x" + Math.round(b.height) + "]");
      }
    });
    document.title = (bad.length ? "OVERFLOW " + bad.join(" ") : "OK") + "|H=" + Math.ceil(cb.height);
  });
</script></body></html>`;
}

// --- avatar -----------------------------------------------------------------
const AVATAR = (() => {
  const p = join(BUILD, "avatar.png");
  return existsSync(p) ? "data:image/png;base64," + readFileSync(p).toString("base64") : null;
})();
const initials = (DATA.user.name || DATA.user.login)
  .split(/\s+/)
  .slice(-2)
  .map((w) => w[0])
  .join("")
  .toUpperCase();

// --- hero -------------------------------------------------------------------
function hero(t) {
  const u = DATA.user;
  const roles = ["reverse engineering", "ai infrastructure", "developer tooling"];
  const body = `
  <div style="padding:2px">
  <div style="position:relative;border:1px solid ${t.line};border-radius:14px;overflow:hidden;background:${t.bg}">
    <div style="position:absolute;left:0;right:0;top:0;height:2px;
                background:linear-gradient(90deg,${t.amber},#58A6FF 55%,transparent 92%)"></div>
    <div class="deco" style="position:absolute;inset:0;overflow:hidden">
      <div style="position:absolute;left:-140px;top:-190px;width:560px;height:560px;border-radius:50%;
                  background:radial-gradient(closest-side,${t.glow},transparent 72%)"></div>
      <div style="position:absolute;right:-100px;bottom:-160px;width:440px;height:440px;border-radius:50%;
                  background:radial-gradient(closest-side,${t.glow2},transparent 72%)"></div>
      <div style="position:absolute;inset:0;
                  background-image:linear-gradient(${t.grid} 1px,transparent 1px),linear-gradient(90deg,${t.grid} 1px,transparent 1px);
                  background-size:36px 36px;
                  -webkit-mask-image:linear-gradient(100deg,transparent 32%,black 100%)"></div>
      <svg width="400" height="310" viewBox="0 0 400 310" fill="none"
           style="position:absolute;right:0;top:0;opacity:0.72">
        <defs>
          <linearGradient id="wire-${t.name}" x1="40" y1="250" x2="356" y2="96" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color="${t.line}"/>
            <stop offset="65%" stop-color="${t.line}"/>
            <stop offset="100%" stop-color="${t.amber}" stop-opacity="0.9"/>
          </linearGradient>
        </defs>
        <path d="M40 256 L140 256 Q166 256 166 230 L166 124 Q166 98 192 98 L356 98"
              stroke="url(#wire-${t.name})" stroke-width="2"/>
        <path d="M166 132 Q166 168 140 168 L84 168" stroke="${t.line}" stroke-width="1.75"/>
        <path d="M236 98 L236 54 Q236 36 254 36 L336 36" stroke="${t.lineSoft}" stroke-width="1.5" stroke-dasharray="4 4"/>
        <circle cx="40" cy="256" r="5.5" fill="${t.bg}" stroke="${t.amber}" stroke-width="2.2"/>
        <circle cx="140" cy="256" r="5" fill="${t.bg}" stroke="${t.line}" stroke-width="2"/>
        <circle cx="166" cy="168" r="5" fill="${t.bg}" stroke="${t.line}" stroke-width="2"/>
        <circle cx="356" cy="98" r="11" fill="${t.amber}" fill-opacity="0.18"/>
        <circle cx="356" cy="98" r="5.5" fill="${t.amber}"/>
      </svg>

      <!-- Mini telemetry terminal on right -->
      <div style="position:absolute;right:${PAD}px;top:26px;width:248px;border:1px solid ${t.line};
                  border-radius:10px;background:${t.panel};padding:11px 14px;
                  box-shadow:0 8px 24px rgba(0,0,0,0.16)">
        <div style="display:flex;align-items:center;justify-content:space-between;padding-bottom:8px;border-bottom:1px solid ${t.lineSoft}">
          <div style="display:flex;gap:5px">
            <span style="width:7px;height:7px;border-radius:50%;background:#FF5F56"></span>
            <span style="width:7px;height:7px;border-radius:50%;background:#FFBD2E"></span>
            <span style="width:7px;height:7px;border-radius:50%;background:#27C93F"></span>
          </div>
          <span style="font-family:${MONO};font-size:9px;color:${t.dim};letter-spacing:.08em">donyst@vn ~ %</span>
        </div>
        <div style="margin-top:9px;font-family:${MONO};font-size:10px;line-height:1.7;color:${t.muted}">
          <div><span style="color:${t.amber}">$</span> focus <span style="color:${t.ink}">AI gateways &amp; RE</span></div>
          <div><span style="color:${t.amber}">$</span> stack <span style="color:${t.ink}">Rust &#183; Go &#183; TS</span></div>
          <div style="display:flex;align-items:center;gap:6px">
            <span style="color:${t.amber}">$</span> status
            <span style="display:inline-flex;align-items:center;gap:5px;color:${t.emerald}">
              <span style="width:6px;height:6px;border-radius:50%;background:${t.emerald}"></span>shipping
            </span>
          </div>
        </div>
      </div>
    </div>

    <div style="position:relative;padding:34px ${PAD}px 32px">
      <div style="display:flex;align-items:center;gap:22px;max-width:560px">
        <div style="position:relative;width:104px;height:104px;border-radius:50%;padding:3px;flex:0 0 auto;
                    background:linear-gradient(145deg,${t.amber},#58A6FF 55%,${t.lineSoft} 88%);
                    box-shadow:0 0 0 1px ${t.line}, 0 8px 24px rgba(0,0,0,0.22)">
          ${AVATAR
            ? `<img src="${AVATAR}" style="width:98px;height:98px;border-radius:50%;display:block;object-fit:cover">`
            : `<div style="width:98px;height:98px;border-radius:50%;display:flex;align-items:center;justify-content:center;
                           font:700 34px ${DISPLAY};color:${t.amber}">${initials}</div>`}
          <div style="position:absolute;right:4px;bottom:4px;width:15px;height:15px;border-radius:50%;
                      background:${t.emerald};border:3px solid ${t.bg}"></div>
        </div>
        <div style="min-width:0">
          <div style="display:flex;align-items:center;gap:9px">
            <span style="font-family:${MONO};font-size:13px;color:${t.amber};letter-spacing:.02em">@${esc(u.login)}</span>
            <span style="font-family:${MONO};font-size:9px;letter-spacing:.12em;text-transform:uppercase;
                         padding:2px 8px;border-radius:4px;background:${t.panelAlt};border:1px solid ${t.line};color:${t.muted}">
              since ${esc(u.joined.slice(0, 4))}
            </span>
          </div>
          <div style="margin-top:5px;font:700 38px/1.06 ${DISPLAY};letter-spacing:-.03em">${esc(u.name)}</div>
          <div style="margin-top:9px;font-size:12.5px;color:${t.muted};display:flex;align-items:center;gap:8px">
            <span>${esc(u.location || "Vietnam")}</span>
            <span style="color:${t.dim}">&#183;</span>
            <span style="color:${t.ink};font-family:${MONO};font-size:11.5px">${esc((u.website || "").replace(/^https?:\/\//, ""))}</span>
            <span style="color:${t.dim}">&#183;</span>
            <span style="font-family:${MONO};font-size:11px;color:${t.dim}">UTC+7</span>
          </div>
        </div>
      </div>

      <div style="margin-top:22px;max-width:610px;font-size:17px;line-height:1.6;color:${t.muted}">
        I reverse-engineer undocumented APIs and rebuild them as
        <span style="color:${t.ink};font-weight:500;border-bottom:1.5px solid ${t.amberBorder};padding-bottom:1px">AI gateways, Git tooling and automation</span> that ship.
      </div>

      <div style="margin-top:22px;display:flex;align-items:center;gap:8px">
        ${roles
          .map(
            (r, i) => `<span style="display:inline-flex;align-items:center;gap:7px;font-family:${MONO};font-size:10px;letter-spacing:.13em;text-transform:uppercase;
              padding:7px 13px;border-radius:999px;white-space:nowrap;
              color:${i === 0 ? t.amber : t.muted};
              background:${i === 0 ? t.amberSoft : t.panel};
              border:1px solid ${i === 0 ? t.amberBorder : t.line}">
              <span style="width:5px;height:5px;border-radius:50%;background:${i === 0 ? t.amber : t.dim}"></span>
              ${r}</span>`,
          )
          .join("")}
      </div>
    </div>
  </div>
  </div>`;
  return { name: "hero", body };
}

// --- rank + counters --------------------------------------------------------
function signal(t) {
  const rank = DATA.rank.grade || "B-";
  const pct = Number.parseFloat(String(DATA.rank.percentile || "0").replace("%", "")) || 0;
  const r = 28;
  const c = 2 * Math.PI * r;
  const cells = [
    { label: "commits", value: num(DATA.totals.authored), sub: "authored &#183; all time", accent: t.amber, bar: 84 },
    { label: "stars", value: num(DATA.totals.stars), sub: "on public repos", accent: "#E3B341", bar: 62 },
    { label: "followers", value: num(DATA.user.followers), sub: "and counting", accent: "#58A6FF", bar: 68 },
    { label: "repos", value: num(DATA.totals.allRepos), sub: `${DATA.totals.publicRepos} public &#183; ${DATA.totals.prs} PRs`, accent: t.emerald, bar: 76 },
  ];
  const body = `
  <div style="padding:2px">
  <div style="display:flex;align-items:center;padding:24px 32px;border:1px solid ${t.line};border-radius:12px;background:${t.panel}">
    <div style="display:flex;align-items:center;gap:16px;flex:0 0 242px">
      <svg width="74" height="74" viewBox="0 0 74 74" style="flex:0 0 auto">
        <circle cx="37" cy="37" r="34" fill="none" stroke="${t.line}" stroke-width="1" stroke-dasharray="2 3"/>
        <circle cx="37" cy="37" r="${r}" fill="none" stroke="${t.lineSoft}" stroke-width="6"/>
        <circle cx="37" cy="37" r="${r}" fill="none" stroke="${t.amber}" stroke-width="6" stroke-linecap="round"
                stroke-dasharray="${c.toFixed(2)}" stroke-dashoffset="${(c * (1 - pct / 100)).toFixed(2)}"
                transform="rotate(-90 37 37)"/>
        <text x="37" y="37.5" text-anchor="middle" dominant-baseline="central"
              fill="${t.ink}" style="font:700 21px ${DISPLAY}">${esc(rank)}</text>
      </svg>
      <div>
        <div class="label">github rank</div>
        <div style="margin-top:5px;font-size:13px;color:${t.muted}">
          top <span class="num" style="color:${t.ink};font-weight:600">${pct}%</span> of users
        </div>
        <div style="margin-top:6px;font-family:${MONO};font-size:9px;letter-spacing:.1em;color:${t.amber}">
          &#9679; ALL-TIME SCORE
        </div>
      </div>
    </div>
    ${cells
      .map(
        (cell) => `<div style="flex:1;min-width:0;padding-left:22px;border-left:1px solid ${t.line}">
          <div style="display:flex;align-items:center;gap:6px">
            <span style="width:6px;height:6px;border-radius:50%;background:${cell.accent}"></span>
            <div class="label">${cell.label}</div>
          </div>
          <div class="num" style="margin-top:8px;font:700 28px/1 ${DISPLAY};letter-spacing:-.02em">${cell.value}</div>
          <div style="margin-top:6px;font-size:11px;color:${t.dim};white-space:nowrap">${cell.sub}</div>
          <div style="margin-top:10px;height:3px;border-radius:2px;background:${t.lineSoft};overflow:hidden">
            <div style="width:${cell.bar}%;height:100%;background:${cell.accent};border-radius:2px"></div>
          </div>
        </div>`,
      )
      .join("")}
  </div>
  </div>`;
  return { name: "signal", body };
}

// --- languages --------------------------------------------------------------
function langs(t) {
  const items = DATA.languages.slice(0, 8);
  const total = items.reduce((s, l) => s + l.percent, 0) || 1;
  const body = `
  <div style="padding:26px ${PAD}px 28px">
    <div style="display:flex;align-items:baseline;justify-content:space-between">
      <div class="label">languages</div>
      <div style="font-family:${MONO};font-size:10px;color:${t.dim};letter-spacing:.06em">by bytes &#183; private repos included</div>
    </div>

    <div style="margin-top:15px;display:flex;height:12px;border-radius:6px;overflow:hidden;gap:2px;padding:2px;background:${t.panel};border:1px solid ${t.lineSoft}">
      ${items
        .map(
          (l) =>
            `<div style="flex:0 0 ${((l.percent / total) * 100).toFixed(3)}%;background:${l.color || t.dim};border-radius:3px"></div>`,
        )
        .join("")}
    </div>

    <div style="margin-top:16px;display:grid;grid-template-columns:repeat(4,1fr);gap:10px">
      ${items
        .map((l, idx) => {
          const slug = LANG_SLUGS[l.name];
          return `<div style="display:flex;align-items:center;gap:10px;padding:10px 12px;border-radius:8px;
                              background:${t.panel};border:1px solid ${t.lineSoft};min-width:0">
            ${slug
              ? icon(slug, 26, t.name)
              : `<div style="width:26px;height:26px;border-radius:6px;background:${l.color || t.dim};flex:0 0 auto;
                   display:flex;align-items:center;justify-content:center;
                   font:700 12px ${DISPLAY};color:#fff">${esc(l.name.slice(0, 1))}</div>`}
            <div style="min-width:0;flex:1">
              <div style="display:flex;align-items:center;justify-content:space-between;gap:4px">
                <span style="font-size:12px;font-weight:600;color:${t.ink};white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(l.name)}</span>
                ${idx < 3 ? `<span style="font-family:${MONO};font-size:8.5px;color:${t.amber}">#${idx + 1}</span>` : ""}
              </div>
              <div style="margin-top:3px;display:flex;align-items:center;gap:6px">
                <span style="width:6px;height:6px;border-radius:50%;background:${l.color || t.dim};flex:0 0 auto"></span>
                <span class="num" style="font-family:${MONO};font-size:10.5px;color:${t.muted}">${l.percent.toFixed(1)}%</span>
              </div>
            </div>
          </div>`;
        })
        .join("")}
    </div>
  </div>`;
  return { name: "langs", body };
}

// --- contribution heatmap ---------------------------------------------------
function activity(t) {
  const labelW = 34;
  const gap = 3;
  const weeks = WEEKS;
  const gridW = W - PAD * 2 - labelW - 8;
  const cell = (gridW - gap * (weeks.length - 1)) / weeks.length;
  const allDays = weeks.flatMap((w) => w.days);
  const max = Math.max(...allDays.map((d) => d.n), 1);
  const activeDays = allDays.filter((d) => d.n > 0).length;
  const level = (n) => (n === 0 ? 0 : n <= max * 0.08 ? 1 : n <= max * 0.25 ? 2 : n <= max * 0.6 ? 3 : 4);

  const months = [];
  let lastMonth = -1;
  weeks.forEach((w, i) => {
    const m = new Date(w.days[0].date + "T00:00:00Z").getUTCMonth();
    if (m !== lastMonth) {
      if (!months.length || i - months[months.length - 1].i >= 3) {
        months.push({
          i,
          name: new Date(Date.UTC(2024, m, 1)).toLocaleString("en-US", { month: "short", timeZone: "UTC" }),
        });
      }
      lastMonth = m;
    }
  });

  const avgActive = activeDays ? (DATA.totals.contributions / activeDays).toFixed(1) : "0";
  const body = `
  <div style="padding:2px">
  <div style="padding:24px 32px;border:1px solid ${t.line};border-radius:12px;background:${t.panel}">
    <div style="display:flex;align-items:center;justify-content:space-between">
      <div class="label">contributions</div>
      <div style="display:flex;align-items:center;gap:8px;font-family:${MONO};font-size:10px;color:${t.muted}">
        <span style="padding:3px 10px;border-radius:999px;background:${t.bg};border:1px solid ${t.line}">
          <strong class="num" style="color:${t.ink}">${num(DATA.totals.contributions)}</strong> last year
        </span>
        <span style="padding:3px 10px;border-radius:999px;background:${t.bg};border:1px solid ${t.line}">
          <strong class="num" style="color:${t.amber}">${activeDays}</strong> active days
        </span>
        <span style="padding:3px 10px;border-radius:999px;background:${t.amberSoft};border:1px solid ${t.amberBorder};color:${t.amber}">
          best streak <strong>${DATA.streaks.longest}d</strong>
        </span>
      </div>
    </div>

    <div style="margin:18px 0 0 ${labelW + 8}px;position:relative;height:13px">
      ${months
        .map(
          (m) =>
            `<span style="position:absolute;left:${(m.i * (cell + gap)).toFixed(1)}px;font-family:${MONO};font-size:9.5px;color:${t.dim}">${m.name}</span>`,
        )
        .join("")}
    </div>

    <div style="display:flex;margin-top:6px">
      <div style="width:${labelW}px;margin-right:8px;display:flex;flex-direction:column;gap:${gap}px">
        ${[0, 1, 2, 3, 4, 5, 6]
          .map(
            (i) =>
              `<div style="height:${cell.toFixed(1)}px;font-family:${MONO};font-size:8.5px;color:${t.dim};
                display:flex;align-items:center;justify-content:flex-end">${i === 1 ? "Mon" : i === 3 ? "Wed" : i === 5 ? "Fri" : ""}</div>`,
          )
          .join("")}
      </div>
      <div style="display:flex;gap:${gap}px">
      ${weeks
        .map(
          (w) => `<div style="display:flex;flex-direction:column;gap:${gap}px">
            ${w.days
              .map(
                (d) =>
                  `<div style="width:${cell.toFixed(1)}px;height:${cell.toFixed(1)}px;border-radius:2.5px;background:${t.heat[level(d.n)]}"></div>`,
              )
              .join("")}
          </div>`,
        )
        .join("")}
      </div>
    </div>

    <div style="display:flex;align-items:center;justify-content:space-between;margin-top:14px;padding-top:10px;border-top:1px solid ${t.lineSoft}">
      <div style="display:flex;align-items:center;gap:14px;font-family:${MONO};font-size:9.5px;color:${t.dim}">
        <span>peak day: <strong style="color:${t.ink}">${max}</strong> commits</span>
        <span>&#183;</span>
        <span>avg active day: <strong style="color:${t.ink}">${avgActive}</strong></span>
      </div>
      <div style="display:flex;align-items:center;gap:5px">
        <span style="font-family:${MONO};font-size:9.5px;color:${t.dim};margin-right:1px">less</span>
        ${t.heat.map((c) => `<span style="width:10px;height:10px;border-radius:2.5px;background:${c}"></span>`).join("")}
        <span style="font-family:${MONO};font-size:9.5px;color:${t.dim};margin-left:1px">more</span>
      </div>
    </div>
  </div>
  </div>`;
  return { name: "activity", body };
}

// --- stack ------------------------------------------------------------------
function stack(t) {
  const groups = [
    { label: "languages", slugs: ["ts", "js", "cs", "go", "py", "rust"] },
    { label: "runtime & ui", slugs: ["nodejs", "react", "tauri", "vite"] },
    { label: "infra & tools", slugs: ["docker", "git", "githubactions", "redis", "postgres", "nginx"] },
  ];
  const body = `
  <div style="padding:24px ${PAD}px 26px;display:flex;flex-direction:column;gap:14px">
    ${groups
      .map(
        (g) => `<div style="display:flex;align-items:center;gap:16px;padding:10px 14px;border-radius:9px;
                            background:${t.panel};border:1px solid ${t.lineSoft}">
          <div class="label" style="flex:0 0 104px;text-align:right;color:${t.muted}">${g.label}</div>
          <div style="width:1px;height:26px;background:${t.line}"></div>
          <div style="display:flex;gap:10px;align-items:center">
            ${g.slugs.map((s) => icon(s, 30, t.name)).join("")}
          </div>
        </div>`,
      )
      .join("")}
  </div>`;
  return { name: "stack", body };
}

// --- featured repositories --------------------------------------------------
function projects(t) {
  const picks = DATA.repos
    .filter((r) => r.stars > 0 || r.forks > 0)
    .sort((a, b) => b.stars * 2 + b.forks - (a.stars * 2 + a.forks))
    .slice(0, 4);
  if (!picks.length) return { name: "projects", body: "" };

  const body = `
  <div style="padding:26px ${PAD}px 26px">
    <div style="display:flex;align-items:baseline;justify-content:space-between">
      <div class="label">featured repos</div>
      <div style="font-family:${MONO};font-size:10px;color:${t.dim};letter-spacing:.06em">public &#183; by stars &amp; forks</div>
    </div>
    <div style="margin-top:16px;display:grid;grid-template-columns:1fr 1fr;gap:12px">
      ${picks
        .map((r, idx) => {
          const slug = LANG_SLUGS[r.lang];
          return `<div style="border:1px solid ${idx === 0 ? t.amberBorder : t.line};border-radius:10px;padding:14px 16px;background:${t.panel};
                        display:flex;flex-direction:column;gap:9px;min-width:0;position:relative;overflow:hidden">
            <div style="position:absolute;left:0;top:0;bottom:0;width:3px;background:${r.color || t.amber}"></div>
            <div style="display:flex;align-items:center;gap:8px;padding-left:4px">
              ${slug ? icon(slug, 16, t.name) : `<span style="width:9px;height:9px;border-radius:50%;background:${r.color || t.dim}"></span>`}
              <span style="font-family:${MONO};font-size:12.5px;font-weight:600;color:${t.ink};
                           white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(r.name)}</span>
              ${idx === 0 ? `<span style="margin-left:auto;font-family:${MONO};font-size:8.5px;padding:2px 6px;border-radius:4px;
                                          background:${t.amberSoft};color:${t.amber};letter-spacing:.08em">TOP</span>` : ""}
            </div>
            <div style="font-size:11.5px;line-height:1.5;color:${t.muted};height:34px;overflow:hidden;padding-left:4px">
              ${esc((r.description || "No description yet.").slice(0, 92))}${(r.description || "").length > 92 ? "&hellip;" : ""}
            </div>
            <div style="display:flex;align-items:center;gap:10px;font-family:${MONO};font-size:10px;color:${t.dim};padding-left:4px">
              <span style="color:${t.ink}">&#9733; ${num(r.stars)}</span>
              <span>&#10696; ${num(r.forks)}</span>
              <span style="margin-left:auto;color:${t.muted}">${esc(r.lang || "--")}</span>
            </div>
          </div>`;
        })
        .join("")}
    </div>
  </div>`;
  return { name: "projects", body };
}

// --- focus --------------------------------------------------------------
function focus(t) {
  const columns = [
    {
      num: "01",
      k: "digging into",
      v: "Git internals &#183; porcelain=v1 -z edge cases &#183; process trees that refuse to die",
      slug: "git",
    },
    {
      num: "02",
      k: "shipping",
      v: "account-pooling proxies for AI coding agents &#183; the reliability work nobody films",
      slug: "go",
    },
    {
      num: "03",
      k: "writing",
      v: "protocol notes and reverse-engineering walkthroughs, published as they get cleaned up",
      slug: "js",
    },
  ];
  const body = `
  <div style="padding:26px ${PAD}px 26px">
    <div class="label">right now</div>
    <div style="margin-top:16px;display:grid;grid-template-columns:repeat(3,1fr);gap:12px">
      ${columns
        .map(
          (c) => `<div style="min-width:0;padding:14px 15px;border-radius:9px;background:${t.panel};border:1px solid ${t.lineSoft}">
            <div style="display:flex;align-items:center;gap:9px">
              ${icon(c.slug, 20, t.name)}
              <span style="font-family:${MONO};font-size:10px;letter-spacing:.14em;text-transform:uppercase;color:${t.amber}">${c.k}</span>
              <span style="margin-left:auto;font-family:${MONO};font-size:10px;color:${t.dim}">${c.num}</span>
            </div>
            <div style="margin-top:10px;font-size:11.5px;line-height:1.62;color:${t.muted}">${c.v}</div>
          </div>`,
        )
        .join("")}
    </div>
  </div>`;
  return { name: "focus", body };
}

// --- chrome plumbing --------------------------------------------------------
function chromeBin() {
  const hit = [
    process.env.CHROME_PATH,
    "C:/Program Files/Google/Chrome/Application/chrome.exe",
    "C:/Program Files (x86)/Google/Chrome/Application/chrome.exe",
    "C:/Program Files/Microsoft/Edge/Application/msedge.exe",
    "/usr/bin/google-chrome",
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser",
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  ]
    .filter(Boolean)
    .find((p) => existsSync(p));
  if (!hit) throw new Error("Chrome/Edge not found; set CHROME_PATH");
  return hit;
}

const CHROME = chromeBin();
const fileUrl = (p) => "file:///" + resolve(p).replace(/\\/g, "/");
const FLAGS = ["--headless=new", "--disable-gpu", "--hide-scrollbars", "--no-first-run", "--no-default-browser-check", "--disable-extensions"];

function measure(htmlPath) {
  const out = execFileSync(
    CHROME,
    [...FLAGS, "--virtual-time-budget=2500", "--dump-dom", fileUrl(htmlPath)],
    { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] },
  );
  const title = out.match(/<title>([^<]*)<\/title>/)?.[1] ?? "unknown|H=0";
  const [verdict, height] = title.split("|H=");
  return { verdict, height: Number(height) || 0 };
}

function screenshot(htmlPath, outPath, w, h) {
  execFileSync(
    CHROME,
    [...FLAGS, "--force-device-scale-factor=2", `--window-size=${w},${h}`,
     "--virtual-time-budget=2500", `--screenshot=${resolve(outPath)}`, fileUrl(htmlPath)],
    { stdio: "pipe" },
  );
}

// --- main -------------------------------------------------------------------
function main() {
  mkdirSync(BUILD, { recursive: true });
  mkdirSync(ASSETS, { recursive: true });

  const cards = [hero, signal, projects, langs, activity, focus, stack];
  const sizes = {};
  let failures = 0;

  // Pass 1: measure every card once (geometry is theme-independent).
  for (const card of cards) {
    const { name, body } = card(THEMES.dark);
    const htmlPath = join(BUILD, `${name}-measure.html`);
    writeFileSync(htmlPath, page(THEMES.dark, null, body));
    const { verdict, height } = measure(htmlPath);
    if (verdict !== "OK") {
      console.error(`  x ${name}: ${verdict}`);
      failures++;
    }
    sizes[name] = height;
    console.log(`  measured ${name.padEnd(9)} ${W}x${height}`);
  }

  if (failures) {
    console.error(`\n${failures} card(s) escape the frame -- fix layout before committing.`);
    process.exit(1);
  }

  // Pass 2: render both themes at the measured height.
  for (const [themeName, t] of Object.entries(THEMES)) {
    for (const card of cards) {
      const { name, body } = card(t);
      const htmlPath = join(BUILD, `${name}-${themeName}.html`);
      const pngPath = join(ASSETS, `${name}-${themeName}.png`);
      writeFileSync(htmlPath, page(t, sizes[name], body));
      screenshot(htmlPath, pngPath, W, sizes[name]);
      console.log(`  ok assets/${name}-${themeName}.png`);
    }
  }

  console.log(`\nrendered ${cards.length * Object.keys(THEMES).length} images (${W}px logical, 2x)`);
}

main();
