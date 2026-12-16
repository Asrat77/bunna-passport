import { useQuery } from "@tanstack/react-query";
import { useCallback } from "react";
import { api } from "@/api/client";
import type { OpaqueId } from "@/api/types";
import { useAuth } from "@/auth/AuthProvider";
import { useI18n } from "@/i18n/context";
import { addisCoffeeDay, shiftDay } from "@/lib/coffeeDay";
import { useNavigation } from "@/nav/Navigation";
import { useProfile } from "./queries";

/** Someone's public page. */
export function usePerson(id: OpaqueId) {
  const enabled = useAuth().status === "signedIn";
  return useQuery({ queryKey: ["person", id], queryFn: async () => (await api.getPerson(id)).data, enabled });
}

/**
 * Opens the page a handle points to: someone else's profile, or your own
 * Profile screen when it's you.
 */
export function useOpenPerson() {
  const { push } = useNavigation();
  const { data: me } = useProfile();
  return useCallback(
    (person: { id: OpaqueId }) => push(me && me.id === person.id ? { name: "profile" } : { name: "person", id: person.id }),
    [push, me],
  );
}

/** Day labels from the coffee day the server sends, in Addis time. */
export function useCoffeeDayLabel() {
  const { t, language } = useI18n();
  return (day: string) => {
    const today = addisCoffeeDay(new Date());
    if (day === today) return t("friends.today");
    if (day === shiftDay(today, -1)) return t("friends.yesterday");
    return new Date(`${day}T12:00:00Z`).toLocaleDateString(language === "am" ? "am-ET" : "en-GB", {
      weekday: "short",
      day: "numeric",
      month: "short",
      timeZone: "UTC",
    });
  };
}
