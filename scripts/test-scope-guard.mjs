// Simulates a repository-scoped token to prove fetch.mjs keeps the richer
// cached snapshot instead of overwriting it.
//
// Run: node scripts/test-scope-guard.mjs
//
// The simulation stubs the GraphQL response rather than asking for a real CI
// token: the behaviour under test is the comparison, not the network.

import { execFileSync } from "node:child_process";
import { copyFileSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const DATA = join(ROOT, "data", "profile.json");
const BACKUP = join(mkdtempSync(join(tmpdir(), "scope-backup-")), "profile.json");

copyFileSync(DATA, BACKUP);
const before = JSON.parse(readFileSync(DATA, "utf8"));

if (before.scope !== "user-full") {
  console.log(`  skip: cached snapshot is "${before.scope}", nothing rich to protect`);
  rmSync(dirname(BACKUP), { recursive: true, force: true });
  process.exit(0);
}

// A narrowed view: no private repos visible, so only public languages survive.
const narrowed = {
  data: {
    user: {
      name: before.user.name,
      login: before.user.login,
      bio: null,
      company: null,
      location: before.user.location,
      websiteUrl: before.user.website,
      twitterUsername: null,
      createdAt: `${before.user.joined}T00:00:00Z`,
      followers: { totalCount: before.user.followers },
      following: { totalCount: before.user.following },
      contributionsCollection: {
        totalCommitContributions: 144,
        totalPullRequestContributions: 2,
        totalIssueContributions: 0,
        contributionCalendar: {
          totalContributions: before.totals.contributions,
          // A narrow token also sees fewer contributions per day.
          weeks: before.weeks.map((days) => ({
            contributionDays: days.map((d, i) => ({ date: d.date, contributionCount: 0, weekday: i % 7 })),
          })),
        },
      },
      privateRepos: { totalCount: 0 }, // <- the tell
      repositories: {
        totalCount: 16,
        nodes: before.repos.map((r) => ({
          name: r.name,
          description: r.description,
          stargazerCount: r.stars + 1,
          forkCount: r.forks,
          isPrivate: false,
          isArchived: false,
          pushedAt: `${r.pushedAt}T00:00:00Z`,
          primaryLanguage: r.lang ? { name: r.lang, color: r.color } : null,
          languages: { edges: [] },
        })),
      },
    },
  },
};

const scratch = mkdtempSync(join(tmpdir(), "scope-guard-"));
const stub = join(scratch, "stub.mjs");
const fetchUrl = pathToFileURL(join(ROOT, "scripts", "fetch.mjs")).href;
writeFileSync(
  stub,
  `globalThis.fetch = async (url) => {
  if (String(url).includes("api.github.com/graphql")) {
    return new Response(${JSON.stringify(JSON.stringify(narrowed))}, { status: 200 });
  }
  return new Response("{}", { status: 503 });
};
await import(${JSON.stringify(fetchUrl)});
`,
);

let failed = 0;
try {
  execFileSync(process.execPath, [stub], {
    cwd: ROOT,
    encoding: "utf8",
    env: { ...process.env, GITHUB_TOKEN: "simulated-narrow-token" },
    stdio: "pipe",
  });
} catch (err) {
  console.error("stub run failed:", err.stderr || err.message);
  failed++;
}

const after = JSON.parse(readFileSync(DATA, "utf8"));
const checks = [
  ["scope stayed user-full", after.scope === before.scope],
  ["authored commits not lowered", after.totals.authored === before.totals.authored],
  ["language mix preserved", JSON.stringify(after.languages) === JSON.stringify(before.languages)],
  ["repo count preserved", after.totals.allRepos === before.totals.allRepos],
  ["calendar days never lowered", JSON.stringify(after.weeks) === JSON.stringify(before.weeks)],
  ["cached commit list kept when search is down", JSON.stringify(after.recent) === JSON.stringify(before.recent)],
  ["public stars still refreshed", after.totals.stars === before.totals.stars + before.repos.length],
  ["snapshot marked as re-checked", Boolean(after.checkedAt)],
];

for (const [label, ok] of checks) {
  console.log(`  ${ok ? "ok" : "x"} ${label}`);
  if (!ok) failed++;
}

// Put the real snapshot back so the test never leaves degraded data behind.
copyFileSync(BACKUP, DATA);
rmSync(scratch, { recursive: true, force: true });
rmSync(dirname(BACKUP), { recursive: true, force: true });

if (failed) {
  console.error(`\n${failed} check(s) failed -- a narrow token would overwrite good data.`);
  process.exit(1);
}
console.log("\nscope guard holds: a narrow token cannot degrade the snapshot");
