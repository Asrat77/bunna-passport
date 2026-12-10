import type { ReactNode } from "react";
import type { ShopDetail } from "@/api/types";
import { fnv1a, mulberry32 } from "@/design/hash";
import { isEthiopic } from "@/design/script";
import { InkStamp } from "@/design/stamp/InkStamp";
import { stampDate, stampRotation } from "@/design/stamp/geometry";
import { useI18n } from "@/i18n/context";
import { secondName, stampSubline } from "@/lib/shopNames";

const W = 360;
const H = 236;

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
  const number = String(shop.id % 10000).padStart(4, "0");

  return (
    <header className={photo ? "visa-hero visa-hero--photo" : "visa-hero"}>
      {photo ? (
        <div className="visa-hero__photo">
          <img src={photo.urls.medium} alt={photo.caption ?? t("shop.photoOf", { shop: shop.name })} />
        </div>
      ) : null}
      <section className="visa paper" aria-label={t("shop.visaLabel", { shop: shop.name })}>
        <Guilloche seed={`${shop.id}`} />
        <span className="visa__watermark" aria-hidden="true" lang="am">
          {areaAm}
        </span>
        <div className="visa__top mono" aria-hidden="true">
          <span>{t("shop.visaTitle")}</span>
          <span>Nº {number}</span>
        </div>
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
      </section>
    </header>
  );
}

/** "9.0301° N · 38.7578° E", the way a visa page prints where it was issued. */
export function coordinates(latitude: number, longitude: number): string {
  const lat = `${Math.abs(latitude).toFixed(4)}° ${latitude >= 0 ? "N" : "S"}`;
  const lng = `${Math.abs(longitude).toFixed(4)}° ${longitude >= 0 ? "E" : "W"}`;
  return `${lat} · ${lng}`;
}

/**
 * Banknote linework: bands of fine waves across the page and a rosette
 * behind the stamp, seeded by the café so every page is its own but never
 * changes. Drawn once as a few long paths, so it costs next to nothing.
 */
function Guilloche({ seed }: { seed: string }) {
  const rnd = mulberry32(fnv1a(`visa:${seed}`));
  const r = (a: number, b: number) => a + (b - a) * rnd();
  const f = (n: number) => n.toFixed(1);

  let waves = "";
  const bands = 2;
  for (let band = 0; band < bands; band++) {
    const base = band === 0 ? r(34, 52) : r(150, 176);
    const amp = r(5, 9);
    const freq = r(0.022, 0.034);
    const drift = r(0.9, 1.6);
    for (let line = 0; line < 9; line++) {
      const phase = line * drift * 0.35;
      let d = "";
      for (let x = -4; x <= W + 4; x += 6) {
        const y = base + line * 2.6 + Math.sin(x * freq + phase) * amp + Math.sin(x * freq * 2.7 + phase * 1.9) * amp * 0.25;
        d += `${d ? "L" : "M"}${f(x)} ${f(y)}`;
      }
      waves += d;
    }
  }

  // A hypotrochoid rosette, centred where the stamp sits.
  const cx = W - 74;
  const cy = H - 82;
  const R = r(46, 52);
  const rr = R / Math.round(r(5, 8));
  const d = r(18, 26);
  let rosette = "";
  const turns = Math.round(R / rr);
  const steps = 720;
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * Math.PI * 2 * turns;
    const x = cx + (R - rr) * Math.cos(a) + d * Math.cos(((R - rr) / rr) * a);
    const y = cy + (R - rr) * Math.sin(a) - d * Math.sin(((R - rr) / rr) * a);
    rosette += `${i ? "L" : "M"}${f(x)} ${f(y)}`;
  }

  return (
    <svg className="visa__pattern" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <path d={waves} />
      <path d={rosette} className="visa__rosette" />
    </svg>
  );
}
