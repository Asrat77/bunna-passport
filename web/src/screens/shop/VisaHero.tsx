import type { ReactNode } from "react";
import type { ShopDetail } from "@/api/types";
import { Sheet } from "@/design/paper/Sheet";
import { isEthiopic } from "@/design/script";
import { InkStamp } from "@/design/stamp/InkStamp";
import { stampDate, stampRotation } from "@/design/stamp/geometry";
import { useI18n } from "@/i18n/context";
import { secondName, stampSubline } from "@/lib/shopNames";

type Stamp = ShopDetail["stamp"];

/**
 * The top of a café's page, drawn as the café's own visa page in your
 * passport: cream paper with a fine banknote pattern, the area's name as a
 * watermark, the café's number and coordinates, and your stamp pressed on
 * the corner (an empty dashed one until you've been). Most cafés have no
 * photo yet, so this is the page's usual face; a café with a photo shows it
 * above, with the page laid over its foot.
 */
export function VisaHero({ shop, stamp, children }: { shop: ShopDetail; stamp: Stamp; children?: ReactNode }) {
  const { t, language } = useI18n();
  const photo = shop.photos[0];
  const other = secondName(shop);
  const areaAm = shop.neighborhood.name_am || shop.neighborhood.name;
  const area = language === "am" ? areaAm : shop.neighborhood.name;

  return (
    <header className={photo ? "visa-hero visa-hero--photo" : "visa-hero"}>
      {photo ? (
        <div className="visa-hero__photo">
          <img src={photo.urls.medium} alt={photo.caption ?? t("shop.photoOf", { shop: shop.name })} />
        </div>
      ) : null}
      <Sheet
        className="visa"
        seed={`${shop.id}`}
        label={t("shop.visaLabel", { shop: shop.name })}
        watermark={areaAm}
        rosette={{ x: 286, y: 154 }}
        top={[t("shop.visaTitle"), `Nº ${visaNumber(shop.id)}`]}
      >
        <div className="visa__body">
          <h1 className={isEthiopic(shop.name) ? "visa__name ethiopic" : "visa__name"}>{shop.name}</h1>
          {other ? (
            <span className="visa__name-other" lang={isEthiopic(other) ? "am" : "en"}>
              {other}
            </span>
          ) : null}
          <span className="visa__area">{area}</span>
        </div>
        <div className="visa__foot mono" aria-hidden="true">
          <span>{coordinates(shop.latitude, shop.longitude)}</span>
        </div>
        <div className="visa__stamp">
          <InkStamp
            name={shop.name}
            amharic={stampSubline(shop, shop.neighborhood.name_am)}
            date={stamp ? stampDate(stamp.earned_at) : t("shop.yourStamp")}
            level={stamp?.level ?? "none"}
            size={118}
            rotation={stamp ? stampRotation(`${shop.id}`) - 8 : -6}
            label={
              stamp
                ? `${shop.name}, ${t(`level.${stamp.level}`)}, ${stampDate(stamp.earned_at)}`
                : `${shop.name}, ${t("shop.notYet")}`
            }
          />
          {stamp ? null : <span className="visa__waits">{t("shop.stampWaits")}</span>}
        </div>
        {children}
      </Sheet>
    </header>
  );
}

/** A café's visa number, the same wherever its page or slip is printed. */
export function visaNumber(shopId: number): string {
  return String(shopId % 10000).padStart(4, "0");
}

/** "9.0301° N · 38.7578° E", the way a visa page prints where it was issued. */
export function coordinates(latitude: number, longitude: number): string {
  const lat = `${Math.abs(latitude).toFixed(4)}° ${latitude >= 0 ? "N" : "S"}`;
  const lng = `${Math.abs(longitude).toFixed(4)}° ${longitude >= 0 ? "E" : "W"}`;
  return `${lat} · ${lng}`;
}
