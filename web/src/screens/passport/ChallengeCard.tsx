import type { BadgeProgress } from "@/api/types";
import { badgeText } from "@/data/badges";
import { challengeLastDay, challengeProgress, useChallenges } from "@/data/challenges";
import { BadgeMark } from "@/design/badge/BadgeMark";
import { ChallengeSlots } from "@/design/badge/ChallengeSlots";
import { useI18n } from "@/i18n/context";
import { useNavigation } from "@/nav/Navigation";
import { Icon } from "@/ui/Icon";
import { phCaretRight, phCheck, phMagnifyingGlass } from "@/ui/icons";

/**
 * A running challenge: Bole 10 lists the cafés you still need; Bole 5 lets
 * any café in the area count, so it shows the stamp slots filling and the
 * cafés that filled them. Each café opens its page, where the check-in is.
 * The server only sends a challenge while it runs, or once you've earned it.
 */
export function ChallengeCards() {
  const challenges = useChallenges();
  if (challenges.length === 0) return null;
  return (
    <>
      {challenges.map((badge) => (
        <ChallengeCard key={badge.id} badge={badge} />
      ))}
    </>
  );
}

function ChallengeCard({ badge }: { badge: BadgeProgress }) {
  const { t, language } = useI18n();
  const { push } = useNavigation();
  const challenge = badge.challenge!;
  const text = badgeText(badge, t);
  const earned = Boolean(badge.earned_at);
  const { visited, goal } = challengeProgress(badge);
  const area = challenge.neighborhood;
  const areaName = area ? (language === "am" && area.name_am ? area.name_am : area.name) : null;

  return (
    <section className={area ? "card challenge challenge--area" : "card challenge"} aria-labelledby={`challenge-${badge.id}`}>
      <div className="challenge__head">
        <BadgeMark artworkKey={badge.artwork_key} tier={badge.tier} earned={earned} size={44} label={text.name} />
        <div>
          <h2 className="section-title" id={`challenge-${badge.id}`}>
            {text.name}
          </h2>
          <p className="muted challenge__sub">
            {earned ? t("challenge.done") : t("challenge.until", { date: challengeLastDay(badge, language) })}
            {" · "}
            <span className="mono">{t("badge.progress", { progress: visited, threshold: goal })}</span>
          </p>
        </div>
      </div>
      <p className="challenge__description">{text.description}</p>
      {areaName ? (
        <ChallengeSlots filled={visited} total={goal} doneLabel={t("challenge.visited")} emptyLabel={t("challenge.emptySlot", { area: areaName })} />
      ) : null}
      {challenge.shops.length > 0 ? (
        <ul className="challenge__shops">
          {challenge.shops.map((shop) => (
            <li key={shop.id}>
              <button type="button" className="challenge__shop" onClick={() => push({ name: "shop", id: shop.id })}>
                <span className={shop.visited ? "challenge__tick challenge__tick--done" : "challenge__tick"} aria-hidden="true">
                  {shop.visited ? <Icon path={phCheck} size={14} /> : null}
                </span>
                <span className="challenge__shop-name">{language === "am" && shop.name_am ? shop.name_am : shop.name}</span>
                <Icon path={phCaretRight} size={16} />
                <span className="visually-hidden">{t(shop.visited ? "challenge.visited" : "challenge.notVisited")}</span>
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      {area && areaName && !earned ? (
        <button type="button" className="challenge__find" onClick={() => push({ name: "cafes", neighborhoodId: area.id })}>
          <Icon path={phMagnifyingGlass} size={18} />
          {t("challenge.find", { area: areaName })}
        </button>
      ) : null}
    </section>
  );
}
