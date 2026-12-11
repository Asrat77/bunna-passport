import { isEthiopic } from "@/design/script";

type Named = { name: string; name_am?: string | null };

/**
 * A café's second name, shown under the first, earns its place only when it
 * adds the other script. Many cafés were imported with the Latin name copied
 * into name_am, and "AtMosSphere Digital cafe" twice tells nobody anything.
 */
export function secondName(shop: Named): string | null {
  const other = shop.name_am?.trim();
  if (!other || other === shop.name.trim()) return null;
  return isEthiopic(other) !== isEthiopic(shop.name) ? other : null;
}

/** The small line round an ink stamp: the Amharic name, when there is one, and the area. */
export function stampSubline(shop: Named, areaAm?: string | null): string {
  const am = secondName(shop);
  return [am, areaAm].filter(Boolean).join(" · ");
}

/**
 * A café's landmark, when it says more than the area and the city it's in.
 * Many were imported as "Kazanchis, Addis Ababa", which only repeats the
 * area printed beside it.
 */
export function usefulLandmark(shop: Named & { landmark?: string | null; neighborhood: { name: string; name_am?: string | null } }): string | null {
  const landmark = shop.landmark?.trim();
  if (!landmark) return null;
  // "Kazanchis, Addis Ababa" names the area and the city, not a landmark.
  const core = landmark
    .replace(/([,፣]\s*)?(addis ababa|addis abeba|አዲስ አበባ)\s*$/i, "")
    .replace(/[,፣\s]+$/, "")
    .trim()
    .toLowerCase();
  if (!core) return null;
  const same = (other?: string | null) => !!other && other.trim().toLowerCase() === core;
  if (same(shop.neighborhood.name) || same(shop.neighborhood.name_am) || same(shop.name) || same(shop.name_am)) return null;
  return landmark;
}
