import "@fontsource/doto/latin-900.css";
import "@fontsource/geist-mono/latin-400.css";
import "@fontsource/geist-mono/latin-500.css";
import "@fontsource/instrument-sans/latin-400.css";
import "@fontsource/instrument-sans/latin-500.css";
import "@fontsource/instrument-sans/latin-600.css";
import "./styles/main.css";

import { relativeTime } from "./lib/format.ts";
import type { PluginIndex } from "./lib/types.ts";
import { $, isTyping, reducedMotion } from "./ui/dom.ts";
import { setupGuide } from "./ui/guide.ts";
import { setupList } from "./ui/list.ts";
import { createStrand } from "./ui/strand.ts";
import { setupTheme } from "./ui/theme.ts";
import { currentView, setupViews } from "./ui/views.ts";

const strand = createStrand();
strand.start();
setupTheme(() => strand.recolor());

const list = setupList({ onType: () => strand.pulse() });
setupGuide(list);
const views = setupViews();

// "/" jumps to the search, from the guide too; Escape clears it.
addEventListener("keydown", (e) => {
  if (e.key === "/" && !isTyping(e.target)) {
    e.preventDefault();
    if (currentView() === "guide") views.showList();
    setTimeout(() => list.focusSearch(), reducedMotion() ? 0 : 200);
  }
  if (e.key === "Escape" && document.activeElement === $("#q")) list.clearSearch();
});

const updated = $("#updated");
try {
  const res = await fetch(`${import.meta.env.BASE_URL}index.json`, { cache: "no-cache" });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const index = (await res.json()) as PluginIndex;
  updated.textContent = `Index last changed ${relativeTime(index.generatedAt)}`;
  list.show(index.plugins);
} catch {
  list.fail("The plugin index could not be loaded. Run <code>npm run index</code>, then reload.");
  updated.textContent = "Index unavailable";
}
