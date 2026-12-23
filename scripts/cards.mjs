// Every card on the profile. Each function returns { h, alt, body, frame? }.
import { GAP, half, slot } from "./layout.mjs";
import { ICONS, word } from "./pixel-font.mjs";
import { box, cells, clip, line, logo, pixels, textWidth, wave, wrap } from "./svg.mjs";

const PAD = 28;
const num = (n) => n.toLocaleString("en-US");
const host = (url) => url.replace(/^https?:\/\//, "").replace(/\/$/, "");
const day = (iso, opts = { day: "numeric", month: "short", year: "numeric" }) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", { ...opts, timeZone: "UTC" }).replace("Sept", "Sep");

const heading = (c, icon, label, x = PAD, y = 26) =>
  pixels(ICONS[icon], x, y, 3, c.t.accent, 0.5) + c.text(x + 34, y + 18, label, 21);
// The little heat ramp that signs off a card's top-right corner.
const ramp = (c, right, y) =>
  [0, 0, 1, 1, 2, 2, 3, 3, 4].map((l, i) => wave(box(right - (9 - i) * 14 + 3, y, 11, 11, c.t.cells[l], 2), i * 0.09)).join("");

export function hero(c, { config, avatar }) {
  const { t } = c;
  const h = 292;
  const pitch = 235 / avatar.length;
  const portrait = [];
  for (let level = 0; level < t.tones.length; level++) {
    const pts = [];
    avatar.forEach((row, y) => [...row].forEach((v, x) => +v === level && pts.push([PAD + x * pitch, PAD + y * pitch])));
    portrait.push(cells(pts, +(pitch - 0.6).toFixed(2), t.tones[level]));
  }

  // Name on a dot-matrix board. Unlit cells get a fixed pseudo-random speckle
  // so rebuilding the same data gives the same file.
  const left = 292, right = W_RIGHT(c), top = 74;
  const rows = word(config.title);
  // At least one unlit column either side; the pitch then fills the full width.
  const cols = Math.max(29, rows[0].length + 2);
  const p = (right - left + 2.2) / cols;
  const start = Math.floor((cols - rows[0].length) / 2);
  const oy = top + (7 * 20.2 - 7 * p) / 2 - 4;
  let board = "";
  for (let x = 0; x < cols; x++) {
    const lit = [], quiet = t.cells.slice(0, 3).map(() => []);
    for (let y = 0; y < 7; y++) {
      const at = [left + x * p, oy + y * p];
      if (rows[y][x - start] === "1") lit.push(at);
      else {
        const n = (x * 73 + y * 151 + x * y * 37) % 23;
        quiet[n === 0 ? 2 : n < 4 ? 1 : 0].push(at);
      }
    }
    quiet.forEach((pts, i) => { if (pts.length) board += cells(pts, p - 2.2, t.cells[i]); });
    if (lit.length) board += `<g class="glow" fill="${t.cells[3]}" style="--c:${t.cells[3]};animation-delay:${(x * 0.07).toFixed(2)}s">${cells(lit, p - 2.2)}</g>`;
  }

  const site = host(config.website);
  const body = portrait.join("") + board +
    c.text(left, 54, ">_", 18, t.accent) + c.text(left + 34, 54, `@${config.login}`, 18, t.muted) + ramp(c, right, 42) +
    c.text(left, 238, config.role, 19) +
    pixels(ICONS.pin, left, 253, 2.2, t.accent, 0.4) + c.text(left + 24, 266, `${config.name} · ${config.location}`, 15, t.muted) +
    c.text(right - 22, 266, site, 15, t.accent, "end") + line("arrow", right - 16, 252, 17, t.accent);
  return { h, body, alt: `${config.name} (@${config.login}) — ${config.role} · ${config.location} · ${site}` };
}
const W_RIGHT = (c) => c.w - PAD;

export function commits(c, { data, config }) {
  const { t } = c;
  const right = W_RIGHT(c);
  const stamp = new Intl.DateTimeFormat("en-GB", { timeZone: config.timeZone, day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", hour12: false });
  const y0 = 82, step = 55, n = data.recent.length;
  let body = heading(c, "commits", "Recent commits") + c.text(right, 44, `$ git log --author=${config.login}`, 14, t.muted, "end");
  if (n > 1) body += box(PAD + 8.5, y0, 3, step * (n - 1), t.cells[2]);
  data.recent.forEach((k, i) => {
    const y = y0 + i * step;
    if (i === 0) body += `<rect class="ring" x="${PAD}" y="${y - 10}" width="20" height="20" rx="5" fill="none" stroke="${t.accent}" stroke-width="2"/>`;
    body += i === 0
      ? box(PAD + 2, y - 8, 16, 16, t.cells[3], 4) + box(PAD + 7, y - 3, 6, 6, t.bg, 1)
      : wave(box(PAD + 4, y - 6, 12, 12, t.cells[2], 3) + box(PAD + 7, y - 3, 6, 6, t.cells[3], 1), i * 0.35);
    body += c.text(62, y + 5, k.sha, 16, t.accent) + c.text(152, y + 5, clip(k.repo, 460, 16), 16) +
      c.text(right, y + 5, stamp.format(new Date(k.date)).replace(",", "").replace("Sept", "Sep"), 13, t.muted, "end") +
      c.text(152, y + 27, clip(k.message, right - 152, 14.5), 14.5, t.muted);
  });
  return { h: y0 + step * (n - 1) + 52, body, alt: `Recent public commits — ${data.recent.map((k) => `${k.sha} ${k.repo}: ${k.message}`).join(". ")}` };
}

export function stack(c, { config }) {
  const { t } = c;
  const items = config.stack, per = 5, gap = 12;
  const w = (c.w - PAD * 2 - gap * (per - 1)) / per, th = 104;
  let body = heading(c, "stack", "Tech stack") + ramp(c, W_RIGHT(c), 31);
  items.forEach((name, i) => {
    const x = PAD + (i % per) * (w + gap), y = 68 + Math.floor(i / per) * (th + gap), cx = x + w / 2;
    body += box(x, y, w, th, t.cells[0], 10) +
      // Simple Icons carries no C# mark, so names without one are set as text.
      (logo(name, cx - 21, y + 17, 42, t.ink) ?? c.text(cx, y + 51, name, 36, t.ink, "middle")) +
      c.text(cx, y + 86, name, 15, t.ink, "middle");
  });
  const rows = Math.ceil(items.length / per);
  return { h: 68 + rows * th + (rows - 1) * gap + PAD, body, alt: `Tech stack — ${items.join(", ")}` };
}

// Stats and languages share one image so the pair always lines up with the
// full-width cards above and below.
export function numbers(c, { data }) {
  const { t } = c;
  const h = 300, w = half(c.w), x2 = w + GAP;
  const frame = [0, x2].map((x) => box(x + 1, 1, w - 2, h - 2, t.bg, 16, ` stroke="${t.border}" stroke-width="1.5"`)).join("");

  // These four are unrelated units, so they are numerals, not bars on one scale.
  const { totals, user } = data;
  const tiles = [["Commits", totals.authored, "all time"], ["Repos", totals.allRepos, `${totals.publicRepos} public`], ["Stars", totals.stars, "public repos"], ["Followers", user.followers, "on GitHub"]];
  const tw = (w - 24 * 2 - 12) / 2, th = 98;
  let body = heading(c, "stats", "GitHub stats", 24, 24);
  tiles.forEach(([label, value, note], i) => {
    const x = 24 + (i % 2) * (tw + 12), y = 66 + Math.floor(i / 2) * (th + 12);
    const digits = word(num(value));
    const p = Math.min(5.6, (tw - 32) / digits[0].length);
    body += box(x, y, tw, th, t.cells[0], 10) +
      `<g class="glow" fill="${t.accent}" style="--c:${t.accent};animation-delay:${(i * 0.4).toFixed(1)}s">${pixels(digits, x + 16, y + 16, p, null, 0.8)}</g>` +
      c.text(x + 16, y + 82, label, 14) + c.text(x + tw - 14, y + 82, note, 11, t.muted, "end");
  });

  const langs = share(data.languages, 6);
  // Neighbours in the ramp order differ strongly in lightness; the legend also
  // lists languages in the same order the cells are filled.
  const fills = [t.cells[3], t.cells[2], t.cells[4], t.cells[1], t.ink, t.muted];
  const gx = x2 + 24, gy = 70, p = 20.4;
  body += heading(c, "langs", "Languages", gx, 24) + c.text(c.w - 24, 41, "by code size", 12, t.muted, "end");
  let at = 0;
  langs.forEach((l, i) => {
    const pts = Array.from({ length: l.cells }, (_, k) => [gx + ((at + k) % 10) * p, gy + Math.floor((at + k) / 10) * p]);
    at += l.cells;
    body += wave(cells(pts, p - 2.4, fills[i]), i * 0.3);
    const y = gy + 13 + i * 36;
    body += box(gx + 224, y - 11, 13, 13, fills[i], 3) + c.text(gx + 246, y, l.name, 14) + c.text(c.w - 24, y, `${l.percent}%`, 14, t.ink, "end");
  });
  return {
    h, frame, body,
    alt: `${tiles.map(([l, v, n]) => `${l} ${num(v)} (${n})`).join(", ")}. Languages by code size — ${langs.map((l) => `${l.name} ${l.percent}%`).join(", ")}`,
  };
}

// Top languages plus "Other", rounded so the 100 cells add up exactly.
export function share(languages, slots) {
  const top = languages.slice(0, slots - 1).map((l) => ({ name: l.name, raw: l.percent }));
  top.push({ name: "Other", raw: Math.max(0, 100 - top.reduce((s, l) => s + l.raw, 0)) });
  const out = top.map((l) => ({ ...l, cells: Math.floor(l.raw) }));
  const missing = 100 - out.reduce((s, l) => s + l.cells, 0);
  [...out].sort((a, b) => (b.raw % 1) - (a.raw % 1)).slice(0, missing).forEach((l) => l.cells++);
  return out.filter((l) => l.cells > 0).map(({ name, cells }) => ({ name, cells, percent: cells }));
}

export function runs(days) {
  const all = [];
  let cur = null;
  for (const d of days) {
    if (d.n > 0) (cur ??= all[all.push([]) - 1]).push(d.date);
    else cur = null;
  }
  const longest = all.reduce((a, b) => (b.length > a.length ? b : a), []);
  const last = all.at(-1) ?? [];
  // Today may still be empty; the streak ends only after a whole missed day.
  const alive = last.length > 0 && days.slice(-2).some((d) => d.date === last.at(-1));
  return { longest, current: alive ? last : [] };
}

export function streak(c, { data }) {
  const { t } = c;
  const h = 262, right = W_RIGHT(c);
  const days = data.weeks.flat();
  const busy = days.map((d) => d.n).filter(Boolean).sort((a, b) => a - b);
  const q = (f) => busy[Math.floor((busy.length - 1) * f)];
  const level = (n) => (n === 0 ? 0 : n <= q(0.25) ? 1 : n <= q(0.5) ? 2 : n <= q(0.8) ? 3 : 4);
  const gx = 66, gy = 92, p = (640 - gx) / data.weeks.length;
  let body = heading(c, "heat", "Contribution streak") + c.text(right, 44, "Past year", 14, t.muted, "end");

  let shown = -4, prevMonth = null;
  data.weeks.forEach((week, i) => {
    const month = week[0].date.slice(0, 7);
    if (month !== prevMonth && i - shown >= 4 && i < data.weeks.length - 2) {
      if (prevMonth !== null || +week[0].date.slice(8) <= 7) {
        body += c.text(gx + i * p, gy - 9, day(week[0].date, { month: "short" }), 11, t.muted);
        shown = i;
      }
    }
    prevMonth = month;
    const byLevel = t.cells.map(() => []);
    for (const d of week) byLevel[level(d.n)].push([gx + i * p, gy + new Date(`${d.date}T00:00:00Z`).getUTCDay() * p]);
    body += wave(byLevel.map((pts, l) => (pts.length ? cells(pts, +(p - 1.8).toFixed(2), t.cells[l]) : "")).join(""), i * 0.05);
  });
  ["Mon", "Wed", "Fri"].forEach((d, i) => { body += c.text(PAD, gy + (1 + i * 2) * p + 8.5, d, 11, t.muted); });

  const ly = gy + 7 * p + 26;
  body += c.text(gx, ly, `Updated ${day(days.at(-1).date)}`, 12, t.muted) + c.text(530, ly, "Less", 12, t.muted, "end") +
    t.cells.map((f, i) => box(538 + i * 14, ly - 10, 11, 11, f, 2)).join("") + c.text(612, ly, "More", 12, t.muted);

  const { longest, current } = runs(days);
  const span = (r) => (!r.length ? "No active streak" : r.length === 1 ? day(r[0]) : `${day(r[0], { day: "numeric", month: "short" })} – ${day(r.at(-1))}`);
  const facts = [
    ["Contributions", num(data.totals.contributions), `${day(days[0].date, { month: "short", year: "numeric" })} – ${day(days.at(-1).date, { month: "short", year: "numeric" })}`],
    ["Current streak", `${current.length}d`, span(current)],
    ["Longest streak", `${longest.length}d`, span(longest)],
  ];
  body += box(662, 66, 1.5, 168, t.border);
  facts.forEach(([label, value, note], i) => {
    const y = 84 + i * 60;
    body += c.text(684, y, label, 14) + c.text(right, y + 1, value, 19, t.accent, "end") + c.text(684, y + 20, note, 12, t.muted);
  });
  return { h, body, alt: facts.map(([l, v, n]) => `${l} ${v} (${n})`).join(". ") };
}

export function projects(c, { config }) {
  return { h: 74, body: heading(c, "projects", "Current projects") + ramp(c, W_RIGHT(c), 31), alt: `Current projects — ${config.projects.map((p) => p.name).join(", ")}` };
}

// A project is one body image with its row of buttons directly beneath. They
// are separate images because each button needs its own link.
const BODY_H = 208, ACTION_H = 66;
export function project(c, { data }, p, side) {
  const { t } = c;
  const w = half(c.w * 2), x = slot(c.w * 2, 2, side).x, right = x + w - 24;
  const badgeW = textWidth(p.badge, 11) + 18, tx = x + 88;
  const repo = p.repo && data.repos.find((r) => r.name === p.repo);
  if (p.repo && !repo) throw new Error(`project "${p.name}": no public repository "${p.repo}" in data/profile.json`);
  const facts = [["STACK", p.stack]];
  if (repo) {
    facts.push(["PUSHED", day(repo.pushedAt)]);
    if (repo.stars || repo.forks) facts.push(["STARS", `${num(repo.stars)} · ${num(repo.forks)} fork${repo.forks === 1 ? "" : "s"}`]);
  }
  else facts.push(["REPO", "Private"], ["STATUS", p.status]);

  const size = Math.min(18, Math.floor((right - badgeW - 10 - tx) / ([...p.name].length * 0.6) * 2) / 2);
  const body = box(x + 24, 26, 50, 50, t.cells[0], 10) + pixels(ICONS[p.icon], x + 31, 33, 4, t.accent, 0.7) +
    c.text(tx, 43, p.name, size) + box(right - badgeW, 26, badgeW, 23, t.cells[0], 5) + c.text(right - badgeW / 2, 41.5, p.badge, 11, t.accent, "middle") +
    wrap(p.description, right - tx, 13, 3).map((l, i) => c.text(tx, 68 + i * 19, l, 13, t.muted)).join("") +
    facts.map(([k, v], i) => c.text(tx, 144 + i * 23, k, 12, t.accent) + c.text(tx + 64, 144 + i * 23, v, 12)).join("");
  const frame = `<path d="M${x + 1} ${BODY_H}V17a16 16 0 0116-16H${x + w - 17}a16 16 0 0116 16V${BODY_H}" fill="${t.bg}" stroke="${t.border}" stroke-width="1.5"/>`;
  return { h: BODY_H, frame, body, alt: `${p.name} (${p.badge}) — ${p.description} ${facts.map(([k, v]) => `${k[0]}${k.slice(1).toLowerCase()}: ${v}`).join(". ")}` };
}

export function action(c, _, p, side, i) {
  const { t } = c;
  const n = p.actions.length, a = p.actions[i];
  const full = c.w * n * 2, w = half(full), shift = i * c.w; // drawn in card space, shown through this slice
  const x = slot(full, 2, side).x - shift, h = ACTION_H, gap = 12;
  const bw = (w - 48 - gap * (n - 1)) / n, bx = x + 24 + i * (bw + gap), by = 6, bh = 38;
  const frame = `<path d="M${x + 1} -4V${h - 17}a16 16 0 0016 16H${x + w - 17}a16 16 0 0016-16V-4" fill="${t.bg}" stroke="${t.border}" stroke-width="1.5"/>`;
  const color = a.url ? t.ink : t.muted, size = 14, tw = textWidth(a.label, size) + 25;
  const ix = bx + (bw - tw) / 2, iy = by + 11;
  const mark = !a.url ? line("lock", ix, iy, 16, color) : a.label === "GitHub" ? logo("github", ix, iy, 16, color) : line("open", ix, iy, 16, color);
  const body = box(bx, by, bw, bh, a.url ? t.cells[0] : "none", 8, ` stroke="${a.url ? t.cells[2] : t.border}" stroke-width="1.2"`) + mark + c.text(ix + 25, by + 24, a.label, size, color);
  return { h, frame, body, alt: `${p.name} — ${a.label}` };
}

export function link(c, { config }, l, i) {
  const { t } = c;
  const n = config.links.length, h = 64;
  const { x, w } = slot(c.w * n, n, i);
  const size = 18, tw = textWidth(l.name, size) + 38, ix = x + (w - tw) / 2;
  const mark = logo(l.icon, ix, 20, 24, t.accent) ?? line(l.icon === "globe" ? "globe" : "open", ix, 20, 24, t.accent);
  return { h, frame: box(x + 1, 1, w - 2, h - 2, t.bg, 14, ` stroke="${t.border}" stroke-width="1.5"`), body: mark + c.text(ix + 38, 38, l.name, size), alt: l.name };
}

export function footer(c) {
  const { t } = c;
  const n = 26;
  const bar = Array.from({ length: n }, (_, i) => wave(box(294 + i * 13, 28, 10.5, 10.5, t.cells[i < 10 ? 2 : i < 21 ? 3 : 4], 2), i * 0.08)).join("");
  return {
    h: 68, alt: "git push origin main — Everything up-to-date",
    body: c.text(PAD, 40, "$", 16, t.accent) + c.text(PAD + 22, 40, "git push origin main", 16) + bar + c.text(W_RIGHT(c), 40, "Everything up-to-date", 16, t.ink, "end"),
  };
}
