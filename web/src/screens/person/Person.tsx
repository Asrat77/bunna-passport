import { ApiRequestError } from "@/api/errors";
import type { Badge, OpaqueId, Person as PersonData, PersonActivity, ReviewTag } from "@/api/types";
import { badgeText } from "@/data/badges";
import { doodleSeedFor, doodleTraitsFor } from "@/data/me";
import { useCoffeeDayLabel, usePerson } from "@/data/people";
import { drinkLabel } from "@/data/reviews";
import { BadgeMark } from "@/design/badge/BadgeMark";
import { Doodle } from "@/design/doodle/Doodle";
import { useI18n } from "@/i18n/context";
import { useNavigation } from "@/nav/Navigation";
import { BackControl } from "@/telegram/buttons";
import { StatStrip } from "@/ui/StatStrip";
import "./person.css";

/**
 * Someone else's page, opened from their handle on a board, a review or the
 * friends feed. It shows what they already show elsewhere; the server
 * decides how much of their recent coffee a viewer gets to see.
 */
export function Person({ id }: { id: OpaqueId }) {
  const { t } = useI18n();
  const { back } = useNavigation();
  const { data: person, isPending, isError, error, refetch } = usePerson(id);
  const gone = error instanceof ApiRequestError && error.status === 404;

  return (
    <main className="screen screen--glow person">
      <BackControl onBack={back} label={t("common.back")} />
      {isPending ? (
        <div className="skeleton" style={{ height: 320 }} />
      ) : gone ? (
        <p className="notice">{t("person.notFound")}</p>
      ) : isError || !person ? (
        <div className="notice notice--caution">
          {t("common.somethingWrong")}{" "}
          <button type="button" className="link-button" onClick={() => void refetch()}>
            {t("common.retry")}
          </button>
        </div>
      ) : (
        <PersonBody person={person} />
      )}
    </main>
  );
}

function PersonBody({ person }: { person: PersonData }) {
  const { t, language } = useI18n();
  const handle = `@${person.handle}`;
  const awake = person.had_cup_today === true;
  const label =
    person.had_cup_today === null ? t("doodle.other", { handle }) : t(awake ? "doodle.otherAwake" : "doodle.otherSleepy", { handle });
  const since = new Intl.DateTimeFormat(language === "am" ? "am-ET" : "en-GB", { month: "short", year: "numeric", timeZone: "UTC" }).format(
    new Date(`${person.joined_on}T12:00:00Z`),
  );

  return (
    <>
      <header className="person__header">
        <Doodle seed={doodleSeedFor(person)} traits={doodleTraitsFor(person)} mood={awake ? "awake" : "sleepy"} size={96} label={label} />
        <h1 className="person__name">{person.display_name || handle}</h1>
        <span className="person__handle">
          {t("passport.handleLine", { handle: person.handle, trust: t(`trust.${person.trust_level}`), date: since })}
        </span>
        {person.relationship === "friend" ? <span className="person__friend">{t("person.friend")}</span> : null}
      </header>

      <StatStrip
        stats={[
          { value: person.stamps_count, label: t("passport.stamps") },
          { value: person.verified_check_ins_count, label: t("passport.cups") },
          { value: person.badges.length, label: t("person.badges") },
        ]}
      />

      {person.badges.length > 0 ? <Badges badges={person.badges} /> : null}
      <Activity person={person} />
    </>
  );
}

function Badges({ badges }: { badges: Badge[] }) {
  const { t } = useI18n();
  return (
    <section className="person__section" aria-labelledby="person-badges">
      <h2 id="person-badges" className="section-title">
        {t("person.badges")}
      </h2>
      <ul className="person-badges">
        {badges.map((badge) => {
          const text = badgeText(badge, t);
          return (
            <li key={badge.id} className="person-badges__item" title={text.description}>
              <BadgeMark
                artworkKey={badge.artwork_key}
                tier={badge.tier}
                earned
                size={52}
                label={t("badge.label", { name: text.name, state: t("badge.stateEarned") })}
              />
              <span className="person-badges__name">{text.name}</span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function Activity({ person }: { person: PersonData }) {
  const { t } = useI18n();
  const { kind, items } = person.activity;
  const title = kind === "reviews" ? t("person.reviewsTitle") : t("person.visitsTitle");

  return (
    <section className="person__section" aria-labelledby="person-activity">
      <h2 id="person-activity" className="section-title">
        {title}
      </h2>
      {kind === "hidden" ? (
        <p className="notice">{t("person.hidden", { handle: person.handle })}</p>
      ) : items.length === 0 ? (
        <p className="notice">{t(kind === "reviews" ? "person.noReviews" : "person.noVisits")}</p>
      ) : (
        <ul className="card person-activity">
          {items.map((item) => (
            <ActivityRow key={item.id} item={item} />
          ))}
        </ul>
      )}
      {kind === "reviews" ? <p className="muted person__foot">{t("person.friendsSeeMore")}</p> : null}
    </section>
  );
}

function ActivityRow({ item }: { item: PersonActivity }) {
  const { t, language } = useI18n();
  const { push } = useNavigation();
  const dayLabel = useCoffeeDayLabel();
  const shop = language === "am" ? item.shop.name_am || item.shop.name : item.shop.name;
  const area = language === "am" ? item.shop.neighborhood.name_am : item.shop.neighborhood.name;
  const extras = [item.drink ? drinkLabel(item.drink, t) : null, item.rating ? "★".repeat(item.rating) : null].filter(Boolean).join(" · ");

  return (
    <li>
      <button type="button" className="person-activity__row" onClick={() => push({ name: "shop", id: item.shop.id })}>
        <span className="person-activity__text">
          <span className="person-activity__shop">{shop}</span>
          <span className="person-activity__meta muted">
            {dayLabel(item.coffee_day)} · {area}
            {extras ? ` · ${extras}` : ""}
          </span>
          {item.note ? <span className="person-activity__note">“{item.note}”</span> : null}
          {item.tags.length > 0 ? (
            <span className="person-activity__tags muted">{item.tags.map((tag) => t(`tag.${tag as ReviewTag}`)).join(" · ")}</span>
          ) : null}
        </span>
        {item.stamp_earned ? <span className="person-activity__stamp mono">{t("person.newStamp")}</span> : null}
      </button>
    </li>
  );
}
