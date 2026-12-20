import { shownTopics } from "./catalog.ts";
import { escapeHtml as esc, relativeTime } from "./format.ts";
import type { CardData } from "./types.ts";

const STAR_ICON =
  '<svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M8 .25a.75.75 0 0 1 .673.418l1.882 3.815 4.21.612a.75.75 0 0 1 .416 1.279l-3.046 2.97.719 4.192a.751.751 0 0 1-1.088.791L8 12.347l-3.766 1.98a.75.75 0 0 1-1.088-.79l.72-4.194L.818 6.374a.75.75 0 0 1 .416-1.28l4.21-.611L7.327.668A.75.75 0 0 1 8 .25Z"/></svg>';

/** Cards past this many share the last stagger step, so long pages don't lag. */
const MAX_STAGGER = 24;

/**
 * One plugin card, as HTML. `index` staggers the card's entrance; `now` fixes
 * the clock for "Updated 3 days ago".
 */
export function renderCard(p: CardData, index = 0, now: number = Date.now()): string {
  const tags = shownTopics(p).slice(0, 2);
  const open = p.url
    ? `<a class="block" href="${esc(p.url)}" target="_blank" rel="noopener" style="--i:${Math.min(index, MAX_STAGGER)}">`
    : `<div class="block">`;
  const avatar = p.avatar
    ? `<img class="avatar" src="${esc(p.avatar)}&s=72" alt="" loading="lazy">`
    : `<span class="avatar placeholder"></span>`;
  const language = p.language
    ? `<span class="lang"><i style="background:${esc(p.language.color ?? "#888")}"></i>${esc(p.language.name)}</span>`
    : "";
  const tagList = tags.length ? `<span class="tags">${tags.map((t) => `<span>${esc(t)}</span>`).join("")}</span>` : "";
  const description = p.description
    ? `<p class="desc">${esc(p.description)}</p>`
    : `<p class="desc empty">No description</p>`;
  return `${open}
      <div class="block-head"><span class="prompt">›_</span><span class="id">${esc(p.owner)}/<b>${esc(p.name)}</b></span><span class="stars">${STAR_ICON}${p.stars}</span></div>
      <div class="block-body">${avatar}${description}</div>
      <div class="block-foot">${language}<span class="updated">Updated ${relativeTime(p.pushedAt, now)}</span>${tagList}</div>
    ${p.url ? "</a>" : "</div>"}`;
}
