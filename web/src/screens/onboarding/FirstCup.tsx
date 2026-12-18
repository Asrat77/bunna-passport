import type { OpaqueId, User } from "@/api/types";
import { reminderWhen, usePlanFirstCup } from "@/data/firstCup";
import { usePassport, useProfile } from "@/data/queries";
import { useI18n } from "@/i18n/context";
import { Icon } from "@/ui/Icon";
import { phCoffee } from "@/ui/icons";
import "./firstStamp.css";

/** "We'll remind you tomorrow at 07:30 to come here." */
export function ReminderLine({ profile }: { profile: User }) {
  const { t, language } = useI18n();
  const remindAt = profile.first_cup?.remind_at;
  if (!remindAt) return null;
  const when = reminderWhen(remindAt, language);
  return (
    <>
      <p className="first-stamp__note">
        {when.day === "tomorrow" ? t("firstCup.remindTomorrow", { time: when.time }) : t("firstCup.remindOn", when)}
      </p>
      {profile.bot_chat ? null : <p className="first-stamp__note">{t("firstCup.noMessages")}</p>}
    </>
  );
}

/**
 * On a café's page, for someone with no stamp who isn't there: make it the
 * first cup and the bot reminds them the morning it opens. PostHog showed
 * new people opening the app at home and leaving with nothing to do.
 */
export function FirstCupOnShop({ shopId }: { shopId: OpaqueId }) {
  const { t } = useI18n();
  const { data: passport } = usePassport();
  const { data: profile } = useProfile();
  const plan = usePlanFirstCup();

  if (!passport || !profile || passport.stamped_count > 0) return null;
  const plannedHere = profile.first_cup?.shop_id === shopId;

  return (
    <section className="card first-cup" aria-labelledby="first-cup-title">
      <h2 id="first-cup-title" className="first-stamp__kicker mono">
        <Icon path={phCoffee} size={14} />
        {t("firstCup.title")}
      </h2>
      {plannedHere ? (
        <>
          <ReminderLine profile={profile} />
          <div className="first-stamp__actions">
            <button
              type="button"
              className="first-stamp__button"
              disabled={plan.isPending}
              onClick={() => plan.mutate({ shopId: null, from: "shop" })}
            >
              {t("firstCup.drop")}
            </button>
          </div>
        </>
      ) : (
        <>
          <p className="first-stamp__note">{t("firstCup.pitch")}</p>
          <div className="first-stamp__actions">
            <button
              type="button"
              className="first-stamp__button first-stamp__button--primary"
              aria-busy={plan.isPending || undefined}
              disabled={plan.isPending}
              onClick={() => plan.mutate({ shopId, from: "shop" })}
            >
              {t("firstCup.planHere")}
            </button>
          </div>
        </>
      )}
    </section>
  );
}
