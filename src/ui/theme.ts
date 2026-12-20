/** Light and dark, following the system until the reader picks one. */
import { $ } from "./dom.ts";

export type Theme = "light" | "dark";

const KEY = "theme";

function saved(): Theme | null {
  try {
    const v = localStorage.getItem(KEY);
    return v === "light" || v === "dark" ? v : null;
  } catch {
    return null; // storage can be off, as in a sandboxed frame
  }
}

/** `onChange` runs whenever the theme changes, and once at start. */
export function setupTheme(onChange: () => void): void {
  const button = $<HTMLButtonElement>("#theme");
  const root = document.documentElement;

  const apply = (theme: Theme, remember: boolean): void => {
    root.dataset.theme = theme;
    button.setAttribute("aria-label", theme === "light" ? "Switch to dark theme" : "Switch to light theme");
    if (remember) {
      try {
        localStorage.setItem(KEY, theme);
      } catch {
        // not remembered; the choice still holds for this visit
      }
    }
    onChange();
  };

  button.addEventListener("click", () => apply(root.dataset.theme === "light" ? "dark" : "light", true));
  matchMedia("(prefers-color-scheme: light)").addEventListener("change", (e) => {
    if (!saved()) apply(e.matches ? "light" : "dark", false);
  });
  // index.html picked the theme before the first paint; adopt it.
  apply(root.dataset.theme === "light" ? "light" : "dark", false);
}
