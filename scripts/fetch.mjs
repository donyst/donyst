#!/usr/bin/env node
// Collects everything the profile cards render into data/profile.json.
// Run: node scripts/fetch.mjs
//
// Auth: GITHUB_TOKEN, or falls back to `gh auth token`.
//
// IMPORTANT -- what token you run this with decides what the page says.
//
// A CI run gets the repository-scoped GITHUB_TOKEN. That token sees the account
// but *not* its private repositories, so the same query returns a much poorer
// dataset: 799 authored commits instead of 2,660, and JavaScript/TypeScript/C#
// collapsing to whatever the public repos contain. The first scheduled run
// silently overwrote good data with exactly that.
//
// Two guards follow from this:
//   1. Every fetch records `scope` in profile.json, so a degraded run is
//      visible rather than silent.
//   2. A run whose scope is worse than the cached snapshot keeps the figures it
//      cannot see (authored commits, languages, repository count) and only
//      refreshes what is public: stars, followers, repos, commits, calendar.
//
// To refresh the real numbers, run locally with the owner's token and push.

import { execSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { pickCommits } from "./commits.mjs";

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const OUT = join(ROOT, "data", "profile.json");
const CONFIG = JSON.parse(readFileSync(join(ROOT, "profile.config.json"), "utf8"));
const LOGIN = process.env.PROFILE_LOGIN || CONFIG.login;

function token() {
  if (process.env.GITHUB_TOKEN) return process.env.GITHUB_TOKEN;
  if (process.env.GH_TOKEN) return process.env.GH_TOKEN;
  try {
    return execSync("gh auth token", { encoding: "utf8" }).trim();
  } catch {
    throw new Error("No GITHUB_TOKEN and `gh auth token` failed.");
  }
}

// `repository-scoped` is the CI token: it exists but cannot read private repos.
const SCOPE_RANK = { "user-full": 3, "user-limited": 2, "repository-scoped": 1, unknown: 0 };

const QUERY = `
query Profile($login: String!) {
  user(login: $login) {
    name login bio company location websiteUrl twitterUsername
    createdAt
    followers { totalCount } following { totalCount }
    contributionsCollection {
      totalCommitContributions totalPullRequestContributions totalIssueContributions
      contributionCalendar {
        totalContributions
        weeks { contributionDays { date contributionCount weekday } }
      }
    }
    repositories(first: 100, ownerAffiliations: OWNER, isFork: false,
                 orderBy: {field: STARGAZERS, direction: DESC}) {
      totalCount
      nodes {
        name description stargazerCount forkCount isPrivate isArchived
        pushedAt primaryLanguage { name color }
        languages(first: 12, orderBy: {field: SIZE, direction: DESC}) {
          edges { size node { name color } }
        }
      }
    }
    # Decisive scope probe. A token that cannot read private repositories gets
    # 0 here even though the account has plenty, which makes the difference
    # between "quiet account" and "narrow token" unambiguous.
    privateRepos: repositories(privacy: PRIVATE, ownerAffiliations: OWNER) { totalCount }
  }
}`;

async function gql(tok, query, variables) {
  const res = await fetch("https://api.github.com/graphql", {
    method: "POST",
    headers: {
      authorization: `bearer ${tok}`,
      "content-type": "application/json",
      "user-agent": "profile-readme-card-builder",
    },
    body: JSON.stringify({ query, variables }),
  });
  const json = await res.json();
  if (json.errors) throw new Error(JSON.stringify(json.errors));
  return json.data;
}

// Every commit authored by the account, across repos and years. The search
// endpoint needs the owner's token to cover private repositories too.
async function authoredCommits(tok) {
  const res = await fetch(
    `https://api.github.com/search/commits?q=${encodeURIComponent(`author:${LOGIN}`)}&per_page=1`,
    {
      headers: {
        authorization: `bearer ${tok}`,
        accept: "application/vnd.github+json",
        "user-agent": "profile-readme-card-builder",
      },
    },
  );
  if (!res.ok) throw new Error(`commit search ${res.status}`);
  const json = await res.json();
  return json.total_count;
}

// The newest public commits for the "Recent commits" card.
//
// The owner's token can see private repositories, so privacy is enforced twice:
// in the query, and again on every result before anything is written down.
async function recentCommits(tok) {
  const res = await fetch(
    `https://api.github.com/search/commits?q=${encodeURIComponent(`author:${LOGIN} is:public`)}` +
      `&sort=author-date&order=desc&per_page=100`,
    {
      headers: {
        authorization: `bearer ${tok}`,
        accept: "application/vnd.github+json",
        "user-agent": "profile-readme-card-builder",
      },
    },
  );
  if (!res.ok) throw new Error(`recent commit search ${res.status}`);
  return pickCommits((await res.json()).items, CONFIG.commits);
}

function streaks(days) {
  let longest = 0;
  let run = 0;
  for (const d of days) {
    run = d.contributionCount > 0 ? run + 1 : 0;
    if (run > longest) longest = run;
  }
  // An empty last day is today still in progress, not a broken streak.
  let current = 0;
  const last = days.at(-1)?.contributionCount > 0 ? days.length - 1 : days.length - 2;
  for (let i = last; i >= 0; i--) {
    if (days[i].contributionCount > 0) current++;
    else break;
  }
  return { longest, current };
}

// What can this token actually see?
//
// `repositories.totalCount` cannot answer it: it reports only what the token is
// allowed to see, so a narrow token makes the account look small rather than
// restricted. Asking for the private-repository count is decisive instead -- the
// account has private repos, so a zero means the token cannot read them.
function detectScope(user) {
  if ((user.privateRepos?.totalCount ?? 0) === 0) return "repository-scoped";
  if (user.repositories.totalCount < 5) return "user-limited";
  return "user-full";
}

async function main() {
  const tok = token();
  const { user } = await gql(tok, QUERY, { login: LOGIN });
  const scope = detectScope(user);

  // Language bytes across every owned, non-fork repo (private included:
  // this script holds the owner's token).
  const merged = new Map();
  for (const repo of user.repositories.nodes) {
    for (const e of repo.languages?.edges ?? []) {
      const cur = merged.get(e.node.name) ?? { name: e.node.name, color: e.node.color, bytes: 0 };
      cur.bytes += e.size;
      merged.set(e.node.name, cur);
    }
  }
  const totalBytes = [...merged.values()].reduce((s, l) => s + l.bytes, 0) || 1;
  const languages = [...merged.values()]
    .sort((a, b) => b.bytes - a.bytes)
    .slice(0, 8)
    .map((l) => ({ name: l.name, color: l.color, percent: +((l.bytes / totalBytes) * 100).toFixed(2) }));

  const weeks = user.contributionsCollection.contributionCalendar.weeks;
  const days = weeks.flatMap((w) => w.contributionDays);

  const repos = user.repositories.nodes
    .filter((r) => !r.isPrivate && !r.isArchived)
    .map((r) => ({
      name: r.name,
      description: r.description,
      stars: r.stargazerCount,
      forks: r.forkCount,
      lang: r.primaryLanguage?.name ?? null,
      color: r.primaryLanguage?.color ?? null,
      pushedAt: r.pushedAt.slice(0, 10),
    }));

  let prev = {};
  try {
    prev = JSON.parse(readFileSync(OUT, "utf8"));
  } catch {
    /* first run */
  }

  let recent = prev.recent ?? [];
  try {
    recent = await recentCommits(tok);
  } catch (err) {
    console.warn(`recent commits unavailable (${err.message}); keeping the cached list`);
  }

  // Refuse to replace a richer snapshot with a poorer one. A CI run on the
  // repository token would otherwise rewrite the commit count, the language
  // breakdown and the repo list with "public only" figures.
  const degraded =
    prev.scope &&
    SCOPE_RANK[scope] < SCOPE_RANK[prev.scope] &&
    (prev.totals?.authored ?? 0) > (user.contributionsCollection.totalCommitContributions ?? 0);

  if (degraded) {
    console.warn(
      `token scope "${scope}" is narrower than the cached snapshot's "${prev.scope}" -- ` +
        `keeping the private-inclusive numbers (${prev.totals?.authored} commits authored). ` +
        `Re-run locally with the owner token to refresh them.`,
    );
    // The calendar may count private work the narrow token cannot see, so a day
    // already on record is never lowered.
    const known = new Map((prev.weeks ?? []).flat().map((d) => [d.date, d.n]));
    for (const d of days) d.contributionCount = Math.max(d.contributionCount, known.get(d.date) ?? 0);
    prev.weeks = weeks.map((w) => w.contributionDays.map((d) => ({ date: d.date, n: d.contributionCount })));
    prev.streaks = streaks(days);
    prev.totals.contributions = days.reduce((s, d) => s + d.contributionCount, 0);
    prev.totals.stars = repos.reduce((s, r) => s + r.stars, 0);
    prev.totals.publicRepos = repos.length;
    prev.user.followers = user.followers.totalCount;
    prev.repos = repos;
    prev.recent = recent;
    delete prev.rank;
    prev.checkedAt = new Date().toISOString();
    mkdirSync(dirname(OUT), { recursive: true });
    writeFileSync(OUT, JSON.stringify(prev, null, 2) + "\n");
    console.log(`kept data/profile.json (checked ${prev.checkedAt})`);
    return;
  }

  let authored = prev.totals?.authored ?? null;
  try {
    authored = await authoredCommits(tok);
  } catch (err) {
    console.warn(`commit search unavailable (${err.message}); keeping cached count`);
  }

  // A repository-scoped token returns a commit number for the whole account but
  // counts only public work; do not let it lower the recorded figure.
  if (scope !== "user-full" && prev.totals?.authored && authored && authored < prev.totals.authored) {
    console.warn(`commit search returned ${authored} under a "${scope}" token; keeping ${prev.totals.authored}`);
    authored = prev.totals.authored;
  }

  const data = {
    fetchedAt: new Date().toISOString(),
    scope,
    user: {
      name: user.name,
      login: user.login,
      bio: user.bio,
      location: user.location,
      website: user.websiteUrl,
      twitter: user.twitterUsername,
      joined: user.createdAt.slice(0, 10),
      followers: user.followers.totalCount,
      following: user.following.totalCount,
    },
    totals: {
      commits: user.contributionsCollection.totalCommitContributions,
      authored,
      contributions: user.contributionsCollection.contributionCalendar.totalContributions,
      prs: user.contributionsCollection.totalPullRequestContributions,
      issues: user.contributionsCollection.totalIssueContributions,
      stars: repos.reduce((s, r) => s + r.stars, 0),
      publicRepos: repos.length,
      allRepos: user.repositories.totalCount,
    },
    streaks: streaks(days),
    languages,
    weeks: weeks.map((w) => w.contributionDays.map((d) => ({ date: d.date, n: d.contributionCount }))),
    repos,
    recent,
  };

  mkdirSync(dirname(OUT), { recursive: true });
  writeFileSync(OUT, JSON.stringify(data, null, 2) + "\n");

  console.log(`wrote ${OUT}`);
  console.log(
    `  commits ${data.totals.commits} · stars ${data.totals.stars} · followers ${data.user.followers}` +
      ` · contribs ${data.totals.contributions}`,
  );
  console.log("  langs " + languages.slice(0, 5).map((l) => `${l.name} ${l.percent}%`).join(" · "));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
