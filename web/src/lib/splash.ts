/**
 * The opening stamp lives in index.html, over the app, so it shows before any
 * script has run and keeps turning without a restart while the app starts.
 * The first real screen fades it out; later screen changes never show it.
 */
export function hideSplash(): void {
  const splash = document.getElementById("splash");
  if (!splash || splash.dataset.leaving) return;
  splash.dataset.leaving = "1";
  splash.classList.add("splash--out");
  window.setTimeout(() => splash.remove(), 320);
}
