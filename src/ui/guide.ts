/** The get-listed guide: the card preview, and step 1's command to match. */
import { renderCard } from "../lib/card.ts";
import { escapeHtml as esc } from "../lib/format.ts";
import {
  addTopicCommand,
  cardFromRepo,
  describeListing,
  describeLookupFailure,
  type GitHubRepo,
  parseRepo,
  type Tone,
} from "../lib/repo.ts";
import type { CardData } from "../lib/types.ts";
import { $ } from "./dom.ts";
import type { PluginList } from "./list.ts";

const SAMPLE: CardData = {
  owner: "you",
  name: "your-plugin",
  url: null,
  avatar: null,
  stars: 0,
  description: "What it does in Rex, in one line.",
  language: { name: "Lua", color: "#000080" },
  pushedAt: new Date().toISOString(),
  topics: ["git", "worktree"],
};

export function setupGuide(list: Pick<PluginList, "find">): void {
  const form = $<HTMLFormElement>("#preview-form");
  const input = $<HTMLInputElement>("#preview-repo");
  const status = $("#preview-status");
  const cardEl = $("#preview-card");
  const copy = $<HTMLButtonElement>("#cmd-copy");

  const showCard = (data: CardData): void => {
    cardEl.innerHTML = renderCard(data);
  };
  showCard(SAMPLE);

  // A failed lookup puts the sample card back, so a stale card never sits under it.
  const say = (html: string, tone: Tone | null = null, failed = false): void => {
    status.innerHTML = html;
    if (tone) status.dataset.tone = tone;
    else delete status.dataset.tone;
    if (failed) showCard(SAMPLE);
  };

  // Step 1's command names the previewed repository, so it can be pasted
  // anywhere; until then it has nothing worth copying.
  let command = "";
  const setCommand = (id: string): void => {
    command = addTopicCommand(id);
    $("#cmd").innerHTML = `gh repo edit ${esc(id)} --add-topic <span class="c">rex-plugin</span>`;
    $("#cmd-repo").textContent = id;
    $("#cmd-name").textContent = id.split("/")[1] ?? id;
    $("#cmd-where").textContent = "with the GitHub CLI";
    copy.hidden = false;
  };

  copy.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(command);
      copy.textContent = "Copied";
    } catch {
      copy.textContent = "Select and copy";
    }
    setTimeout(() => {
      copy.textContent = "Copy";
    }, 1600);
  });

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const id = parseRepo(input.value);
    if (!id) {
      say("Enter it as <code>owner/repo</code>, or paste the repository's GitHub URL.", "warn", true);
      return;
    }
    say("Looking it up on GitHub…");
    // Straight from the browser, with no token: 60 lookups an hour per address.
    let res: Response;
    try {
      res = await fetch(`https://api.github.com/repos/${id}`, { headers: { Accept: "application/vnd.github+json" } });
    } catch {
      say(describeLookupFailure("offline", id), "warn", true);
      return;
    }
    if (!res.ok) {
      say(describeLookupFailure(res.status, id), "warn", true);
      return;
    }
    const repo = (await res.json()) as GitHubRepo;
    const listed = list.find(repo.full_name);
    showCard(listed ? { ...listed, url: null } : cardFromRepo(repo));
    setCommand(repo.full_name);
    const { tone, html } = describeListing(repo, listed !== undefined);
    say(html, tone);
  });
}
