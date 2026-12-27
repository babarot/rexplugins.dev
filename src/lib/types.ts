/** One repository tagged `rex-plugin`, as `scripts/build-index.ts` writes it. */
export interface Plugin {
  /** `owner/name`, as GitHub spells it. */
  id: string;
  name: string;
  owner: string;
  avatar: string | null;
  description: string;
  url: string;
  homepage: string | null;
  stars: number;
  /** Stars gained in the last 7 days, newer ones counting for more; null without a star history. */
  recentStars: number | null;
  forks: number;
  language: Language | null;
  license: string | null;
  /** The repository's topics, without `rex-plugin` itself. */
  topics: string[];
  createdAt: string;
  pushedAt: string;
}

export interface Language {
  name: string;
  color: string | null;
}

/** The file the site reads: `index.json`. */
export interface PluginIndex {
  topic: string;
  generatedAt: string;
  count: number;
  plugins: Plugin[];
}

/**
 * What a card shows. A card without a `url` is drawn as a still block rather
 * than a link: the sample card and the preview.
 */
export type CardData = Pick<
  Plugin,
  "owner" | "name" | "avatar" | "description" | "stars" | "language" | "topics" | "pushedAt"
> & {
  url: string | null;
};
