// Turns commit-search results into the short list the card shows.
export function pickCommits(items, { count, maxPerRepo, excludeRepos = [] }) {
  const perRepo = new Map();
  const out = [];
  for (const it of items) {
    const repo = it.repository?.name;
    if (it.repository?.private !== false || excludeRepos.includes(repo)) continue;
    const n = perRepo.get(repo) ?? 0;
    if (n >= maxPerRepo) continue;
    perRepo.set(repo, n + 1);
    out.push({ sha: it.sha.slice(0, 7), repo, date: it.commit.author.date, message: it.commit.message.split("\n")[0].trim() });
    if (out.length === count) break;
  }
  return out;
}
