# profile-readme

Generated GitHub profile page for [@donyst](https://github.com/donyst).

Everything visible in `README.md` is produced here: the stats come from the
GitHub API, and the cards are HTML rendered to PNG through headless Chrome.
Nothing is hand-drawn, so a stale number is a build failure rather than a lie.

## Quick start

```bash
npm run verify     # build everything, then run all three checks
```

Individual steps:

```bash
npm run fetch      # GitHub API -> data/profile.json
npm run icons      # cache brand tiles -> .build/icons/
npm run motion     # badge + typing-banner URLs -> data/motion.json
npm run render     # -> assets/*-dark.png, assets/*-light.png
npm run preview    # -> assets/preview-{dark,light}.png
npm run readme     # -> README.md
```

Checks (also wired into `npm run verify`):

```bash
npm run contrast   # every text token clears WCAG AA on every surface
npm run audit      # nothing escapes a card, no clipped labels
npm run pixels     # no empty bands, no blank cards
```

## Why it is built this way

**Cards are 900px, not 1200px.** A GitHub README column renders images at about
900 CSS px. Drawing at 1200 and letting GitHub scale it down is what makes most
generated-profile cards look soft. These are authored at the real width and
exported at 2x.

**No third-party card services.** `github-profile-trophy` and
`github-readme-activity-graph` both return **HTTP 402** for this account, and
`github-readme-stats` intermittently answers `Something went wrong!` under load
(bisected: it is rate limiting, not a bad parameter — the same query succeeds on
retry). Cards that break silently are worse than cards that do not exist, so the
stats, languages, heatmap and repo cards are all rendered locally.

The only external dependencies left are the two things that genuinely need a
server: the typing banner (`readme-typing-svg`) and the shields.io badges. Both
are generated from `scripts/motion.mjs` and every URL it emits is checked.

**Heights are measured, not guessed.** `render.mjs` renders each card unsized
first, reads back the content height, then screenshots at that height. A card
with dead space or clipped content cannot survive the pass.

**Theme is a single source of truth.** `scripts/theme.mjs` holds the palette;
`render.mjs` draws with it and `contrast.mjs` verifies it. Editing a colour
without re-running the contrast check will fail `npm run verify`.

## Layout

```
profile-readme/
├── README.md                 # the deliverable, generated
├── assets/                   # generated PNGs, committed
├── data/
│   ├── profile.json          # GitHub API snapshot
│   └── motion.json           # third-party URLs (badges, typing banner)
├── scripts/
│   ├── fetch.mjs             # GitHub API (GraphQL + commit search + rank)
│   ├── icons.mjs             # skillicons cache
│   ├── motion.mjs            # badge / typing URLs
│   ├── theme.mjs             # palette + text contrast floors
│   ├── render.mjs            # the cards
│   ├── preview.mjs           # GitHub page mock
│   ├── build-readme.mjs      # assembles README.md
│   ├── contrast.mjs          # WCAG check
│   ├── audit.mjs             # layout / overflow check
│   └── pixels.mjs            # empty-band / blank-card check
└── .github/workflows/
    ├── profile-cards.yml     # daily refresh, commits changed assets
    └── snake.yml             # contribution snake -> `output` branch
```

## Pushing this to GitHub

This directory becomes the `donyst/donyst` repository.

1. Create `donyst/donyst`, **public**, and tick *"Set up in profile"*.
2. Push `README.md`, `assets/`, and `.github/` at the repository root.
3. `Settings -> Actions -> General -> Workflow permissions`: **Read and write**,
   so `profile-cards.yml` can commit the refreshed cards.
4. Run **Snake** once from the Actions tab. It writes to the `output` branch,
   which is where the README's snake `<picture>` points. Until that job runs, the
   snake image is a broken link by design — it is the only element that cannot
   be produced locally.

`data/` and `scripts/` are committed too: the workflow needs them, and keeping
the generator next to its output is the only way the numbers stay auditable.

## Numbers are not vanity-filtered

`README.md` reports the real figures, including the ones that are unflattering:
rank **B-**, top **63.5%**, longest streak **4 days**. Language percentages count
private repositories, which is stated on the card itself, because counting only
public repos would report Rust at 0.39% and misrepresent what the account is
actually written in.
