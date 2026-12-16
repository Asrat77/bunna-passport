import type { ReactNode } from "react";
import type { Friend, ShopAttributes, ShopDetail, Weekday } from "@/api/types";
import { useFeed } from "@/data/queries";
import { Doodle } from "@/design/doodle/Doodle";
import { LEVEL_METAL, LEVEL_THRESHOLDS, nextLevel } from "@/design/seal/levels";
import { useI18n } from "@/i18n/context";
import { PRICE_LABEL_KEYS } from "@/lib/price";
import { addisToday, nextChange, openStatus, WEEK } from "@/lib/hours";
import { Icon } from "@/ui/Icon";
import {
  phBag,
  phCar,
  phClock,
  phCoffee,
  phCoffeeBean,
  phCoffeeFill,
  phPersonSimpleWalk,
  phShareNetwork,
  phStamp,
  phTree,
  phWifiHigh,
} from "@/ui/icons";

type Stamp = ShopDetail["stamp"];

/** Small facts in a row of pills: open or not and till when, how far, the price, how many passports it has stamped. */
export function Facts({
  shop,
  distance,
  rating,
  onStamps,
}: {
  shop: ShopDetail;
  distance: string | null;
  rating: ReactNode;
  /** A tap on the stamped-passports fact: jump to your own stamp here. */
  onStamps?: () => void;
}) {
  const { t } = useI18n();
  const status = openStatus(shop.hours.schedule);
  const change = nextChange(shop.hours.schedule);
  const statusText =
    status === "open" ? t("shop.openNow") : status === "closingSoon" ? t("shop.closingSoon") : status === "closed" ? t("shop.closedNow") : null;
  const when = change ? t(change.kind === "until" ? "shop.until" : "shop.opensAt", { time: change.clock }) : null;

  return (
    <ul className="facts" aria-label={t("shop.facts")}>
      {statusText ? (
        <li className={`fact fact--${status}`}>
          <span className="fact__dot" aria-hidden="true" />
          {statusText}
          {when ? <span className="fact__soft mono">{when}</span> : null}
        </li>
      ) : null}
      {distance ? (
        <li className="fact">
          <Icon path={phPersonSimpleWalk} size={16} />
          <span className="mono">{distance}</span>
        </li>
      ) : null}
      {rating ? <li className="fact fact--button">{rating}</li> : null}
      {shop.price_band ? (
        <li className="fact">
          <span className="fact__coin" aria-hidden="true">
            ብር
          </span>
          {t(PRICE_LABEL_KEYS[shop.price_band])}
        </li>
      ) : null}
      <li className={onStamps ? "fact fact--button" : "fact"}>
        {onStamps ? (
          <button type="button" className="fact__tap" onClick={onStamps}>
            <Icon path={phStamp} size={16} />
            {shop.stamps_count > 0 ? t("shop.passports", { count: shop.stamps_count }) : t("shop.passportsNone")}
          </button>
        ) : (
          <>
            <Icon path={phStamp} size={16} />
            {shop.stamps_count > 0 ? t("shop.passports", { count: shop.stamps_count }) : t("shop.passportsNone")}
          </>
        )}
      </li>
    </ul>
  );
}

/**
 * Where you stand at this café: your stamp's level and a row of cups toward
 * the next one, or the invitation to press the first. Sharing sits here,
 * beside what you'd share.
 */
export function StampBand({ stamp, onShare }: { stamp: Stamp; onShare: () => void }) {
  const { t } = useI18n();
  if (!stamp) {
    return (
      <section id="shop-stamp" className="stamp-band stamp-band--empty" aria-labelledby="stamp-band">
        <div className="stamp-band__text">
          <h2 id="stamp-band" className="stamp-band__title">
            {t("shop.firstStampTitle")}
          </h2>
          <p className="stamp-band__note">{t("shop.firstStampBody")}</p>
        </div>
        <Cups filled={0} total={1} />
      </section>
    );
  }

  const cups = stamp.check_ins_count;
  const next = nextLevel(cups);
  const target = next ? (LEVEL_THRESHOLDS.find(([level]) => level === next)?.[1] ?? cups) : cups;
  const metal = LEVEL_METAL[stamp.level];
  return (
    <section id="shop-stamp" className="stamp-band" aria-labelledby="stamp-band" style={{ ["--metal" as string]: metal.face, ["--metal-deep" as string]: metal.dark }}>
      <div className="stamp-band__text">
        <h2 id="stamp-band" className="stamp-band__title">
          <span className="stamp-band__medal" aria-hidden="true" />
          {t("shop.levelStamp", { level: t(`level.${stamp.level}`) })}
        </h2>
        <p className="stamp-band__note">
          {t(cups === 1 ? "map.cupsOne" : "map.cups", { count: cups })}
          {next && stamp.visits_to_next_level
            ? ` · ${t("shop.moreTo", { count: stamp.visits_to_next_level, level: t(`level.${next}`) })}`
            : ` · ${t("shop.topLevel")}`}
        </p>
      </div>
      <Cups filled={cups} total={target} />
      <button type="button" className="stamp-band__share" onClick={onShare}>
        <Icon path={phShareNetwork} size={18} />
        {t("shop.shareStamp")}
      </button>
    </section>
  );
}

/** One cup per visit the next level asks for, the ones you've had filled. Long rows become a bar. */
function Cups({ filled, total }: { filled: number; total: number }) {
  if (total > 10) {
    return (
      <div className="cups-bar" aria-hidden="true">
        <span style={{ width: `${Math.min(100, (filled / total) * 100)}%` }} />
      </div>
    );
  }
  return (
    <div className="cups" aria-hidden="true">
      {Array.from({ length: total }, (_, i) => (
        <span key={i} className={i < filled ? "cups__cup cups__cup--full" : "cups__cup"}>
          <Icon path={i < filled ? phCoffeeFill : phCoffee} size={20} />
        </span>
      ))}
    </div>
  );
}

/** Friends whose recent visits in your feed were here. Nothing for strangers or when none were. */
export function FriendsHere({ shopId }: { shopId: number }) {
  const { t } = useI18n();
  const feed = useFeed();
  const seen = new Map<number, Friend>();
  for (const item of feed.data?.pages.flatMap((page) => page.items) ?? []) {
    if (item.shop.id === shopId && !seen.has(item.user.id)) seen.set(item.user.id, item.user);
  }
  const friends = [...seen.values()];
  if (friends.length === 0) return null;
  const first = friends[0].display_name || `@${friends[0].handle}`;
  const text =
    friends.length === 1
      ? t("shop.friendsOne", { name: first })
      : t("shop.friendsMany", { name: first, count: friends.length - 1 });
  return (
    <section className="friends-here">
      <div className="friends-here__faces" aria-hidden="true">
        {friends.slice(0, 4).map((friend) => (
          <span key={friend.id} className="friends-here__face">
            <Doodle seed={friend.avatar_seed ?? friend.handle} traits={friend.avatar_traits ?? undefined} mood="awake" size={36} background="none" crop="tile" decorative />
          </span>
        ))}
      </div>
      <p>{text}</p>
    </section>
  );
}

/** The week's hours, Monday first, today marked. Nothing when nobody has added them. */
export function Hours({ shop }: { shop: ShopDetail }) {
  const { t } = useI18n();
  const schedule = shop.hours.schedule;
  if (!schedule || Object.keys(schedule).length === 0) return null;
  const today = addisToday();
  return (
    <section className="card hours" aria-labelledby="shop-hours">
      <h2 id="shop-hours" className="eyebrow">
        <Icon path={phClock} size={14} />
        {t("shop.hours")}
      </h2>
      <dl className="hours__week">
        {WEEK.map((day: Weekday) => {
          const intervals = schedule[day] ?? [];
          return (
            <div key={day} className={day === today ? "hours__day hours__day--today" : "hours__day"}>
              <dt>{t(`day.${day}`)}</dt>
              <dd className="mono">
                {intervals.length === 0 ? t("shop.closedDay") : intervals.map(({ opens, closes }) => `${opens}–${closes}`).join(", ")}
              </dd>
            </div>
          );
        })}
      </dl>
    </section>
  );
}

const AMENITY_ICONS: Record<keyof ShopAttributes, string> = {
  wifi: phWifiHigh,
  outdoor_seating: phTree,
  jebena_service: phCoffeeBean,
  espresso_bar: phCoffee,
  takeaway: phBag,
  parking: phCar,
};

/** What the café has, as icon tiles. Nothing when nobody has said. */
export function Amenities({ shop }: { shop: ShopDetail }) {
  const { t } = useI18n();
  const keys = (Object.keys(AMENITY_ICONS) as (keyof ShopAttributes)[]).filter((key) => shop.attributes[key]);
  if (keys.length === 0) return null;
  return (
    <section className="card amenities" aria-labelledby="shop-amenities">
      <h2 id="shop-amenities" className="eyebrow">
        {t("shop.amenities")}
      </h2>
      <ul>
        {keys.map((key) => (
          <li key={key}>
            <Icon path={AMENITY_ICONS[key]} size={20} />
            {t(`shop.tag.${key}`)}
          </li>
        ))}
      </ul>
    </section>
  );
}
