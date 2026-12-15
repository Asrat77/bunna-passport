/**
 * Telegram opens the Mini App with its signed launch data in the URL: the
 * person's Telegram id, name, username and photo, the hash that signs them
 * in, and the start parameter, which can hold an invite token. None of that
 * may reach analytics, so URLs keep their origin, path and harmless query
 * params, and lose the fragment and every tgWebApp* or invite param.
 */
const DROPPED = /^(tgWebApp|invite$)/;
const TELEGRAM = /^tgWebApp/;

/**
 * The address bar without Telegram's launch data, so session replays don't
 * record it either. Keeps ?invite= on the plain website, which the app reads
 * and removes itself; inside Telegram the SDK finds its launch data in the
 * page's navigation entry and session storage, so it never needs the hash.
 */
export function addressBarUrl(value: string): string {
  const url = new URL(value);
  url.hash = "";
  for (const key of [...url.searchParams.keys()]) {
    if (TELEGRAM.test(key)) url.searchParams.delete(key);
  }
  return url.toString();
}

export function cleanUrl(value: string): string {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return value.includes("tgWebApp") ? "" : value;
  }
  url.hash = "";
  for (const key of [...url.searchParams.keys()]) {
    if (DROPPED.test(key)) url.searchParams.delete(key);
  }
  return url.toString();
}

/** Every URL-valued property posthog-js fills in on its own. */
export const URL_PROPERTIES = [
  "$current_url",
  "$referrer",
  "$initial_current_url",
  "$initial_referrer",
  "$session_entry_url",
  "$session_entry_referrer",
  "$prev_pageview_url",
] as const;

type Bag = Record<string, unknown> | undefined | null;

/** Cleans the URL properties of one event, in place. */
export function cleanUrlProperties(...bags: Bag[]): void {
  for (const bag of bags) {
    if (!bag) continue;
    for (const key of URL_PROPERTIES) {
      const value = bag[key];
      if (typeof value === "string") bag[key] = cleanUrl(value);
    }
  }
}
