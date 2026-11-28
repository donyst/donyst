// Composes the cards into a GitHub-profile-page mock so the README can be
// reviewed before it is pushed. Output: assets/preview-dark.png / -light.png
//
// Run: node scripts/preview.mjs

import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const ASSETS = join(ROOT, "assets");
const BUILD = join(ROOT, ".build");
const DATA = JSON.parse(readFileSync(join(ROOT, "data", "profile.json"), "utf8"));

const PAGE_W = 980;
const GUTTER = 40;
const CONTENT_W = PAGE_W - GUTTER * 2;

const num = (n) => (typeof n === "number" ? n.toLocaleString("en-US") : String(n ?? ""));
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

function img(name, theme) {
  const p = join(ASSETS, `${name}-${theme}.png`);
  if (!existsSync(p)) throw new Error(`missing ${p} -- run scripts/render.mjs first`);
  return `<img class="card" src="data:image/png;base64,${readFileSync(p).toString("base64")}" width="${CONTENT_W}">`;
}

const PALETTES = {
  dark: {
    page: "#0D1117",
    border: "#30363D",
    borderSoft: "#21262D",
    ink: "#E6EDF3",
    text: "#C9D1D9",
    muted: "#7D8590",
    link: "#4493F8",
    head: "#151A21",
    tabBg: "#30363D",
    accent: "#F78166",
  },
  light: {
    page: "#FFFFFF",
    border: "#D1D9E0",
    borderSoft: "#E4E9EE",
    ink: "#1F2328",
    text: "#424A53",
    muted: "#59636E",
    link: "#0969DA",
    head: "#F6F8FA",
    tabBg: "#DDE3E9",
    accent: "#FD8C73",
  },
};

function chips(p) {
  const items = [
    ["followers", num(DATA.user.followers)],
    ["following", num(DATA.user.following)],
    ["stars", num(DATA.totals.stars)],
    ["commits", num(DATA.totals.authored)],
  ];
  return items.map(([t, v]) => `<span class="chip"><b>${v}</b> ${t}</span>`).join("");
}

function repoCard(p, name, color, desc, meta) {
  return `<a class="repo">
    <div class="repo-name"><span class="dot" style="background:${color}"></span>${esc(name)}</div>
    <div class="repo-desc">${esc(desc)}</div>
    <div class="repo-meta">${meta}</div>
  </a>`;
}

function build(theme) {
  const p = PALETTES[theme];
  const avatarPath = join(BUILD, "avatar.png");
  const avatar = existsSync(avatarPath) ? `data:image/png;base64,${readFileSync(avatarPath).toString("base64")}` : null;

  const body = `
<div class="gh">
  <div class="gh-top">
    <div class="gh-avatar">${avatar ? `<img src="${avatar}" alt="">` : ""}</div>
    <div class="gh-id">
      <div class="gh-name">${esc(DATA.user.name)}</div>
      <div class="gh-login">${esc(DATA.user.login)}</div>
      <div class="gh-bio">reverse engineering &middot; ai infrastructure &middot; developer tooling</div>
      <div class="gh-chips">${chips(p)}</div>
    </div>
  </div>
  <div class="gh-tabs">
    <span class="tab on">Overview</span>
    <span class="tab">Repositories <b>${DATA.totals.publicRepos}</b></span>
    <span class="tab">Projects</span>
    <span class="tab">Packages</span>
    <span class="tab">Stars <b>${DATA.totals.stars}</b></span>
  </div>

  <div class="readme">
    <div class="readme-head">
      <span class="readme-file">README.md</span>
      <span class="spacer"></span>
      <span class="btn">Raw</span><span class="btn">Blame</span>
    </div>
    <div class="readme-body">
      ${img("hero", theme)}
      <div class="badges">
        <span class="badge">donixdev.com &middot; visit</span>
        <span class="badge">followers ${DATA.user.followers}</span>
        <span class="badge">public repos ${DATA.totals.publicRepos}</span>
      </div>
      <div class="rule"></div>
      <h3>The short version</h3>
      <p>I'm <b>Äá»“ng</b> â€” a full-stack engineer from Vietnam. Most of my time goes into taking apart
      undocumented APIs (<i>CapCut, TikTok Live, Google Sound Search, Messenger</i>) and putting them back
      together as typed clients, reverse proxies and tools other people can actually build on.</p>
      <p>Lately that means <b>AI infrastructure</b> â€” gateways that pool accounts, route models and keep
      coding agents untethered from a single provider â€” and a <b>native Git client for Windows</b>
      written in Rust + Tauri.</p>
      ${img("signal", theme)}
      ${img("projects", theme)}
      <h3>What I'm building</h3>
      <table class="tbl">
        <tr>
          <td><b>KiroPool</b> <code>Go</code><br><span class="muted">Pooled Kiro accounts behind one endpoint for coding agents.</span></td>
          <td><b>commit-plus /win</b> <code>Rust</code> <code>Tauri</code><br><span class="muted">Native Git client, built against the macOS test suite as spec.</span></td>
        </tr>
        <tr>
          <td><b>netvein</b> <code>TypeScript</code><br><span class="muted">CDP wire-traffic MCP server, zero DOM bloat.</span></td>
          <td><b>reverse-vault</b> <code>notes</code><br><span class="muted">VM deobfuscation, anti-bot solvers, protocol captures.</span></td>
        </tr>
      </table>
      ${img("langs", theme)}
      ${img("activity", theme)}
      ${img("focus", theme)}
      ${img("stack", theme)}
      <h3>Worth a look</h3>
      <div class="repos">
        ${repoCard(p, "kiro-cli-pool-proxy", "#00ADD8", "Reverse proxy that pools multiple Kiro accounts behind one endpoint.", "&#9733; 11 &middot; Go")}
        ${repoCard(p, "netvein", "#3178C6", "Local-first Chrome CDP traffic MCP server for coding agents.", "TypeScript")}
        ${repoCard(p, "reverse-vault", "#F1E05A", "Curated reverse engineering notes and security research.", "&#9733; 1 &middot; JavaScript")}
        ${repoCard(p, "Mirai-Bot-V3", "#F1E05A", "A simple Facebook Messenger bot.", "&#9733; 7 &middot; 86 forks")}
      </div>
      <h3>Currently</h3>
      <ul>
        <li><b>Digging into:</b> Git internals, <code>porcelain=v1 -z</code> edge cases, Windows process trees that refuse to die</li>
        <li><b>Shipping:</b> account-pooling proxies for AI coding agents</li>
        <li><b>Writing:</b> protocol notes and RE walkthroughs in reverse-vault</li>
      </ul>
    </div>
  </div>
</div>`;

  return `<!doctype html><html><head><meta charset="utf-8"><title>preview</title><style>
* { box-sizing: border-box; margin: 0; padding: 0; }
html, body { width: ${PAGE_W}px; background: ${p.page}; }
body { font-family: -apple-system, "Segoe UI", Helvetica, Arial, sans-serif; color: ${p.ink}; -webkit-font-smoothing: antialiased; }
.gh { padding-bottom: 48px; }
.gh-top { display: flex; gap: 26px; padding: 34px ${GUTTER}px 22px; align-items: flex-start; }
.gh-avatar { width: 124px; height: 124px; border-radius: 50%; overflow: hidden; flex: 0 0 auto; box-shadow: 0 0 0 1px ${p.border}; }
.gh-avatar img { width: 100%; height: 100%; object-fit: cover; display: block; }
.gh-name { font-size: 25px; font-weight: 600; letter-spacing: -.01em; }
.gh-login { font-size: 19px; color: ${p.muted}; font-weight: 300; margin-top: 1px; }
.gh-bio { margin-top: 12px; font-size: 14.5px; }
.gh-chips { margin-top: 13px; display: flex; gap: 8px; flex-wrap: wrap; }
.chip { font-size: 12px; color: ${p.muted}; border: 1px solid ${p.border}; border-radius: 999px; padding: 3px 11px; }
.chip b { color: ${p.ink}; font-weight: 600; }
.gh-tabs { display: flex; gap: 6px; padding: 0 ${GUTTER}px; border-bottom: 1px solid ${p.border}; }
.tab { font-size: 13.5px; padding: 9px 10px 11px; color: ${p.muted}; display: flex; align-items: center; gap: 6px; }
.tab.on { color: ${p.ink}; border-bottom: 2px solid ${p.accent}; margin-bottom: -1px; }
.tab b { font-size: 10.5px; background: ${p.tabBg}; color: ${p.ink}; border-radius: 999px; padding: 1px 7px; font-weight: 600; }
.readme { margin: 24px ${GUTTER}px 0; border: 1px solid ${p.border}; border-radius: 8px; overflow: hidden; }
.readme-head { display: flex; align-items: center; gap: 6px; padding: 8px 14px; border-bottom: 1px solid ${p.border}; background: ${p.head}; }
.readme-file { font-size: 12px; font-weight: 600; }
.spacer { flex: 1; }
.btn { font-size: 11px; color: ${p.muted}; border: 1px solid ${p.border}; border-radius: 5px; padding: 2px 9px; }
.readme-body { padding: 28px 30px 36px; }
img.card { display: block; width: 100%; margin: 14px 0; }
.badges { display: flex; justify-content: center; gap: 8px; margin: 12px 0 0; }
.badge { font-size: 11px; color: ${p.muted}; border: 1px solid ${p.border}; border-radius: 4px; padding: 3px 10px; background: ${p.head}; }
.rule { height: 1px; background: ${p.border}; margin: 26px 0 4px; }
h3 { font-size: 18px; font-weight: 600; margin: 28px 0 12px; padding-bottom: 8px; border-bottom: 1px solid ${p.borderSoft}; }
p { font-size: 14.5px; line-height: 1.68; color: ${p.text}; margin: 10px 0; }
ul { margin: 10px 0 0 22px; }
li { font-size: 14.5px; line-height: 1.75; color: ${p.text}; }
code { font-family: "Cascadia Code", Consolas, monospace; font-size: 11.5px; background: ${p.head}; border: 1px solid ${p.borderSoft}; border-radius: 4px; padding: 1.5px 5px; color: ${p.link}; }
.tbl { width: 100%; border-collapse: collapse; margin: 6px 0 4px; }
.tbl td { width: 50%; vertical-align: top; padding: 13px 16px; border: 1px solid ${p.border}; font-size: 13px; line-height: 1.55; }
.muted { color: ${p.muted}; }
.repos { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; margin-top: 14px; }
.repo { display: block; border: 1px solid ${p.border}; border-radius: 8px; padding: 15px 17px; }
.repo-name { font-size: 14px; font-weight: 600; color: ${p.link}; display: flex; align-items: center; gap: 7px; }
.dot { width: 11px; height: 11px; border-radius: 50%; display: inline-block; }
.repo-desc { margin-top: 9px; font-size: 12.5px; line-height: 1.55; color: ${p.muted}; }
.repo-meta { margin-top: 12px; font-size: 11.5px; color: ${p.muted}; }
</style></head>
<body>${body}
<script>window.addEventListener("load", () => {
  document.title = "H=" + Math.ceil(document.body.getBoundingClientRect().height);
});</script>
</body></html>`;
}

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
    .find((path) => existsSync(path));
  if (!hit) throw new Error("Chrome/Edge not found; set CHROME_PATH");
  return hit;
}

const CHROME = chromeBin();
const FLAGS = ["--headless=new", "--disable-gpu", "--hide-scrollbars", "--no-first-run", "--no-default-browser-check", "--disable-extensions"];
const fileUrl = (p) => "file:///" + resolve(p).replace(/\\/g, "/");

mkdirSync(BUILD, { recursive: true });
mkdirSync(ASSETS, { recursive: true });

for (const theme of Object.keys(PALETTES)) {
  const htmlPath = join(BUILD, `preview-${theme}.html`);
  writeFileSync(htmlPath, build(theme));

  const dom = execFileSync(CHROME, [...FLAGS, "--virtual-time-budget=4000", "--dump-dom", fileUrl(htmlPath)], {
    encoding: "utf8",
  });
  const pageH = Number(dom.match(/<title>H=(\d+)<\/title>/)?.[1] ?? 0) || 2400;

  const out = join(ASSETS, `preview-${theme}.png`);
  execFileSync(
    CHROME,
    [...FLAGS, "--force-device-scale-factor=2", `--window-size=${PAGE_W},${pageH}`,
     "--virtual-time-budget=5000", `--screenshot=${resolve(out)}`, fileUrl(htmlPath)],
    { stdio: "pipe" },
  );
  console.log(`wrote assets/preview-${theme}.png (${PAGE_W}x${pageH})`);
}
