/** The plugin list: search, topic filters, sorting, and a page of cards at a time. */
import { renderCard } from "../lib/card.ts";
import { type Entry, PAGE_SIZE, prepare, type Query, type SortKey, select, topTopics } from "../lib/catalog.ts";
import { escapeHtml as esc } from "../lib/format.ts";
import type { Plugin } from "../lib/types.ts";
import { $, $$, reducedMotion } from "./dom.ts";

/** Cards past this many in one batch fade in together. */
const MAX_STAGGER = 24;

export interface PluginList {
  /** Shows the plugins from the index. */
  show(plugins: readonly Plugin[]): void;
  /** Says, in place of the cards, why there are none. */
  fail(html: string): void;
  /** The plugin with this `owner/repo`, case aside, if it is listed. */
  find(id: string): Entry | undefined;
  clearSearch(): void;
  focusSearch(): void;
}

export function setupList({ onType }: { onType: () => void }): PluginList {
  const grid = $("#grid");
  const state = $("#state");
  const input = $<HTMLInputElement>("#q");
  const count = $("#count");
  const more = $<HTMLButtonElement>("#more");
  const moreWrap = $("#more-wrap");
  const topicsEl = $("#topics");
  const order = $("#order");

  let entries: Entry[] = [];
  const query: Query = { text: "", topic: null, sort: "momentum" };
  let matches: Entry[] = [];
  let shown = 0;

  // Cards are drawn a page at a time; the rest wait behind a button, so the
  // guide and footer below stay within reach however long the list grows.
  function showMore(animate: boolean): void {
    const next = matches.slice(shown, shown + PAGE_SIZE);
    grid.insertAdjacentHTML("beforeend", next.map((p, k) => renderCard(p, shown + k)).join(""));
    if (animate && !reducedMotion()) {
      // Only the cards just added fade in, a few milliseconds apart.
      ([...grid.children].slice(shown) as HTMLElement[]).forEach((el, k) => {
        el.style.setProperty("--j", String(Math.min(k, MAX_STAGGER)));
        el.classList.add("fresh");
        el.addEventListener("animationend", () => el.classList.remove("fresh"), { once: true });
      });
    }
    shown += next.length;
    const left = matches.length - shown;
    moreWrap.hidden = left <= 0;
    more.innerHTML = `Show more <span>${left.toLocaleString("en")} left</span>`;
  }

  function render(): void {
    matches = select(entries, query);
    shown = 0;
    grid.replaceChildren();
    showMore(false);
    count.textContent = `${matches.length} of ${entries.length}`;
    state.hidden = matches.length > 0;
    if (!matches.length) {
      const where = query.topic ? ` in <code>${esc(query.topic)}</code>` : "";
      state.innerHTML = `Nothing matches “${esc(query.text)}”${where}. Try fewer words or clear the topic.`;
    }
  }

  function renderTopics(): void {
    topicsEl.innerHTML = topTopics(entries)
      .map((t) => `<button type="button" class="topic" data-topic="${esc(t)}" aria-pressed="false">${esc(t)}</button>`)
      .join("");
  }

  more.addEventListener("click", () => showMore(true));

  topicsEl.addEventListener("click", (e) => {
    const button = (e.target as Element).closest<HTMLButtonElement>(".topic");
    if (!button) return;
    query.topic = query.topic === button.dataset.topic ? null : (button.dataset.topic ?? null);
    for (const b of $$(".topic", topicsEl)) b.setAttribute("aria-pressed", String(b.dataset.topic === query.topic));
    render();
  });

  const sortButtons = $$<HTMLButtonElement>(".sorts button");
  for (const button of sortButtons) {
    button.addEventListener("click", () => {
      // Pressing the chosen one again goes back to the default order.
      const sort = button.dataset.sort as SortKey;
      query.sort = query.sort === sort ? "momentum" : sort;
      for (const b of sortButtons) b.setAttribute("aria-pressed", String(b.dataset.sort === query.sort));
      order.hidden = query.sort !== "momentum";
      render();
    });
  }

  input.addEventListener("input", () => {
    query.text = input.value;
    onType();
    render();
  });

  return {
    show(plugins) {
      entries = prepare(plugins);
      input.placeholder = `Search ${entries.length} plugins`;
      renderTopics();
      render();
    },
    fail(html) {
      state.hidden = false;
      state.innerHTML = html;
    },
    find(id) {
      const key = id.toLowerCase();
      return entries.find((e) => e.id.toLowerCase() === key);
    },
    clearSearch() {
      input.value = "";
      query.text = "";
      render();
    },
    focusSearch() {
      input.focus();
    },
  };
}
