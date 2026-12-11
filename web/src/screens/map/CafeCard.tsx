import type { PassportStamp, Shop } from "@/api/types";
import { secondName, stampSubline } from "@/lib/shopNames";
import { CHECK_IN_RANGE_METERS } from "@/data/checkin";
import { useReviewSummary } from "@/data/queries";
import { isEthiopic } from "@/design/script";
import { Sheet } from "@/design/paper/Sheet";
import { InkStamp } from "@/design/stamp/InkStamp";
import { stampDate, stampRotation } from "@/design/stamp/geometry";
import { nextLevel } from "@/design/seal/levels";
import { useI18n } from "@/i18n/context";
import { formatMeters } from "@/lib/distance";
import { openStatus } from "@/lib/hours";
import { openInMaps } from "@/lib/maps";
import { Icon } from "@/ui/Icon";
import { visaNumber } from "../shop/VisaHero";
import "./map.css";
import { phArrowRight, phCoffeeFill, phNavigationArrow, phPersonSimpleWalk, phStamp, phX } from "@/ui/icons";

type Props = {
  shop: Shop;
  stamp: PassportStamp | undefined;
  distance: number | null;
  onOpen: () => void;
  onClose: () => void;
};

/** A steady walk, about 4.8 km/h. */
const WALK_METERS_PER_MINUTE = 80;
/** Past this a walking time stops being the useful number. */
const WALKABLE_METERS = 3000;

/**
 * The card a café pin opens on the map, printed as a small visa slip on the
 * same paper as the café's page: who it is, your stamp's corner, and how far,
 * how rated and where it stands in your passport as pills, so you can decide
 * without leaving the map. "View café" goes on to the full page.
 */
export function CafeCard({ shop, stamp, distance, onOpen, onClose }: Props) {
  const { t, language } = useI18n();
  const summary = useReviewSummary(shop.id);
  const status = openStatus(shop.hours?.schedule);
  const statusText =
    status === "open" ? t("shop.openNow") : status === "closingSoon" ? t("shop.closingSoon") : status === "closed" ? t("shop.closedNow") : null;
  const area = language === "am" ? shop.neighborhood.name_am : shop.neighborhood.name;
  const other = secondName(shop);

  const walk =
    distance === null
      ? null
      : distance <= CHECK_IN_RANGE_METERS
        ? { kind: "inRange" as const, text: `${formatMeters(distance)} · ${t("map.inRange")}` }
        : distance <= WALKABLE_METERS
          ? {
              kind: "walk" as const,
              text: `${formatMeters(distance)} · ${t("map.walk", { minutes: Math.max(1, Math.round(distance / WALK_METERS_PER_MINUTE)) })}`,
            }
          : { kind: "far" as const, text: `${formatMeters(distance)} ${t("map.away")}` };

  const rating = summary.data;
  const rated = rating && rating.rating_average !== null && rating.rating_count > 0;
  const ratingCount = rated ? (rating.rating_count === 1 ? t("map.ratingsOne") : t("map.ratings", { count: rating.rating_count })) : null;

  const next = stamp ? nextLevel(stamp.check_ins_count) : null;
  const cups = stamp ? (stamp.check_ins_count === 1 ? t("map.cupsOne") : t("map.cups", { count: stamp.check_ins_count })) : "";
  const passportNote = stamp
    ? next && stamp.visits_to_next_level
      ? `${t(`level.${stamp.level}`)} · ${t("map.toNext", { count: stamp.visits_to_next_level, level: t(`level.${next}`) })}`
      : `${t(`level.${stamp.level}`)} · ${cups}`
    : t("map.firstVisit");

  return (
    <section className="cafe-card" aria-label={shop.name}>
      <Sheet
        as="div"
        className="sheet--slip cafe-slip"
        seed={`${shop.id}`}
        height={220}
        watermark={shop.neighborhood.name_am || undefined}
        rosette={{ x: 300, y: 92, radius: 38 }}
        top={[`${t("shop.visaTitle")} · Nº ${visaNumber(shop.id)}`]}
      >
        <button type="button" className="cafe-slip__close" aria-label={t("map.close")} onClick={onClose}>
          <Icon path={phX} size={18} />
        </button>

        <div className="cafe-slip__head">
          <button type="button" className="cafe-slip__title" onClick={onOpen}>
            <span className={isEthiopic(shop.name) ? "cafe-slip__name ethiopic" : "cafe-slip__name"}>{shop.name}</span>
            {other ? (
              <span className="cafe-slip__other" lang={isEthiopic(other) ? "am" : "en"}>
                {other}
              </span>
            ) : null}
            <span className="cafe-slip__where">
              {area}
              {statusText ? (
                <>
                  {" · "}
                  <span className={`cafe-slip__status cafe-slip__status--${status}`}>{statusText}</span>
                </>
              ) : null}
            </span>
          </button>
          <div className="cafe-slip__stamp">
            <InkStamp
              name={shop.name}
              amharic={stampSubline(shop, shop.neighborhood.name_am)}
              date={stamp ? stampDate(stamp.earned_at) : t("shop.yourStamp")}
              level={stamp?.level ?? "none"}
              size={80}
              rotation={stamp ? stampRotation(`${shop.id}`) - 8 : -6}
              label={stamp ? `${shop.name}, ${t(`level.${stamp.level}`)}` : `${shop.name}, ${t("shop.notYet")}`}
            />
          </div>
        </div>

        <ul className="facts cafe-slip__facts" aria-label={t("shop.facts")}>
          <li className={walk?.kind === "inRange" ? "fact fact--open" : "fact"}>
            {walk?.kind === "inRange" ? <span className="fact__dot" aria-hidden="true" /> : <Icon path={phPersonSimpleWalk} size={16} />}
            <span>{walk ? walk.text : t("map.noFix")}</span>
          </li>
          <li className="fact">
            <Icon path={phCoffeeFill} size={16} />
            {rated ? (
              <>
                <span className="mono">{rating.rating_average!.toFixed(1)}</span>
                <span className="fact__soft">{ratingCount}</span>
              </>
            ) : (
              <span className="fact__soft">{summary.isPending ? "…" : t("map.noRatings")}</span>
            )}
          </li>
          <li className="fact">
            <Icon path={phStamp} size={16} />
            {passportNote}
          </li>
        </ul>

        <div className="cafe-card__actions">
          <button type="button" className="cafe-card__button" onClick={() => openInMaps(shop)}>
            <Icon path={phNavigationArrow} size={18} />
            {t("map.directions")}
          </button>
          <button type="button" className="cafe-card__button cafe-card__button--primary" onClick={onOpen}>
            {t("map.viewCafe")}
            <Icon path={phArrowRight} size={18} />
          </button>
        </div>
      </Sheet>
    </section>
  );
}
