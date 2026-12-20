/**
 * Two views on one page. #get-listed shows the guide on its own; anything else
 * shows the list with the guide under it. The hash keeps the browser's back
 * button and shared links working.
 */
import { $, reducedMotion, wait } from "./dom.ts";

export type View = "list" | "guide";

/** The header button's label in each view, long and short. */
const CTA_LABELS: Record<View, readonly [string, string]> = {
  list: ["Get your plugin listed", "Get listed"],
  guide: ["Browse plugins", "Browse"],
};

export const currentView = (): View => (document.documentElement.dataset.view === "guide" ? "guide" : "list");

export interface Views {
  /** Back to the list, the way the "Browse plugins" button goes. */
  showList(): void;
}

export function setupViews(): Views {
  const root = document.documentElement;
  const listView = $("#list-view");
  const guide = $("#guide");
  const cta = $<HTMLAnchorElement>("#cta");
  const ctaLabel = $("#cta-label");
  const back = $<HTMLButtonElement>("#back");
  const narrow = matchMedia("(max-width: 760px)");
  let ctaView: View = "list";
  // Whether the guide was opened from the list on this page, so that going
  // back can be the browser's own back.
  let enteredFromList = false;

  // The header button leads to the guide, and from the guide back to the
  // plugins. Its label changes once the view settles: the text fades and the
  // pill eases to its new width.
  async function swapCta(view: View, animate: boolean): Promise<void> {
    ctaView = view;
    const [long, short] = CTA_LABELS[view];
    const label = narrow.matches ? short : long;
    cta.setAttribute("aria-label", long);
    if (ctaLabel.textContent === label) return;
    if (!animate || reducedMotion()) {
      ctaLabel.textContent = label;
      return;
    }
    ctaLabel.classList.add("out");
    await wait(280);
    const from = cta.getBoundingClientRect().width;
    ctaLabel.textContent = label;
    const to = cta.getBoundingClientRect().width;
    cta.style.width = `${from}px`;
    void cta.offsetWidth; // start the transition from the old width
    cta.style.width = `${to}px`;
    ctaLabel.classList.remove("out");
    await wait(420);
    cta.style.width = "";
  }

  async function show(view: View, animate: boolean): Promise<void> {
    if (view === currentView()) return;
    if (view === "guide") {
      if (animate) {
        listView.classList.add("leaving");
        await wait(300);
        listView.classList.remove("leaving");
      }
      root.dataset.view = "guide";
      scrollTo({ top: 0, behavior: reducedMotion() ? "auto" : "smooth" });
      $("#guide-title").focus({ preventScroll: true });
    } else {
      if (animate) {
        guide.classList.add("leaving");
        await wait(170);
        guide.classList.remove("leaving");
      }
      listView.classList.add("arriving");
      root.dataset.view = "list";
      requestAnimationFrame(() => requestAnimationFrame(() => listView.classList.remove("arriving")));
    }
    if (animate) await wait(350);
    await swapCta(view, animate);
  }

  const route = (animate: boolean): Promise<void> => show(location.hash === "#get-listed" ? "guide" : "list", animate);

  const showList = (): void => {
    if (enteredFromList) history.back();
    else {
      history.pushState(null, "", location.pathname + location.search);
      void route(true);
    }
  };

  narrow.addEventListener("change", () => void swapCta(ctaView, false));
  addEventListener("hashchange", () => void route(true));
  document.addEventListener("click", (e) => {
    if ((e.target as Element).closest('a[href="#get-listed"]')) enteredFromList = location.hash !== "#get-listed";
  });
  cta.addEventListener("click", (e) => {
    if (currentView() !== "guide") return;
    e.preventDefault();
    showList();
  });
  back.addEventListener("click", showList);

  void swapCta("list", false);
  void route(false);
  return { showList };
}
