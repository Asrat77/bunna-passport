import { useState } from "react";
import type { ShopDetail } from "@/api/types";
import { useShop, useShopAccounts } from "@/data/queries";
import { useStampsByShop } from "@/data/stamps";
import { useI18n } from "@/i18n/context";
import { distanceMeters, formatMeters } from "@/lib/distance";
import { useLocation } from "@/location/LocationProvider";
import { useNavigation } from "@/nav/Navigation";
import { BackControl, PrimaryAction } from "@/telegram/buttons";
import { AddChip } from "@/ui/Chip";
import { Icon } from "@/ui/Icon";
import { phPencilSimple } from "@/ui/icons";
import { ShopMenu } from "./menu/Menu";
import { ReviewComposer } from "./review/ReviewComposer";
import { ReviewHighlights, ScoreLine, ShopReviews, useVisitToReview } from "./review/ShopReviews";
import { Directions } from "./shop/Directions";
import { Amenities, Facts, FriendsHere, Hours, StampBand } from "./shop/parts";
import { VisaHero } from "./shop/VisaHero";
import "./shop.css";
import "./contribute/contribute.css";

export function Shop({ id }: { id: number }) {
  const { t } = useI18n();
  const { back, push } = useNavigation();
  const { data: shop, isPending, isError, refetch } = useShop(id);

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
        <ShopBody shop={shop} />
      )}
      <PrimaryAction text={t("shop.checkInHere")} onClick={() => push({ name: "checkin", shopId: id })} />
    </main>
  );
}

/**
 * A café's page, in the order people ask: which café and is it open, where
 * do I stand here, what do they serve, how do I get there, when are they
 * open, what does it look like and what do people say. One scroll, no tabs,
 * so nothing hides behind a switch.
 */
function ShopBody({ shop }: { shop: ShopDetail }) {
  const { t } = useI18n();
  const { push } = useNavigation();
  const { fix } = useLocation();
  const stamps = useStampsByShop();
  const distance = fix ? distanceMeters(fix, shop) : null;
  const landmark = usefulLandmark(shop);
  // The shop is fetched without signing in (it's cached for everyone), so the
  // viewer's own stamp comes from their passport.
  const stamp = shop.stamp ?? stamps.get(shop.id) ?? null;
  const visitToReview = useVisitToReview(shop.id);
  const claim = useShopAccounts().data?.get(shop.id);
  const [allPhotos, setAllPhotos] = useState(false);
  const toReviews = () => document.getElementById("shop-reviews")?.scrollIntoView({ behavior: "smooth", block: "start" });

  return (
    <>
      <VisaHero shop={shop} stamp={stamp} />

      <Facts
        shop={shop}
        distance={distance !== null ? formatMeters(distance) : null}
        rating={<ScoreLine shopId={shop.id} onOpen={toReviews} />}
      />

      <StampBand stamp={stamp} onShare={() => push({ name: "share", target: { shopId: shop.id }, shopName: shop.name })} />

      {visitToReview ? <ReviewComposer key={visitToReview.id} visit={visitToReview} /> : null}

      <FriendsHere shopId={shop.id} />

      <ShopMenu items={shop.menu ?? []} />

      <Directions shop={shop} landmark={landmark} fix={fix} distance={distance} stamped={!!stamp} />

      <Hours shop={shop} />
      <Amenities shop={shop} />

      {/* A café's only photo is already the page's header, so it isn't shown twice. */}
      {shop.photos.length === 1 ? null : (
        <section className="shop-section" aria-labelledby="shop-photos">
          <div className="shop-section__head">
            <h2 id="shop-photos" className="shop-section__title">
              {t("shop.photos")}
            </h2>
            {shop.photos.length > 1 ? (
              <button type="button" className="link-button" onClick={() => setAllPhotos((open) => !open)}>
                {allPhotos ? t("shop.showFewer") : t("shop.seeAll", { count: shop.photos.length })}
              </button>
            ) : null}
          </div>
          {allPhotos ? <PhotoGrid shop={shop} /> : <PhotoStrip shop={shop} onAll={() => setAllPhotos(true)} />}
        </section>
      )}

      <section className="shop-section" id="shop-reviews" aria-labelledby="shop-reviews-title">
        <h2 id="shop-reviews-title" className="shop-section__title">
          {t("shop.whatPeopleSay")}
        </h2>
        <ReviewHighlights shopId={shop.id} />
        <ShopReviews shopId={shop.id} visit={null} onCheckIn={() => push({ name: "checkin", shopId: shop.id })} />
      </section>

      <footer className="shop-fix">
        <AddChip icon={<Icon path={phPencilSimple} size={16} />} onClick={() => push({ name: "suggestEdit", shopId: shop.id })}>
          {t("suggest.entry")}
        </AddChip>
        {claim?.status === "approved" ? (
          <button type="button" className="getting-there__maps shop-manage" onClick={() => push({ name: "manageCafe", shopId: shop.id })}>
            <Icon path={phPencilSimple} size={18} />
            {t("manage.entry")}
          </button>
        ) : null}
        <div className="shop-fix__links">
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
      </footer>
    </>
  );
}

/**
 * The landmark, unless it only repeats the area or the café's own name:
 * "Ayat" under a café already in Ayat sends nobody anywhere.
 */
function usefulLandmark(shop: ShopDetail): string | null {
  const landmark = shop.landmark?.trim();
  if (!landmark) return null;
  // "Kazanchis, Addis Ababa" names the area and the city, not a landmark.
  const core = landmark
    .replace(/(,\s*)?(addis ababa|addis abeba|አዲስ አበባ)\s*$/i, "")
    .replace(/[,\s]+$/, "")
    .trim()
    .toLowerCase();
  if (!core) return null;
  const same = (other?: string | null) => !!other && other.trim().toLowerCase() === core;
  if (same(shop.neighborhood.name) || same(shop.neighborhood.name_am) || same(shop.name) || same(shop.name_am)) return null;
  return landmark;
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
