import type { Shop } from "../api/types";

const CLEAN_NAME = /^[\p{L}][\p{L}\p{N}' &.-]*$/u;
const MAX_NAME = 18;

function reviewCount(shop: Shop): number {
  return Object.values(shop.review_tags ?? {}).reduce((sum, n) => sum + (n ?? 0), 0);
}

/**
 * Three cafés for the welcome collage. The catalog holds names imported as-is,
 * some starting with stray punctuation, so only short names that start with a
 * letter make the cut. The most reviewed go first so the collage shows places
 * people know; the name breaks ties so the pick stays stable.
 */
export function welcomePicks(shops: Shop[], count = 3): Shop[] {
  return shops
    .filter((shop) => {
      const name = shop.name.trim();
      return name.length <= MAX_NAME && CLEAN_NAME.test(name);
    })
    .sort((a, b) => reviewCount(b) - reviewCount(a) || a.name.localeCompare(b.name))
    .slice(0, count);
}
