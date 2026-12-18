import { requestWriteAccess } from "@telegram-apps/sdk-react";
import { inTelegram } from "./sdk";

/**
 * Asks Telegram to let the bot message this person, for someone who opened
 * the Mini App without ever pressing Start in the bot. Resolves true only
 * when they said yes. Telegram shows its own prompt, and answers at once for
 * people who already allowed it.
 */
export async function askToMessage(): Promise<boolean> {
  if (!inTelegram || !requestWriteAccess.isAvailable()) return false;
  try {
    return (await requestWriteAccess()) === "allowed";
  } catch {
    return false;
  }
}
