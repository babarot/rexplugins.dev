<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://gazo.dev/assets/82ac6468-a422-466f-a008-d3456a08d920.png">
    <source media="(prefers-color-scheme: light)" srcset="https://gazo.dev/assets/83c98ad1-5e69-4720-aa35-937f99877d1d.png">
    <img alt="rexplugins.dev" src="https://gazo.dev/assets/83c98ad1-5e69-4720-aa35-937f99877d1d.png">
  </picture>
</p>

<p align="center">
  <strong>Rex plugins</strong>: teach your Rex new tricks.
</p>

<p align="center">
  <a href="https://rexplugins.dev">🌐</a>
  <a href="https://www.superlogical.com/rex">🦖</a>
</p>

The site lists every public GitHub repository tagged [`rex-plugin`](https://github.com/topics/rex-plugin).

Rex has no plugin system of its own, so there is nothing to install from here: each card opens the plugin's repository, and its README is the plugin's page. There is no form and no review. Tag a public repository with `rex-plugin` and it appears at the next refresh.

## How it works

Every half hour, a workflow (`.github/workflows/pages.yml`) searches GitHub for repositories with the topic, leaves out forks, archived repositories and anything in `blocklist.txt`, and writes `index.json`. If the list changed, the site is rebuilt and published to GitHub Pages; a push to `main` or a manual run always publishes. The page loads `index.json` once; search, filters and sorting all run in the browser.

GitHub does not give out when a repository got its stars, so another workflow (`.github/workflows/record.yml`) records the star counts once a day, one file a day under `stars/` on the [`data`](https://github.com/babarot/rexplugins.dev/tree/data) branch. From the last seven days of them, `index.json` gets each plugin's `recentStars`: the stars it gained, newer ones counting for more. Divided by the square root of its stars plus 10, that is the order the page opens with. A day that is not recorded cannot be filled in later, so do not delete that branch.

For readers that do not run JavaScript, such as AI agents, the site also serves the list as [`plugins.md`](https://rexplugins.dev/plugins.md) and [`llms.txt`](https://rexplugins.dev/llms.txt).

## Development

Node 24 or later.

```sh
npm ci
npm run index        # fetch the plugins (uses GITHUB_TOKEN, or `gh auth token`)
npm run dev          # http://localhost:5173
```

Run `npm run check` before pushing: it runs lint, type check, unit tests and build, as CI does. See `package.json` for the other scripts.

## Hiding a topic's label

Topics that do not help tell plugins apart are kept off the cards and the filters. To add one, put it in `src/lib/hidden-topic-labels.ts`; `*` works as a wildcard, as in `"*herdr*"`. Only the label is hidden: plugins with the topic stay listed, and search still finds them by it.

## Removing a plugin

Its owner can remove the topic. To leave a repository or an owner out regardless, add it to `blocklist.txt`.
