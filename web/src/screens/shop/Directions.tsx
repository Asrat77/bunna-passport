import { lazy, Suspense, useState } from "react";
import type { ShopDetail } from "@/api/types";
import { fnv1a, mulberry32 } from "@/design/hash";
import { useI18n } from "@/i18n/context";
import { formatMeters } from "@/lib/distance";
import { openInMaps } from "@/lib/maps";
import type { Fix } from "@/location/locate";
import { useMapStyle } from "@/screens/map/useMapStyle";
import { ErrorBoundary } from "@/ui/ErrorBoundary";
import { Icon } from "@/ui/Icon";
import { phArrowRight, phMapPin, phNavigationArrow } from "@/ui/icons";

// MapLibre is most of the bundle, so the drawn street sketch shows until it loads.
const CafeMap = lazy(() => import("./CafeMap"));

type Props = { shop: ShopDetail; landmark: string | null; fix: Fix | null; distance: number | null; stamped: boolean };

/**
 * How to get there: the landmark in words, the café on the map (or a drawn
 * sketch where no map is set up or it fails), how far, and a big tap target
 * that hands over to the phone's own maps.
 */
export function Directions({ shop, landmark, fix, distance, stamped }: Props) {
  const { t } = useI18n();
  const styleUrl = useMapStyle();
  const [failed, setFailed] = useState(false);
  const sketch = <StreetSketch seed={`${shop.id}`} />;

  return (
    <section className="card directions" aria-labelledby="getting-there">
      <h2 id="getting-there" className="eyebrow">
        {t("shop.gettingThere")}
      </h2>
      {landmark ? (
        <p className="directions__landmark">
          <Icon path={phMapPin} size={18} />
          {landmark}
        </p>
      ) : null}
      <button type="button" className="cafe-map" onClick={() => openInMaps(shop)} aria-label={t("shop.stepOpenMaps")}>
        {styleUrl && !failed ? (
          <ErrorBoundary fallback={sketch}>
            <Suspense fallback={sketch}>
              <CafeMap shop={shop} stamped={stamped} fix={fix} distance={distance} styleUrl={styleUrl} onFail={() => setFailed(true)} />
            </Suspense>
          </ErrorBoundary>
        ) : (
          sketch
        )}
        <span className="cafe-map__open">
          <Icon path={phNavigationArrow} size={16} />
          {distance !== null ? t("shop.mapAway", { distance: formatMeters(distance) }) : t("shop.stepOpenMaps")}
          <Icon path={phArrowRight} size={16} />
        </span>
      </button>
    </section>
  );
}

/**
 * A few drawn streets and the café's pin in the middle: not a map, a picture
 * of one, so the card keeps its shape when no real map can show.
 */
function StreetSketch({ seed }: { seed: string }) {
  const rnd = mulberry32(fnv1a(`streets:${seed}`));
  const r = (a: number, b: number) => a + (b - a) * rnd();
  const roads: string[] = [];
  for (let i = 0; i < 3; i++) {
    const y = 30 + i * 52 + r(-12, 12);
    roads.push(`M-10 ${y.toFixed(0)}C120 ${(y + r(-30, 30)).toFixed(0)} 240 ${(y + r(-30, 30)).toFixed(0)} 370 ${(y + r(-20, 20)).toFixed(0)}`);
  }
  for (let i = 0; i < 3; i++) {
    const x = 50 + i * 120 + r(-30, 30);
    roads.push(`M${x.toFixed(0)} -10C${(x + r(-30, 30)).toFixed(0)} 60 ${(x + r(-30, 30)).toFixed(0)} 120 ${(x + r(-40, 40)).toFixed(0)} 190`);
  }
  return (
    <svg className="cafe-map__sketch" viewBox="0 0 360 180" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      {roads.map((d, i) => (
        <path key={i} d={d} className={i % 3 === 1 ? "cafe-map__road cafe-map__road--main" : "cafe-map__road"} />
      ))}
      <g transform="translate(180 82)">
        <circle r="22" className="cafe-map__halo" />
        <path d="M0 14C-7 4 -11 -1 -11 -6A11 11 0 0 1 11 -6C11 -1 7 4 0 14Z" className="cafe-map__pin" />
        <circle cy="-6" r="4" className="cafe-map__pin-dot" />
      </g>
    </svg>
  );
}
