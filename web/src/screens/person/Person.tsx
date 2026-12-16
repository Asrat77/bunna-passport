import { ApiRequestError } from "@/api/errors";
import type { Badge, OpaqueId, Person as PersonData, PersonActivity, ReviewTag } from "@/api/types";
import type { StampLevel } from "@/design/seal/levels";
import { badgeText } from "@/data/badges";
import { doodleSeedFor, doodleTraitsFor } from "@/data/me";
import { useCoffeeDayLabel, usePerson } from "@/data/people";
import { drinkLabel } from "@/data/reviews";
import { BadgeMark } from "@/design/badge/BadgeMark";
import { Doodle } from "@/design/doodle/Doodle";
import { Sheet } from "@/design/paper/Sheet";
import { Seal } from "@/design/seal/Seal";
import { useI18n } from "@/i18n/context";
import { useNavigation } from "@/nav/Navigation";
import { BackControl } from "@/telegram/buttons";
import { Icon } from "@/ui/Icon";
import { phCaretRight, phCoffee, phCoffeeBean, phCompass, phFire, phMapPin } from "@/ui/icons";
import "../passport/passport.css";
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
  return (
    <>
      <HolderSheet person={person} />
      {person.relationship === "self" ? <SelfNote person={person} /> : null}
      <Favorites person={person} />
      {person.badges.length > 0 ? <Badges badges={person.badges} /> : null}
      <Activity person={person} />
    </>
  );
}

/**
 * Their passport's photo page, the same paper as your own: picture in the
 * frame, details as printed fields, stamps and cups as two tallies.
 */
function HolderSheet({ person }: { person: PersonData }) {
  const { t, language } = useI18n();
  const handle = `@${person.handle}`;
  const awake = person.had_cup_today === true;
  const label =
    person.had_cup_today === null ? t("doodle.other", { handle }) : t(awake ? "doodle.otherAwake" : "doodle.otherSleepy", { handle });
  const since = new Intl.DateTimeFormat(language === "am" ? "am-ET" : "en-GB", { month: "short", year: "numeric", timeZone: "UTC" }).format(
    new Date(`${person.joined_on}T12:00:00Z`),
  );
  const number = String(person.id % 1_000_000).padStart(6, "0");
  const favorite = person.highlights?.favorite_cafe ?? null;
  const area = person.highlights?.top_area ?? null;
  const weeks = person.highlights?.current_weeks ?? null;

  return (
    <Sheet
      as="header"
      className="holder person-holder"
      seed={`holder:${person.id}`}
      height={300}
      label={t("person.holderLabel", { handle: person.handle })}
      watermark={area?.name_am || "ቡና"}
      rosette={{ x: 300, y: 104, radius: 40 }}
      top={[t("passport.holderTitle"), `Nº ${number}`]}
    >
      <div className="holder__id">
        <div className="holder__photo">
          <span className="holder__frame">
            <Doodle seed={doodleSeedFor(person)} traits={doodleTraitsFor(person)} mood={awake ? "awake" : "sleepy"} size={84} label={label} />
          </span>
          {person.relationship === "friend" ? <span className="person__friend">{t("person.friend")}</span> : null}
        </div>
        <dl className="fields holder__fields">
          <div className="field holder__name">
            <dt>{t("passport.holderName")}</dt>
            <dd>{person.display_name || handle}</dd>
          </div>
          <div className="field">
            <dt>{t("passport.holderHandle")}</dt>
            <dd>{handle}</dd>
          </div>
          <div className="field">
            <dt>{t("passport.holderStanding")}</dt>
            <dd>{t(`trust.${person.trust_level}`)}</dd>
          </div>
          <div className="field">
            <dt>{t("passport.holderSince")}</dt>
            <dd className="mono">{since}</dd>
          </div>
        </dl>
      </div>

      <div className="holder__tallies">
        <div className="tally tally--stamps">
          <span className="tally__label">{t("passport.stamps")}</span>
          <span className="tally__row">
            <span className="tally__value mono">{person.stamps_count}</span>
            {favorite ? (
              <span className="seal-stack" aria-hidden="true">
                <Seal name={favorite.shop.name} level={favorite.level} size={22} decorative />
              </span>
            ) : null}
          </span>
          <span className="tally__foot">{t("passport.differentCafes")}</span>
        </div>
        <div className="tally tally--cups">
          <span className="tally__label">{t("passport.cups")}</span>
          <span className="tally__row">
            <span className="tally__value mono">{person.verified_check_ins_count}</span>
            <span className="tally__flame" aria-hidden="true">
              <Icon path={phFire} size={18} />
            </span>
          </span>
          <span className="tally__foot">
            {weeks === null
              ? t("person.badgesCount", { count: person.badges.length })
              : weeks === 0
                ? t("passport.noStreak")
                : weeks === 1
                  ? t("passport.coffeeWeekOne")
                  : t("passport.coffeeWeeks", { count: weeks })}
          </span>
        </div>
      </div>
    </Sheet>
  );
}

/** Favorite café, usual order, favorite area and habits, when they share them. */
function Favorites({ person }: { person: PersonData }) {
  const { t, language } = useI18n();
  const { push } = useNavigation();
  const h = person.highlights;
  const heading = (
    <h2 id="person-favorites" className="section-title">
      {t("person.favoritesTitle")}
    </h2>
  );

  if (!h) {
    return (
      <section className="person__section" aria-labelledby="person-favorites">
        {heading}
        <p className="notice">{t("person.favoritesHidden", { handle: person.handle })}</p>
      </section>
    );
  }

  const name = (place: { name: string; name_am: string | null }) => (language === "am" && place.name_am ? place.name_am : place.name);
  const levels = (Object.entries(h.stamp_levels) as [StampLevel, number][]).filter(([, count]) => count > 0).reverse();
  const empty = !h.favorite_cafe && !h.favorite_drink && !h.top_area;

  return (
    <section className="person__section" aria-labelledby="person-favorites">
      {heading}
      {empty ? (
        <p className="notice">{t("person.noFavorites")}</p>
      ) : (
        <>
          {h.favorite_cafe ? (
            <button type="button" className="card person-fav" onClick={() => push({ name: "shop", id: h.favorite_cafe!.shop.id })}>
              <Seal name={h.favorite_cafe.shop.name} level={h.favorite_cafe.level} size={56} decorative />
              <span className="person-fav__text">
                <span className="eyebrow">{t("person.favCafe")}</span>
                <span className="person-fav__name">{name(h.favorite_cafe.shop)}</span>
                <span className="muted person-fav__note">
                  {t("stats.regularNote", { count: h.favorite_cafe.cups, level: t(`level.${h.favorite_cafe.level}`) })}
                </span>
              </span>
              <Icon path={phCaretRight} size={18} />
            </button>
          ) : null}
          <ul className="card person-facts">
            {h.favorite_drink ? (
              <Fact icon={phCoffee} label={t("person.favDrink")} value={drinkLabel(h.favorite_drink.name, t)} note={t("stats.cupsCount", { count: h.favorite_drink.cups })} />
            ) : null}
            {h.top_area ? (
              <Fact icon={phMapPin} label={t("person.topArea")} value={name(h.top_area)} note={t("stats.cupsCount", { count: h.top_area.cups })} />
            ) : null}
            <Fact
              icon={phFire}
              label={t("person.weeks")}
              value={t("person.weeksValue", { current: h.current_weeks, best: h.longest_weeks })}
            />
            <Fact
              icon={phCompass}
              label={t("person.explored")}
              value={t("person.exploredValue", { count: h.areas, days: h.coffee_days })}
            />
            {h.average_rating !== null ? (
              <Fact icon={phCoffeeBean} label={t("person.rates")} value={t("person.ratesValue", { rating: h.average_rating.toFixed(1) })} />
            ) : null}
          </ul>
          {levels.length > 0 ? (
            <ul className="person-levels" aria-label={t("person.stampShelf")}>
              {levels.map(([level, count]) => (
                <li key={level} className={`person-levels__item person-levels__item--${level}`}>
                  <span className="mono">{count}</span> {t(`level.${level}`)}
                </li>
              ))}
            </ul>
          ) : null}
        </>
      )}
    </section>
  );
}

/** On your own public page: what it is, and whether others see your favorites. */
function SelfNote({ person }: { person: PersonData }) {
  const { t } = useI18n();
  return (
    <p className="notice person__self">
      {t("person.selfNote")}
      {person.highlights && !person.highlights.shared ? ` ${t("person.selfHidden")}` : ""}
    </p>
  );
}

function Fact({ icon, label, value, note }: { icon: string; label: string; value: string; note?: string }) {
  return (
    <li className="person-fact">
      <span className="person-fact__icon" aria-hidden="true">
        <Icon path={icon} size={18} />
      </span>
      <span className="person-fact__label muted">{label}</span>
      <span className="person-fact__value">
        {value}
        {note ? <span className="muted person-fact__note"> · {note}</span> : null}
      </span>
    </li>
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
