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
