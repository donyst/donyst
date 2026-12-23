// Every card on the profile. Each function returns { h, alt, body, frame? }.
import { GAP, half, slot } from "./layout.mjs";
import { ICONS, word } from "./pixel-font.mjs";
import { anim, box, cells, clip, comet, line, logo, noise, pixels, rolling, textWidth, typed, wrap } from "./svg.mjs";

const PAD = 28;
const num = (n) => n.toLocaleString("en-US");
const host = (url) => url.replace(/^https?:\/\//, "").replace(/\/$/, "");
const day = (iso, opts = { day: "numeric", month: "short", year: "numeric" }) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", { ...opts, timeZone: "UTC" }).replace("Sept", "Sep");

const heading = (c, icon, label, x = PAD, y = 26) =>
  anim("rise", 0, pixels(ICONS[icon], x, y, 3, c.t.accent, 0.5) + c.text(x + 34, y + 18, label, 21));
// The little heat ramp that signs off a card's top-right corner.
const ramp = (c, right, y) =>
  [0, 0, 1, 1, 2, 2, 3, 3, 4].map((l, i) => anim("pop", i * 0.08, box(right - (9 - i) * 14 + 3, y, 11, 11, c.t.cells[l], 2))).join("");

export function hero(c, { config, avatar }) {
  const { t } = c;
  const h = 292;
  const pitch = 235 / avatar.length;
  // The portrait is a mosaic: 36 tiles tumble in from all over and lock together.
  const per = Math.ceil(avatar.length / 6);
  const tiles = Array.from({ length: 36 }, () => t.tones.map(() => []));
  avatar.forEach((row, y) => [...row].forEach((v, x) =>
    tiles[Math.floor(y / per) * 6 + Math.floor(x / per)][+v].push([PAD + x * pitch, PAD + y * pitch])));
  const portrait = tiles.map((tones, i) =>
    anim("fly", noise(i) * 0.95, tones.map((pts, l) => (pts.length ? cells(pts, +(pitch - 0.6).toFixed(2), t.tones[l]) : "")).join(""),
      { x: (noise(i + 40) - 0.35) * 260, y: (noise(i + 80) - 0.5) * 240, turn: `${Math.round((noise(i + 120) - 0.5) * 360)}deg` }));

  // Name on a dot-matrix board. Unlit cells get a fixed pseudo-random speckle
  // so rebuilding the same data gives the same file.
  const left = 292, right = W_RIGHT(c), top = 74;
  const rows = word(config.title);
  // At least one unlit column either side; the pitch then fills the full width.
  const cols = Math.max(29, rows[0].length + 2);
  const p = (right - left + 2.2) / cols;
  const start = Math.floor((cols - rows[0].length) / 2);
  const oy = top + (7 * 20.2 - 7 * p) / 2 - 4;
  const size = +(p - (p > 17 ? 3 : 2.3)).toFixed(2), r = +(size * 0.15).toFixed(2);
  let board = "", letters = "", rain = "";
  const all = [];
  for (let x = 0; x < cols; x++) {
    const lit = [], quiet = t.cells.slice(0, 3).map(() => []);
    for (let y = 0; y < 7; y++) {
      const at = [left + x * p, oy + y * p];
      const n = (x * 73 + y * 151 + x * y * 37) % 23;
      quiet[n < 2 ? 2 : n < 7 ? 1 : 0].push(at);
      if (rows[y][x - start] === "1") lit.push(at);
      all.push(at);
    }
    board += anim("rise", 0.012 * x, quiet.map((pts, i) => (pts.length ? cells(pts, size, t.cells[i], r) : "")).join(""));
    // Digital rain: a streak falls down every column and leaves its letter lit.
    const fall = 0.25 + noise(x + 200) * 1.1;
    rain += anim("rain", fall, box(left + x * p, oy - 4 * p, size, 4 * p, "url(#streak)"), { y: 11 * p });
    if (lit.length) letters += anim("pop", fall + 0.42, cells(lit, size, t.cells[3], r));
  }
  // A white glint crosses the board and returns, clipped to the squares.
  const glintW = 174, run = right - left + glintW + 20;
  const stops = [[0, 0], [0.32, 0.24], [0.5, 0.98], [0.68, 0.24], [1, 0]].map(([o, a]) => `<stop offset="${o}" stop-color="#fff" stop-opacity="${a}"/>`).join("");
  board += letters +
    `<defs><clipPath id="board">${cells(all, size, null, r)}</clipPath><linearGradient id="shine" x2="1" y2=".28">${stops}</linearGradient>` +
    `<linearGradient id="streak" x2="0" y2="1"><stop stop-color="${t.accent}" stop-opacity="0"/><stop offset=".7" stop-color="${t.accent}"/><stop offset="1" stop-color="${t.ink}"/></linearGradient></defs>` +
    `<g clip-path="url(#board)">${rain}${box(left - glintW - 10, oy - 6, glintW, 7 * p + 12, "url(#shine)", 0, ` class="glint" style="--run:${run.toFixed(1)}px"`)}</g>`;

  const site = host(config.website);
  const body = portrait.join("") + board +
    anim("rise", 0.12, c.text(left, 54, ">_", 18, t.accent) + c.text(left + 34, 54, `@${config.login}`, 18, t.muted)) + ramp(c, right, 42) +
    typed(c, 1.5, left, 238, config.role, 19) +
    anim("rise", 2, pixels(ICONS.pin, left, 253, 2.2, t.accent, 0.4) + c.text(left + 24, 266, `${config.name} · ${config.location}`, 15, t.muted)) +
    anim("slide", 2.1, c.text(right - 22, 266, site, 15, t.accent, "end") + line("arrow", right - 16, 252, 17, t.accent), { x: 30 });
  return { h, body, phase: 0, alt: `${config.name} (@${config.login}) — ${config.role} · ${config.location} · ${site}` };
}
const W_RIGHT = (c) => c.w - PAD;

export function commits(c, { data, config }) {
  const { t } = c;
  const right = W_RIGHT(c);
  const stamp = new Intl.DateTimeFormat("en-GB", { timeZone: config.timeZone, day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", hour12: false });
  const y0 = 82, step = 55, n = data.recent.length;
  let body = heading(c, "commits", "Recent commits") + c.text(right, 44, `$ git log --author=${config.login}`, 14, t.muted, "end");
  // The graph draws itself downwards: a segment, then the commit it leads to.
  const at = (i) => 0.12 + i * 0.23;
  for (let i = 1; i < n; i++) body += anim("draw", at(i) - 0.19, box(PAD + 8.5, y0 + (i - 1) * step, 3, step, t.cells[2]));
  // While the card holds, a signal travels down the finished graph.
  if (n > 1) body += anim("signal", 0, box(PAD + 7, y0, 6, 14, t.accent, 3), { y: step * (n - 1) - 14 });
  data.recent.forEach((k, i) => {
    const y = y0 + i * step;
    body += anim("ring", at(i), `<circle cx="${PAD + 10}" cy="${y}" r="11" fill="none" stroke="${t.accent}" stroke-width="2"/>`);
    body += anim("pop", at(i), i === 0
      ? box(PAD + 1.5, y - 8.5, 17, 17, t.cells[3], 3) + box(PAD + 6.5, y - 3.5, 7, 7, t.bg, 1)
      : box(PAD + 3.5, y - 6.5, 13, 13, t.cells[2], 2));
    body += anim("rise", at(i), c.text(62, y + 5, k.sha, 16, t.accent) + c.text(152, y + 5, clip(k.repo, 460, 16), 16) +
      c.text(right, y + 5, stamp.format(new Date(k.date)).replace(",", "").replace("Sept", "Sep"), 13, t.muted, "end")) +
      typed(c, at(i) + 0.25, 152, y + 27, clip(k.message, right - 162, 14.5), 14.5, t.muted);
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
    // Dealt like cards from a deck behind the heading.
    body += anim("fly", 0.1 + i * 0.12, box(x, y, w, th, t.cells[0], 10) +
      // Simple Icons carries no C# mark, so names without one are set as text.
      (logo(name, cx - 21, y + 17, 42, t.ink) ?? c.text(cx, y + 51, name, 36, t.ink, "middle")) +
      c.text(cx, y + 86, name, 15, t.ink, "middle"),
      { x: PAD + 10 - cx, y: 36 - (y + th / 2), turn: i % 2 ? "-50deg" : "40deg" });
  });
  const rows = Math.ceil(items.length / per);
  return { h: 68 + rows * th + (rows - 1) * gap + PAD, body, alt: `Tech stack — ${items.join(", ")}` };
}

// Stats and languages share one image so the pair always lines up with the
// full-width cards above and below.
export function numbers(c, { data }) {
  const { t } = c;
  const h = 300, w = half(c.w), x2 = w + GAP;
  const frame = [0, x2].map((x) => box(x + 1, 1, w - 2, h - 2, t.bg, 16, ` stroke="${t.border}" stroke-width="1.5"`) + comet(x + 1.5, 1.5, w - 3, h - 3, 16, t.accent, x ? 0.3 : 0)).join("");

  // Bricks fall into columns on a log scale (said on the card), because commits
  // and pull requests are three orders of magnitude apart. The exact value sits on top.
  const { totals, user } = data;
  const bars = [["Commits", totals.authored], ["Repos", totals.allRepos], ["Stars", totals.stars], ["Followers", user.followers], ["PRs", totals.prs]];
  const top = Math.log1p(Math.max(1, ...bars.map(([, v]) => v)));
  let body = heading(c, "stats", "GitHub stats", 24, 24) + c.text(w - 24, 41, "log scale", 12, t.muted, "end");
  bars.forEach(([label, value], i) => {
    const cx = 62 + i * 79.2, base = 238, rows = Math.ceil((Math.log1p(value) / top) * 10);
    for (let row = 0; row < rows; row++) for (let col = 0; col < 4; col++) {
      const shade = row === rows - 1 ? 4 : row >= rows * 0.46 ? 3 : 2;
      body += anim("drop", 0.08 + i * 0.12 + row * 0.081 + col * 0.026, cells([[cx - 27 + col * 14, base - row * 14]], 12, t.cells[shade], 2));
    }
    body += anim("rise", 0.1 + i * 0.12 + rows * 0.081, rolling(c, 0.2 + i * 0.12 + rows * 0.081, cx, base + 4 - rows * 14, num(value), 17, t.ink, "middle")) +
      c.text(cx, 274, label, 13, t.muted, "middle");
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
    // The grid winds outwards from its centre in a spiral.
    body += pts.map((pt) => {
      const dx = (pt[0] - gx) / p - 4.5, dy = (pt[1] - gy) / p - 4.5;
      const turn = (Math.atan2(dy, dx) + Math.PI) / (2 * Math.PI);
      return anim("pop", 0.1 + (Math.hypot(dx, dy) + turn) * 0.22, cells([pt], 17.6, fills[i], 2.6));
    }).join("");
    const y = gy + 13 + i * 36;
    body += anim("rise", 0.2 + i * 0.16, box(gx + 224, y - 11, 13, 13, fills[i], 3) + c.text(gx + 246, y, l.name, 14) + c.text(c.w - 24, y, `${l.percent}%`, 14, t.ink, "end"));
  });
  return {
    h, frame, body,
    alt: `${bars.map(([l, v]) => `${l} ${num(v)}`).join(", ")}. Languages by code size — ${langs.map((l) => `${l.name} ${l.percent}%`).join(", ")}`,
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
  let body = anim("rise", 0, `<g class="flame">${pixels(ICONS.heat, PAD, 26, 3, t.accent, 0.5)}</g>` + c.text(PAD + 34, 44, "Contribution streak", 21)) + c.text(right, 44, "Past year", 14, t.muted, "end");

  const { longest, current } = runs(days);
  // Days ripple outwards from the start of the longest run.
  const source = Math.max(0, data.weeks.findIndex((w) => w.some((d) => d.date === longest[0])));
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
    for (const d of week) {
      const row = new Date(`${d.date}T00:00:00Z`).getUTCDay();
      const x = gx + i * p, y = gy + row * p, size = +(p - 1.8).toFixed(2);
      body += anim("pop", 0.1 + 0.03 * Math.hypot(i - source, row - 3), cells([[x, y]], size, t.cells[level(d.n)], 1.7));
      // Once the grid is up, the longest run lights up day by day.
      const k = longest.indexOf(d.date);
      if (k >= 0) body += anim("flash", 1.5 + (1.2 * k) / longest.length, box(x, y, size, size, t.cells[4], 1.7, ` stroke="${t.ink}"`));
    }
  });
  ["Mon", "Wed", "Fri"].forEach((d, i) => { body += c.text(PAD, gy + (1 + i * 2) * p + 8.5, d, 11, t.muted); });

  const ly = gy + 7 * p + 26;
  body += c.text(gx, ly, `Updated ${day(days.at(-1).date)}`, 12, t.muted) + c.text(530, ly, "Less", 12, t.muted, "end") +
    t.cells.map((f, i) => box(538 + i * 14, ly - 10, 11, 11, f, 2)).join("") + c.text(612, ly, "More", 12, t.muted);

  const span = (r) => (!r.length ? "No active streak" : r.length === 1 ? day(r[0]) : `${day(r[0], { day: "numeric", month: "short" })} – ${day(r.at(-1))}`);
  const facts = [
    ["Contributions", num(data.totals.contributions), `${day(days[0].date, { month: "short", year: "numeric" })} – ${day(days.at(-1).date, { month: "short", year: "numeric" })}`],
    ["Current streak", `${current.length}d`, span(current)],
    ["Longest streak", `${longest.length}d`, span(longest)],
  ];
  body += box(662, 66, 1.5, 168, t.border);
  facts.forEach(([label, value, note], i) => {
    const y = 84 + i * 60;
    body += anim("rise", 0.4 + 0.36 * i, c.text(684, y, label, 14) + rolling(c, 0.5 + 0.36 * i, right, y + 1, value, 19, t.accent, "end") + c.text(684, y + 20, note, 12, t.muted));
  });
  return { h, body, alt: facts.map(([l, v, n]) => `${l} ${v} (${n})`).join(". ") };
}

export function projects(c, { config }) {
  const { t } = c;
  const body = anim("rise", 0, box(PAD - 2, 17, 152, 25, t.cells[0], 6) + c.text(PAD + 10, 34.5, "05 // FEATURED", 14.5, t.accent)) +
    typed(c, 0.25, PAD - 2, 80, "Current Projects", 29.5) + ramp(c, W_RIGHT(c), 53);
  return { h: 101, body, alt: `Current projects — ${config.projects.map((p) => p.name).join(", ")}` };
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
  // Text slides in from the outer edge; the icon gathers from loose pixels.
  const from = { x: side ? 24 : -24 };
  const icon = ICONS[p.icon].flatMap((r, j) => [...r].map((v, k) => (v === "1" ? [x + 31 + k * 4, 33 + j * 4] : null))).filter(Boolean)
    .map((pt, k) => anim("fly", 0.15 + noise(k + 300) * 0.7, cells([pt], 3.3, t.accent), { x: (noise(k + 400) - 0.5) * 90, y: (noise(k + 500) - 0.5) * 90, turn: "90deg" })).join("");
  const body = anim("pop", 0.05, box(x + 24, 26, 50, 50, t.cells[0], 10)) + icon +
    anim("slide", 0.1, c.text(tx, 43, p.name, size) + box(right - badgeW, 26, badgeW, 23, t.cells[0], 5, ` stroke="${t.cells[1]}"`) + c.text(right - badgeW / 2, 41.5, p.badge, 11, t.accent, "middle"), from) +
    wrap(p.description, right - tx, 13, 3).map((l, i) => anim("slide", 0.22 + i * 0.1, c.text(tx, 68 + i * 19, l, 13, t.muted), from)).join("") +
    facts.map(([k, v], i) => anim("slide", 0.56 + i * 0.12, c.text(tx, 144 + i * 23, k, 12, t.accent) + c.text(tx + 64, 144 + i * 23, v, 12), from)).join("");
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
  const body = anim("rise", 1 + i * 0.16, box(bx, by, bw, bh, a.url ? t.cells[0] : "none", 8, ` stroke="${a.url ? t.cells[2] : t.border}" stroke-width="1.2"`) + mark + c.text(ix + 25, by + 24, a.label, size, color));
  return { h, frame, body, alt: `${p.name} — ${a.label}` };
}

export function link(c, { config }, l, i) {
  const { t } = c;
  const n = config.links.length, h = 64;
  const { x, w } = slot(c.w * n, n, i);
  const size = 18, tw = textWidth(l.name, size) + 38, ix = x + (w - tw) / 2;
  const mark = logo(l.icon, ix, 20, 24, t.accent) ?? line(l.icon === "globe" ? "globe" : "open", ix, 20, 24, t.accent);
  return { h, frame: box(x + 1, 1, w - 2, h - 2, t.bg, 14, ` stroke="${t.border}" stroke-width="1.5"`) + comet(x + 1.5, 1.5, w - 3, h - 3, 14, t.accent, i * 0.3), body: anim("flip", 0.08, mark) + anim("rise", 0.21, c.text(ix + 38, 38, l.name, size)), alt: l.name };
}

export function footer(c) {
  const { t } = c;
  const n = 26;
  const bar = Array.from({ length: n }, (_, i) => anim("drop", 0.8 + i * 0.05, box(294 + i * 13, 28, 10.5, 10.5, t.cells[i < 10 ? 2 : i < 21 ? 3 : 4], 2))).join("");
  return {
    h: 68, alt: "git push origin main — Everything up-to-date",
    body: anim("rise", 0, c.text(PAD, 40, "$", 16, t.accent)) + typed(c, 0.15, PAD + 22, 40, "git push origin main", 16) + bar +
      anim("slide", 2.2, c.text(W_RIGHT(c), 40, "Everything up-to-date", 16, t.ink, "end"), { x: 30 }),
  };
}
