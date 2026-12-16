// Which section the Stats tab opens on. The tab unmounts whenever a shop is
// opened from it, so the last section picked is kept here and comes back on
// Back. It lives apart from Stats.tsx so other screens can set it without
// pulling the whole Stats screen into their bundle.

export type Section = "boards" | "friends" | "you" | "city";

let lastSection: Section = "boards";

export function nextSection(): Section {
  return lastSection;
}

export function rememberSection(section: Section): void {
  lastSection = section;
}

/** Opens Friends the next time the tab shows, as after accepting an invite. */
export function showFriendsNext(): void {
  lastSection = "friends";
}

/** Opens your own numbers the next time the tab shows, as from the passport's streak line. */
export function showYouNext(): void {
  lastSection = "you";
}
