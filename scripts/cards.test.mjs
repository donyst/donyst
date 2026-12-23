import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import { runs, share } from "./cards.mjs";
import { pickCommits } from "./commits.mjs";
import { slot } from "./layout.mjs";
import { PALETTES } from "./theme.mjs";

const ROOT = join(import.meta.dirname, "..");
const item = (repo, isPrivate = false) => ({
  sha: "0123456789abcdef", repository: { name: repo, private: isPrivate },
  commit: { message: "subject\n\nbody", author: { date: "2026-01-01T00:00:00Z" } },
});

test("private commits never reach the card, even if the search returns them", () => {
  const unknown = { ...item("c"), repository: { name: "c" } };
  const got = pickCommits([item("a", true), item("b"), unknown], { count: 6, maxPerRepo: 3 });
  assert.deepEqual(got.map((k) => k.repo), ["b"]);
  assert.equal(got[0].message, "subject");
});

test("commit list honours its limits", () => {
  const items = [..."aaaabbbbccccp"].map((r) => item(r));
  const got = pickCommits(items, { count: 5, maxPerRepo: 2, excludeRepos: ["b"] });
  assert.deepEqual(got.map((k) => k.repo), ["a", "a", "c", "c", "p"]);
});

test("language cells always add up to 100", () => {
  const { languages } = JSON.parse(readFileSync(join(ROOT, "data/profile.json"), "utf8"));
  for (const list of [languages, [{ name: "Go", percent: 100 }], [{ name: "A", percent: 33.33 }, { name: "B", percent: 33.33 }]]) {
    assert.equal(share(list, 6).reduce((s, l) => s + l.cells, 0), 100);
  }
});

test("a streak survives an empty today but not a missed day", () => {
  const days = (s) => [...s].map((n, i) => ({ date: `d${i}`, n: +n }));
  assert.equal(runs(days("0111011")).current.length, 2);
  assert.equal(runs(days("0111110")).current.length, 5);
  assert.equal(runs(days("0111100")).current.length, 0);
  assert.equal(runs(days("0111011")).longest.length, 3);
  assert.equal(runs(days("000")).longest.length, 0);
});

test("split rows start and end flush with full-width cards", () => {
  for (const n of [1, 2, 3, 4]) {
    assert.equal(slot(900, n, 0).x, 0);
    const last = slot(900, n, n - 1);
    assert.ok(Math.abs((900 / n) * (n - 1) + last.x + last.w - 900) < 1e-9);
  }
});

test("text colours clear WCAG AA on every surface", () => {
  const lum = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
    .reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0);
  for (const [name, modes] of Object.entries(PALETTES)) for (const [mode, t] of Object.entries(modes)) {
    for (const fg of ["ink", "muted", "accent"]) for (const bg of [t.bg, t.cells[0]]) {
      const [a, b] = [lum(t[fg]), lum(bg)].sort((x, y) => y - x);
      const ratio = (a + 0.05) / (b + 0.05);
      assert.ok(ratio >= 4.5, `${name}/${mode} ${fg} on ${bg}: ${ratio.toFixed(2)}`);
    }
  }
});

test("README and assets/cards match one to one", () => {
  const used = [...readFileSync(join(ROOT, "README.md"), "utf8").matchAll(/assets\/cards\/([^"]+)/g)].map((m) => m[1]);
  assert.deepEqual([...new Set(used)].sort(), readdirSync(join(ROOT, "assets/cards")).sort());
});
