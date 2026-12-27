/** Searching GitHub for every repository with the topic. */
import { type RepoNode, splitRange, TOPIC } from "./plugins.ts";

/** GitHub search returns at most this many results per query. */
const SEARCH_CAP = 1000;
/** Ranges shorter than this are not split further, however full. */
const MIN_RANGE_MS = 60_000;

const QUERY = `
query($q: String!, $after: String) {
  search(type: REPOSITORY, query: $q, first: 100, after: $after) {
    repositoryCount
    pageInfo { hasNextPage endCursor }
    nodes {
      ... on Repository {
        id
        nameWithOwner
        name
        owner { login avatarUrl }
        description
        url
        homepageUrl
        stargazerCount
        forkCount
        createdAt
        pushedAt
        isArchived
        isFork
        licenseInfo { spdxId }
        primaryLanguage { name color }
        repositoryTopics(first: 20) { nodes { topic { name } } }
      }
    }
  }
}`;

interface SearchPage {
  search: {
    repositoryCount: number;
    pageInfo: { hasNextPage: boolean; endCursor: string | null };
    nodes: Array<RepoNode | null>;
  };
}

interface GraphQLResponse {
  data?: SearchPage;
  errors?: Array<{ message: string }>;
}

/** Statuses worth another try: GitHub being busy, or a secondary rate limit. */
const RETRYABLE = new Set([403, 502, 503]);

async function search(token: string, q: string, after: string | null): Promise<SearchPage> {
  for (let attempt = 1; ; attempt++) {
    const res = await fetch("https://api.github.com/graphql", {
      method: "POST",
      headers: {
        Authorization: `bearer ${token}`,
        "Content-Type": "application/json",
        "User-Agent": "rexplugins.dev-index",
      },
      body: JSON.stringify({ query: QUERY, variables: { q, after } }),
    });
    const body = (await res.json().catch(() => ({}))) as GraphQLResponse;
    if (res.ok && !body.errors && body.data) return body.data;
    const reason = body.errors?.map((e) => e.message).join("; ") || `HTTP ${res.status}`;
    if (attempt >= 3 || !RETRYABLE.has(res.status)) throw new Error(`GitHub GraphQL failed: ${reason}`);
    await new Promise((resolve) => setTimeout(resolve, 2000 * attempt));
  }
}

/** One query, every page. */
async function searchAll(token: string, q: string): Promise<RepoNode[]> {
  const nodes: RepoNode[] = [];
  let after: string | null = null;
  do {
    const page: SearchPage = await search(token, q, after);
    nodes.push(...page.search.nodes.filter((n): n is RepoNode => n !== null));
    after = page.search.pageInfo.hasNextPage ? page.search.pageInfo.endCursor : null;
  } while (after);
  return nodes;
}

/**
 * Every unarchived repository with the topic created in [from, to]. A range
 * that would pass the search cap is split in two and searched again.
 */
export async function collect(token: string, from: Date, to: Date): Promise<RepoNode[]> {
  const q = `topic:${TOPIC} archived:false created:${from.toISOString()}..${to.toISOString()}`;
  const first = await search(token, q, null);
  if (first.search.repositoryCount <= SEARCH_CAP || to.getTime() - from.getTime() < MIN_RANGE_MS) {
    return searchAll(token, q);
  }
  const [a, b] = splitRange(from, to);
  return [...(await collect(token, ...a)), ...(await collect(token, ...b))];
}
