# profile-readme

Generated GitHub profile page for [@donyst](https://github.com/donyst).
`README.md` and everything in `assets/cards/` are build output: change the
config or the scripts, then render again.

## Changing the page

Edit `profile.config.json` and push to `main`. The workflow renders the cards.

| Key | What it does |
|---|---|
| `palette` | `blue`, `amber` or `rose`; they live in `scripts/theme.mjs` |
| `title` | the dot-matrix name (A-Z, 0-9) |
| `role`, `name`, `location`, `website` | the header text |
| `stack` | tech tiles, five per row; names follow [Simple Icons](https://simpleicons.org) |
| `projects` | cards, two per row. `repo` pulls stars, forks and last push from GitHub; use `null` for a private project. An action with `url: null` is drawn disabled |
| `links` | the button row above the footer |
| `commits` | how many to list, the cap per repository, and repositories to skip |

Text that would not fit its card fails the build with a message naming it.

## Commands

```bash
npm ci
npm run render     # data + config -> assets/cards/*.svg and README.md
npm test           # privacy, layout, contrast and scope checks
npm run fetch      # GitHub API -> data/profile.json (needs GITHUB_TOKEN or gh)
npm run avatar     # GitHub avatar -> data/avatar.json, after changing the photo
```

## How it works

- **Cards are SVG with their own fonts.** GitHub shows README images without
  loading anything external, so each file embeds the JetBrains Mono glyphs it
  uses. No third-party card service is involved.
- **One 12 second loop.** Each card builds up piece by piece, holds, clears and
  starts again; the timings are in `scripts/svg.mjs`. Viewers who ask for reduced
  motion get the finished card, standing still.
- **Only public commits are listed.** Private ones are excluded in the search
  query and again when the results are read.
- **A narrow token cannot degrade the numbers.** The default Actions token does
  not see private repositories. With it, total commits, languages and the
  repository count keep their last full values, while stars, followers, recent
  commits and the calendar still update. Add a `PROFILE_TOKEN` secret to refresh
  everything daily.

`Settings -> Actions -> General -> Workflow permissions` must be **Read and
write** so the workflow can commit the refreshed cards.
