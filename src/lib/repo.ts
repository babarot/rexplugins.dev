import { escapeHtml as esc } from "./format.ts";
import type { CardData } from "./types.ts";

/** The fields of GitHub's `GET /repos/{owner}/{repo}` that the preview reads. */
export interface GitHubRepo {
  full_name: string;
  name: string;
  owner: { login: string; avatar_url: string };
  description: string | null;
  stargazers_count: number;
  language: string | null;
  pushed_at: string;
  topics?: string[];
  fork: boolean;
  archived: boolean;
}

/**
 * `owner/repo` from what someone typed: the name itself, a GitHub URL, or an
 * SSH remote. Null when it is none of those.
 */
export function parseRepo(input: string): string | null {
  const m = input
    .trim()
    .replace(/\.git$/, "")
    .replace(/\/+$/, "")
    .match(/(?:github\.com[/:])?([\w.-]+)\/([\w.-]+)$/);
  return m ? `${m[1]}/${m[2]}` : null;
}

/** GitHub's colors for the languages plugins are usually written in. */
const LANGUAGE_COLORS: Record<string, string> = {
  Lua: "#000080",
  Go: "#00ADD8",
  Rust: "#dea584",
  Python: "#3572A5",
  TypeScript: "#3178c6",
  JavaScript: "#f1e05a",
  Shell: "#89e051",
  Swift: "#F05138",
  Zig: "#ec915c",
  C: "#555555",
  "C++": "#f34b7d",
  Ruby: "#701516",
  Nix: "#7e7eff",
  Kotlin: "#A97BFF",
  Java: "#b07219",
};

/** The card a repository would get, built from GitHub's answer. */
export function cardFromRepo(g: GitHubRepo): CardData {
  return {
    owner: g.owner.login,
    name: g.name,
    url: null,
    avatar: `${g.owner.avatar_url}?v=4`,
    description: g.description ?? "",
    stars: g.stargazers_count,
    language: g.language ? { name: g.language, color: LANGUAGE_COLORS[g.language] ?? "#888" } : null,
    pushedAt: g.pushed_at,
    topics: (g.topics ?? []).filter((t) => t !== "rex-plugin"),
  };
}

export type Tone = "ok" | "warn";

export interface Listing {
  tone: Tone;
  /** One sentence, as HTML. */
  html: string;
}

/** Whether a repository is listed, will be, or why not. */
export function describeListing(g: GitHubRepo, listed: boolean): Listing {
  const name = `<code>${esc(g.full_name)}</code>`;
  if (g.fork) return { tone: "warn", html: `${name} is a fork. Forks are left out of the list.` };
  if (g.archived) return { tone: "warn", html: `${name} is archived. Archived repositories are left out.` };
  if (listed) return { tone: "ok", html: `${name} is listed. This is its card as it appears now.` };
  if (g.topics?.includes("rex-plugin")) {
    return { tone: "ok", html: `${name} has the topic. It will appear at the next refresh.` };
  }
  return { tone: "warn", html: `${name} is not tagged yet. Add the <code>rex-plugin</code> topic to get it listed.` };
}

/** What to say when GitHub does not answer with a repository. */
export function describeLookupFailure(status: number | "offline", id: string): string {
  if (status === "offline") return "GitHub could not be reached. Check the connection and try again.";
  if (status === 404) return `There is no public repository named <code>${esc(id)}</code>.`;
  if (status === 403 || status === 429) return "GitHub allows 60 lookups an hour from one address. Try again later.";
  return `GitHub answered ${status}. Try again in a moment.`;
}

/** The command that adds the topic to a repository, from anywhere. */
export function addTopicCommand(id: string): string {
  return `gh repo edit ${id} --add-topic rex-plugin`;
}
