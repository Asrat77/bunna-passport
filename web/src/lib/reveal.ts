/**
 * Scrolls a section of the page into view and gives it a short glow, so a tap
 * on a summary ("4.3 · 12 ratings") visibly lands somewhere even when the
 * section is already on screen.
 */
export function revealSection(id: string): void {
  const element = document.getElementById(id);
  if (!element) return;
  const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  element.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
  element.classList.remove("is-revealed");
  // Restart the animation when the same section is tapped twice in a row.
  void element.offsetWidth;
  element.classList.add("is-revealed");
  window.setTimeout(() => element.classList.remove("is-revealed"), 1600);
}
