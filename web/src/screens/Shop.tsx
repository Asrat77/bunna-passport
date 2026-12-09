import { phCheck, phMapPin, phPencilSimple, phShareNetwork } from "@/ui/icons";
import { secondName, stampSubline } from "@/lib/shopNames";
import { useState } from "react";
import type { ShopAttributes, ShopDetail } from "@/api/types";
import { useCatalog, useShop, useShopAccounts } from "@/data/queries";
import { useStampsByShop } from "@/data/stamps";
import { InkStamp } from "@/design/stamp/InkStamp";
import { stampDate, stampRotation } from "@/design/stamp/geometry";
import { useI18n } from "@/i18n/context";
import { distanceMeters, formatMeters } from "@/lib/distance";
import { openStatus } from "@/lib/hours";
import { openInMaps } from "@/lib/maps";
import { PRICE_LABEL_KEYS } from "@/lib/price";
import { useLocation } from "@/location/LocationProvider";
import { useNavigation } from "@/nav/Navigation";
import { BackControl, PrimaryAction } from "@/telegram/buttons";
import { AddChip, FilterChip, TagChip } from "@/ui/Chip";
import { Icon } from "@/ui/Icon";
import { StatStrip } from "@/ui/StatStrip";
import { ShopMenu } from "./menu/Menu";
import { ReviewComposer } from "./review/ReviewComposer";
import { ReviewHighlights, ScoreLine, ShopReviews, useVisitToReview } from "./review/ShopReviews";
import "./shop.css";
import "./contribute/contribute.css";

type Section = "overview" | "photos" | "reviews";

/** "Near" enough that the first step of the directions counts as done. */
const IN_THE_AREA_METERS = 1000;

export function Shop({ id }: { id: number }) {
  const { t, language } = useI18n();
  const { back, push } = useNavigation();
  const { data: shop, isPending, isError, refetch } = useShop(id);
  const [section, setSection] = useState<Section>("overview");

  return (
    <main className="screen shop">
      <BackControl onBack={back} label={t("common.back")} />
      {isPending ? (
        <div className="skeleton" style={{ height: 320 }} />
      ) : isError || !shop ? (
        <div className="notice notice--caution">
          {t("common.somethingWrong")}{" "}
          <button type="button" className="link-button" onClick={() => void refetch()}>
            {t("common.retry")}
          </button>
        </div>
      ) : (
        <ShopBody shop={shop} section={section} onSection={setSection} language={language} />
      )}
      <PrimaryAction text={t("shop.checkInHere")} onClick={() => push({ name: "checkin", shopId: id })} />
    </main>
  );
}

function ShopBody({
  shop,
  section,
  onSection,
  language,
}: {
  shop: ShopDetail;
  section: Section;
  onSection: (section: Section) => void;
  language: string;
}) {
  const { t } = useI18n();
  const { push } = useNavigation();
  const { fix } = useLocation();
  const catalog = useCatalog();
  const stamps = useStampsByShop();
  const distance = fix ? distanceMeters(fix, shop) : null;
  const status = openStatus(shop.hours.schedule);
  const area = language === "am" ? shop.neighborhood.name_am : shop.neighborhood.name;
  const other = secondName(shop);
  const landmark = usefulLandmark(shop);
  const areaShops = (catalog.data ?? []).filter((s) => s.neighborhood.id === shop.neighborhood.id);
  const areaStamped = areaShops.filter((s) => stamps.has(s.id)).length;
  // The shop is fetched without signing in (it's cached for everyone), so the
  // viewer's own stamp comes from their passport.
  const stamp = shop.stamp ?? stamps.get(shop.id) ?? null;
  const visitToReview = useVisitToReview(shop.id);
  const claim = useShopAccounts().data?.get(shop.id);

  const statusText =
    status === "open" ? t("shop.openNow") : status === "closingSoon" ? t("shop.closingSoon") : status === "closed" ? t("shop.closedNow") : null;
  const tags = (Object.keys(shop.attributes) as (keyof ShopAttributes)[]).filter((key) => shop.attributes[key]);

  return (
    <>
      <header className="shop__hero">
        <div className="shop__stamp">
          <InkStamp
            name={shop.name}
            amharic={stampSubline(shop, shop.neighborhood.name_am)}
            date={stamp ? stampDate(stamp.earned_at) : t("shop.yourStamp")}
            level={stamp?.level ?? "none"}
            size={124}
            rotation={stamp ? stampRotation(`${shop.id}`) : 0}
            label={
              stamp
                ? `${shop.name}, ${t(`level.${stamp.level}`)}, ${stampDate(stamp.earned_at)}`
                : `${shop.name}, ${t("shop.notYet")}`
            }
          />
          {stamp ? null : <span className="shop__not-yet mono">{t("shop.notYet")}</span>}
        </div>
        <h1 className="shop__name">{shop.name}</h1>
        {other ? <span className="shop__name-am">{other}</span> : null}
        <span className="shop__where">
          {area}
          {distance !== null ? (
            <>
              {" · "}
              <span className="mono">{formatMeters(distance)}</span>
            </>
          ) : null}
          {statusText ? (
            <>
              {" · "}
              <span className={`shop__status shop__status--${status}`}>{statusText}</span>
            </>
          ) : null}
        </span>
        <ScoreLine shopId={shop.id} onOpen={() => onSection("reviews")} />
        {stamp ? (
          <button type="button" className="shop__share" onClick={() => push({ name: "share", target: { shopId: shop.id }, shopName: shop.name })}>
            <Icon path={phShareNetwork} size={18} />
            {t("shop.shareStamp")}
          </button>
        ) : null}
      </header>

      <StatStrip
        stats={[
          // No price yet reads as a dash nobody can act on, so the cell waits for one.
          ...(shop.price_band
            ? [
                {
                  value: t(PRICE_LABEL_KEYS[shop.price_band]),
                  label: (shop.price_band_reports ?? 0) > 0 ? t("shop.priceFromReviews") : t("shop.price"),
                },
              ]
            : []),
          { value: stamp?.check_ins_count ?? 0, label: t("shop.yourCups") },
          { value: `${areaStamped}/${areaShops.length}`, label: t("shop.areaPage", { area }) },
        ]}
      />

      <div className="chip-row" role="group" aria-label={t("shop.sections")}>
        {(["overview", "photos", "reviews"] as const).map((key) => (
          <FilterChip key={key} selected={section === key} onClick={() => onSection(key)}>
            {t(`shop.${key}`)}
          </FilterChip>
        ))}
      </div>

      {section === "overview" ? (
        <>
          {visitToReview ? <ReviewComposer key={visitToReview.id} visit={visitToReview} /> : null}
          <ShopMenu items={shop.menu ?? []} />
          <section className="card getting-there" aria-labelledby="getting-there">
            <h2 id="getting-there" className="eyebrow">
              {t("shop.gettingThere")}
            </h2>
            <ol>
              <Step done={distance !== null && distance < IN_THE_AREA_METERS}>{t("shop.stepArea", { area })}</Step>
              {landmark ? <Step done={false}>{landmark}</Step> : null}
            </ol>
            <button type="button" className="getting-there__maps" onClick={() => openInMaps(shop)}>
              <Icon path={phMapPin} size={18} />
              {t("shop.stepOpenMaps")}
            </button>
          </section>
          <PhotoStrip shop={shop} onAll={() => onSection("photos")} />
          <ReviewHighlights shopId={shop.id} />
          <div className="chip-wrap">
            {tags.map((tag) => (
              <TagChip key={tag}>{t(`shop.tag.${tag}`)}</TagChip>
            ))}
            <AddChip icon={<Icon path={phPencilSimple} size={16} />} onClick={() => push({ name: "suggestEdit", shopId: shop.id })}>
              {t("suggest.entry")}
            </AddChip>
          </div>
          {claim?.status === "approved" ? (
            <button type="button" className="getting-there__maps shop-manage" onClick={() => push({ name: "manageCafe", shopId: shop.id })}>
              <Icon path={phPencilSimple} size={18} />
              {t("manage.entry")}
            </button>
          ) : null}
          <div className="shop-fix">
            <button type="button" className="link-button" onClick={() => push({ name: "report", shopId: shop.id })}>
              {t("reportCafe.entry")}
            </button>
            {claim?.status === "pending" ? (
              <span className="shop-fix__note">{t("claim.pending")}</span>
            ) : claim?.status !== "approved" ? (
              <button type="button" className="link-button" onClick={() => push({ name: "claimCafe", shopId: shop.id })}>
                {t("claim.entry")}
              </button>
            ) : null}
          </div>
        </>
      ) : section === "photos" ? (
        <PhotoGrid shop={shop} />
      ) : (
        <ShopReviews shopId={shop.id} visit={visitToReview} onCheckIn={() => push({ name: "checkin", shopId: shop.id })} />
      )}
    </>
  );
}

/**
 * The landmark, unless it only repeats the area or the café's own name: a
 * second step that says "Ayat" after "Head for Ayat" sends nobody anywhere.
 */
function usefulLandmark(shop: ShopDetail): string | null {
  const landmark = shop.landmark?.trim();
  if (!landmark) return null;
  const same = (other?: string | null) => !!other && other.trim().toLowerCase() === landmark.toLowerCase();
  if (same(shop.neighborhood.name) || same(shop.neighborhood.name_am) || same(shop.name) || same(shop.name_am)) return null;
  return landmark;
}

function Step({ done, children }: { done: boolean; children: string }) {
  return (
    <li className={done ? "step step--done" : "step"}>
      <span className="step__mark" aria-hidden="true">
        {done ? <Icon path={phCheck} size={14} /> : null}
      </span>
      {done ? <s>{children}</s> : children}
    </li>
  );
}

function PhotoStrip({ shop, onAll }: { shop: ShopDetail; onAll: () => void }) {
  const { t } = useI18n();
  if (shop.photos.length === 0) return <p className="photo-empty">{t("shop.noPhotos")}</p>;
  return (
    <div className="photo-strip">
      {shop.photos.slice(0, 4).map((photo) => (
        <button key={photo.id} type="button" className="photo-strip__item" onClick={onAll}>
          <img src={photo.urls.medium} alt={photo.caption ?? t("shop.photoOf", { shop: shop.name })} loading="lazy" />
        </button>
      ))}
    </div>
  );
}

function PhotoGrid({ shop }: { shop: ShopDetail }) {
  const { t } = useI18n();
  if (shop.photos.length === 0) return <p className="photo-empty">{t("shop.noPhotos")}</p>;
  return (
    <div className="photo-grid">
      {shop.photos.map((photo) => (
        <a key={photo.id} href={photo.urls.full} target="_blank" rel="noreferrer">
          <img src={photo.urls.thumb} alt={photo.caption ?? t("shop.photoOf", { shop: shop.name })} loading="lazy" />
        </a>
      ))}
    </div>
  );
}
