import { useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/api/client";
import type { OpaqueId, User } from "@/api/types";
import { track } from "@/lib/analytics";
import { askToMessage } from "@/telegram/writeAccess";

/**
 * Picks (or, with null, drops) the café for someone's first cup. The server
 * works out when the bot reminds them. If the bot can't message them yet,
 * Telegram is asked first, so the reminder can reach them.
 */
export function usePlanFirstCup() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ shopId, from }: { shopId: OpaqueId | null; from: "guide" | "shop" }) => {
      const profile = queryClient.getQueryData<User>(["profile"]);
      const botChat = shopId !== null && !profile?.bot_chat ? await askToMessage() : false;
      const { data } = await api.updateProfile({ first_cup_shop_id: shopId, ...(botChat ? { bot_chat: true } : {}) });
      track(shopId === null ? "first_cup_dropped" : "first_cup_planned", { from, bot_chat: data.bot_chat });
      return data;
    },
    onSuccess: (data) => queryClient.setQueryData(["profile"], data),
  });
}

/** "tomorrow at 07:30", "Sat at 09:15": when the reminder comes, in Addis time. */
export function reminderWhen(remindAt: string, language: "en" | "am", now = new Date()): { day: string; time: string } {
  const at = new Date(remindAt);
  const zone = "Africa/Addis_Ababa";
  const dayKey = (date: Date) => date.toLocaleDateString("en-CA", { timeZone: zone });
  const tomorrow = new Date(now.getTime() + 24 * 60 * 60 * 1000);
  const locale = language === "am" ? "am-ET" : "en-GB";
  const time = at.toLocaleTimeString("en-GB", { timeZone: zone, hour: "2-digit", minute: "2-digit", hour12: false });
  if (dayKey(at) === dayKey(tomorrow)) return { day: "tomorrow", time };
  return { day: at.toLocaleDateString(locale, { timeZone: zone, weekday: "long" }), time };
}
