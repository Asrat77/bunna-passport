const TAG = /^[a-z0-9][a-z0-9-]{0,39}$/;
const SLUG = /^[a-z0-9][a-z0-9-]{0,99}$/;

export type LaunchSource = "invite" | "cafe_qr" | "cafe_link" | "bot" | "tagged_link" | "direct";

/**
 * What kind of link opened the app, for analytics. The formats are in
 * app/models/launch_link.rb. Never returns the invite token or a café id,
 * only the link's src tag, which we write ourselves on stickers and posts.
 * The bot tags its own buttons and menu button "bot-<message>"
 * (Telegram::Messages.tagged_app_url), so those count as "bot".
 */
export function launchSourceFrom(
  startParam: string | undefined | null,
  search: string,
): { launch_source: LaunchSource; launch_tag: string | null } {
  const parts = new Map<string, string>();
  let slug = false;
  for (const part of (startParam ?? "").split("__")) {
    const cut = part.indexOf("_");
    if (cut > 0) parts.set(part.slice(0, cut), part.slice(cut + 1));
    else if (cut < 0 && SLUG.test(part)) slug = true;
  }
  const query = new URLSearchParams(search);
  const rawTag = parts.get("src") ?? query.get("src");
  const tag = rawTag && TAG.test(rawTag) ? rawTag : null;

  let source: LaunchSource = "direct";
  if (parts.has("invite") || query.has("invite")) source = "invite";
  else if (slug || tag?.startsWith("qr-")) source = "cafe_qr";
  else if (tag?.startsWith("bot-")) source = "bot";
  else if (parts.has("shop") || query.has("shop")) source = "cafe_link";
  else if (tag) source = "tagged_link";
  return { launch_source: source, launch_tag: tag };
}
