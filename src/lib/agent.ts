/**
 * What the build writes for readers that do not run JavaScript, AI agents
 * most of all: the first page of cards in the HTML, the whole list as
 * Markdown, an llms.txt that points to it, and JSON-LD.
 */
import { renderCard } from "./card.ts";
import { PAGE_SIZE, prepare, select, shownTopics } from "./catalog.ts";
import type { Plugin, PluginIndex } from "./types.ts";

export const SITE_URL = "https://rexplugins.dev";
const TITLE = "Rex plugins";
const SUMMARY =
  "Every GitHub repository tagged rex-plugin, in one place. Rex is a terminal multiplexer by Superlogical; it has no plugin system of its own, so each plugin's README says how to use it.";

/** The cards the page opens with, in its default order, as the script would draw them. */
export function prerenderGrid(index: PluginIndex, now: number): string {
  const first = select(prepare(index.plugins), { text: "", topic: null, sort: "momentum" }).slice(0, PAGE_SIZE);
  return first.map((p, i) => renderCard(p, i, now)).join("");
}

/** One line of Markdown, whatever the description holds. */
function oneLine(text: string): string {
  return text.replace(/\s+/g, " ").trim();
}

function pluginLine(p: Plugin): string {
  const facts = [`${p.stars} stars`];
  if (p.language) facts.push(p.language.name);
  facts.push(`updated ${p.pushedAt.slice(0, 10)}`);
  const topics = shownTopics(p);
  if (topics.length) facts.push(`topics: ${topics.join(", ")}`);
  const description = p.description ? `: ${oneLine(p.description)}` : "";
  return `- [${p.id}](${p.url})${description} (${facts.join("; ")})`;
}

/** The whole list as Markdown: one plugin a line, most stars first. */
export function pluginsMarkdown(index: PluginIndex): string {
  const plugins = select(prepare(index.plugins), { text: "", topic: null, sort: "stars" });
  return [
    `# ${TITLE}`,
    "",
    SUMMARY,
    "",
    `${index.count} plugins. The list last changed at ${index.generatedAt}. Source: ${SITE_URL}/index.json`,
    "",
    ...plugins.map(pluginLine),
    "",
  ].join("\n");
}

/** The site at a glance, in the llms.txt format. */
export function llmsTxt(index: PluginIndex): string {
  return [
    `# ${TITLE}`,
    "",
    `> ${SUMMARY}`,
    "",
    `The list holds ${index.count} plugins and is checked against GitHub regularly. Listings are not reviewed, and the site is not affiliated with Superlogical.`,
    "",
    "## Data",
    "",
    `- [All plugins, as Markdown](${SITE_URL}/plugins.md): one line a plugin, with its description, stars, language, last update and topics`,
    `- [All plugins, as JSON](${SITE_URL}/index.json): the same list with every field the site uses`,
    "",
    "## Getting listed",
    "",
    "- Add the topic `rex-plugin` to a public GitHub repository, for example with `gh repo edit --add-topic rex-plugin`. It appears at the next check. Forks and archived repositories are left out.",
    "",
  ].join("\n");
}

/** The site and its list as schema.org data, ready for a script tag. */
export function jsonLd(index: PluginIndex): string {
  const plugins = select(prepare(index.plugins), { text: "", topic: null, sort: "momentum" });
  const data = {
    "@context": "https://schema.org",
    "@graph": [
      { "@type": "WebSite", name: TITLE, url: `${SITE_URL}/`, description: SUMMARY },
      {
        "@type": "ItemList",
        name: "Rex plugins on GitHub",
        numberOfItems: plugins.length,
        itemListElement: plugins.map((p, i) => ({
          "@type": "ListItem",
          position: i + 1,
          item: {
            "@type": "SoftwareSourceCode",
            name: p.name,
            ...(p.description ? { description: oneLine(p.description) } : {}),
            url: p.url,
            codeRepository: p.url,
            ...(p.language ? { programmingLanguage: p.language.name } : {}),
            author: { "@type": "Person", name: p.owner, url: `https://github.com/${p.owner}` },
            dateModified: p.pushedAt,
          },
        })),
      },
    ],
  };
  // "<" escaped, so no text in the data can close the script tag.
  return JSON.stringify(data).replace(/</g, "\\u003c");
}
