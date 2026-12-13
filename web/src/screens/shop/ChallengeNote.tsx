import type { ShopDetail } from "@/api/types";
import { badgeText } from "@/data/badges";
import { challengeCounts, challengeLastDay, challengeProgress, challengeRunning, useChallenges } from "@/data/challenges";
import { ChallengeSlots } from "@/design/badge/ChallengeSlots";
import { useI18n } from "@/i18n/context";
import { useNavigation } from "@/nav/Navigation";
import { Icon } from "@/ui/Icon";
import { phCaretRight } from "@/ui/icons";

/**
 * On a café that counts toward a running challenge, such as any Bole café
 * for Bole 5: whether a stamp here counts (or already did) and how far you
 * are. Tapping it opens the passport, where the challenge card is.
 */
export function ChallengeNote({ shop }: { shop: ShopDetail }) {
  const { t, language } = useI18n();
  const { switchTab } = useNavigation();
  const badge = useChallenges().find((challenge) => challengeRunning(challenge) && challengeCounts(challenge, shop));
  if (!badge) return null;

  const name = badgeText(badge, t).name;
  const { visited, goal } = challengeProgress(badge);
  const earned = Boolean(badge.earned_at);
  const here = badge.challenge!.shops.some((listed) => listed.id === shop.id && listed.visited);
  const area = badge.challenge!.neighborhood;
  const areaName = area ? (language === "am" && area.name_am ? area.name_am : area.name) : shop.neighborhood.name;
  const title = earned ? t("challenge.shopFinished", { name }) : here ? t("challenge.shopCounted", { name }) : t("challenge.shopCounts", { name });

  return (
    <button type="button" className="challenge-note" onClick={() => switchTab("passport")}>
      <span className="challenge-note__text">
        <span className="challenge-note__title">{title}</span>
        <span className="challenge-note__meta">
          {t("challenge.shopProgress", { progress: visited, threshold: goal, date: challengeLastDay(badge, language) })}
        </span>
      </span>
      <ChallengeSlots filled={visited} total={goal} size="small" doneLabel={t("challenge.visited")} emptyLabel={t("challenge.emptySlot", { area: areaName })} />
      <Icon path={phCaretRight} size={16} />
    </button>
  );
}
