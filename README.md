# rexplugins.dev

Every GitHub repository tagged [`rex-plugin`](https://github.com/topics/rex-plugin), in one place.

Rex has no plugin system of its own, so there is nothing to install from here: each card opens the plugin's repository, and its README is the plugin's page. There is no form and no review. Tag a public repository with `rex-plugin` and it appears at the next refresh.

## How it works

A scheduled workflow (`.github/workflows/pages.yml`) runs every half hour:

1. `scripts/build-index.ts` searches GitHub for every repository with the topic, leaves out forks, archived repositories and anything in `blocklist.txt`, and writes `public/index.json`.
2. `scripts/compare-index.ts` compares it with the `index.json` the site serves. If nothing but the build time differs, the run stops there, and the served file's time is kept, so the footer's "last changed" stays true.
3. Otherwise Vite builds the site into `dist/`, and it is published to GitHub Pages.

A push to main or a manual run publishes whatever the listing. `index.json` is never committed: it lives only in the published site. Since nothing is committed on a schedule, the workflow re-enables itself once a month, or GitHub would turn it off after 60 days without activity.

The page loads `index.json` once. Search, topic filters, sorting and paging all run in the browser.

For readers that do not run JavaScript, AI agents most of all, the build (`scripts/agent-files.ts`) also writes from the same index:

- the first page of cards into the HTML, which the script then takes over
- `plugins.md`, the whole list as Markdown, and `llms.txt`, which points to it and to `index.json`
- `<link rel="alternate">` to both, and JSON-LD for the site and the list

Without `public/index.json` the build skips these and warns.

The social preview images in `public/og/` are drawn from the built site by `scripts/og-images.ts`: `cards.png` is the og:image, and `hero.png` and `mark.png` are two other layouts, kept for the GitHub social preview or elsewhere. Their cards are a snapshot of the index; run `npm run og` to draw them again.

## Layout

```
index.html              the page's markup
src/
  main.ts               start-up: wires the parts together and loads the index
  lib/                  pure logic, unit-tested: search and sort, cards, preview lookups
  ui/                   the parts of the page: list, guide, views, theme, strand
  styles/               one file per part, ordered by cascade layers in main.css
scripts/
  build-index.ts        writes public/index.json from GitHub
  lib/                  the index logic, unit-tested
e2e/                    Playwright: behavior, and whole-page screenshots
```

## Development

Node 24 or later.

```sh
npm ci
npm run index        # fetch the plugins (uses GITHUB_TOKEN, or `gh auth token`)
npm run dev          # http://localhost:5173
```

| Command                      | What it does                                                     |
| ---------------------------- | ---------------------------------------------------------------- |
| `npm run check`              | lint, type check, unit tests and build: what CI's first job runs |
| `npm test`                   | unit tests (Vitest)                                              |
| `npm run test:e2e`           | end-to-end tests (Playwright)                                    |
| `npm run test:visual`        | screenshot tests, in the Playwright container (needs Docker)     |
| `npm run test:visual:update` | retake the screenshots after an intended change                  |
| `npm run format`             | fix formatting and what the linters can fix                      |

Screenshots are only taken in the Playwright container, locally and in CI alike, so fonts and rendering match. Look over the new images in `e2e/__screenshots__` before committing them.

## Removing a plugin

Its owner can remove the topic. To leave a repository or an owner out regardless, add it to `blocklist.txt`.
