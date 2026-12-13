import type { BadgeProgress, OpaqueId } from "@/api/types";
import { useBadges } from "./badges";

/** The time-boxed challenges the viewer can see: running ones, and finished ones they earned. */
export function useChallenges() {
  const { data } = useBadges();
  return (data ?? []).filter((badge) => badge.challenge);
}

/** How far the viewer has got: cafés stamped inside the window, out of the goal. */
export function challengeProgress(badge: BadgeProgress) {
  const challenge = badge.challenge!;
  const visited = challenge.shops.filter((shop) => shop.visited).length;
  const goal = challenge.neighborhood ? badge.threshold : challenge.shops.length;
  return { visited: Math.min(visited, goal), goal };
}

/** Whether the challenge is open now; ends_at is exclusive. */
export function challengeRunning(badge: BadgeProgress, now = new Date()) {
  const challenge = badge.challenge!;
  return new Date(challenge.starts_at) <= now && now < new Date(challenge.ends_at);
}

/** Whether a stamp at this café counts toward the challenge. */
export function challengeCounts(badge: BadgeProgress, shop: { id: OpaqueId; neighborhood: { id: OpaqueId } }) {
  const challenge = badge.challenge!;
  if (challenge.neighborhood) return challenge.neighborhood.id === shop.neighborhood.id;
  return challenge.shops.some((listed) => listed.id === shop.id);
}

/** The last day it runs, as "2 Jan": ends_at is the midnight after it. */
export function challengeLastDay(badge: BadgeProgress, language: string) {
  const lastDay = new Date(new Date(badge.challenge!.ends_at).getTime() - 1000);
  return new Intl.DateTimeFormat(language === "am" ? "am-ET" : "en-GB", {
    day: "numeric",
    month: "short",
    timeZone: "Africa/Addis_Ababa",
  }).format(lastDay);
}
