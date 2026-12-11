import * as maplibregl from "maplibre-gl";
import { useEffect, useRef } from "react";
import type { ShopDetail } from "@/api/types";
import { useI18n } from "@/i18n/context";
import type { Fix } from "@/location/locate";
import { addPinImages, pinColours, prepareMapLibre } from "@/screens/map/layers";
import { PIN_OPEN, PIN_STAMPED } from "@/screens/map/pins";

const CAFE = "this-cafe";
/** Further than this, showing you as well would shrink the café's streets to nothing. */
const WITH_YOU_METERS = 3000;
/** Room for the "Open in maps" bar along the bottom, so the pins sit above it. */
const PADDING = { top: 36, right: 40, bottom: 72, left: 40 };
const BAR_OFFSET = { top: 0, right: 0, bottom: 52, left: 0 };

type Props = {
  shop: ShopDetail;
  stamped: boolean;
  fix: Fix | null;
  distance: number | null;
  styleUrl: string;
  onFail: () => void;
};

/**
 * The café on the real map, as a still picture: its streets, its pin, and
 * you too when you're close enough to share the frame. It doesn't pan; a tap
 * on the card opens the phone's maps instead.
 */
export default function CafeMap({ shop, stamped, fix, distance, styleUrl, onFail }: Props) {
  const { t, language } = useI18n();
  const container = useRef<HTMLDivElement>(null);
  const fail = useRef(onFail);
  fail.current = onFail;
  const withYou = fix !== null && distance !== null && distance < WITH_YOU_METERS;

  useEffect(() => {
    if (!container.current) return;
    prepareMapLibre();
    let instance: maplibregl.Map;
    try {
      const cafe: [number, number] = [shop.longitude, shop.latitude];
      instance = new maplibregl.Map({
        container: container.current,
        style: styleUrl,
        ...(withYou && fix
          ? {
              bounds: [
                [Math.min(cafe[0], fix.longitude), Math.min(cafe[1], fix.latitude)],
                [Math.max(cafe[0], fix.longitude), Math.max(cafe[1], fix.latitude)],
              ] as maplibregl.LngLatBoundsLike,
              fitBoundsOptions: { padding: PADDING, maxZoom: 16 },
            }
          : { center: cafe, zoom: 15.2 }),
        interactive: false,
        // The credit goes top right, folded to its (i), so it never covers the bar.
        attributionControl: false,
      });
      instance.addControl(new maplibregl.AttributionControl({ compact: true }), "top-right");
      if (!withYou) instance.setPadding(BAR_OFFSET);
    } catch {
      fail.current();
      return;
    }
    instance.on("error", (event) => {
      if (!("sourceId" in event) && !("tile" in event)) fail.current();
    });
    instance.on("load", () => {
      container.current?.querySelector(".maplibregl-compact-show")?.classList.remove("maplibregl-compact-show");
    });
    instance.on("style.load", () => {
      const colours = pinColours();
      addPinImages(instance, colours);
      instance.addSource(CAFE, {
        type: "geojson",
        data: {
          type: "Feature",
          geometry: {
            type: "Point",
            coordinates: [shop.longitude, shop.latitude],
          },
          properties: {
            name: language === "am" && shop.name_am ? shop.name_am : shop.name,
          },
        },
      });
      instance.addLayer({
        id: CAFE,
        type: "symbol",
        source: CAFE,
        layout: {
          "icon-image": stamped ? PIN_STAMPED : PIN_OPEN,
          "icon-size": 1.2,
          "icon-allow-overlap": true,
          "text-field": ["get", "name"],
          "text-font": ["Noto Sans Medium"],
          "text-size": 12,
          "text-anchor": "top",
          "text-offset": [0, 1.2],
          "text-max-width": 10,
          "text-optional": true,
        },
        paint: {
          "text-color": colours.ink,
          "text-halo-color": colours.surface,
          "text-halo-width": 1.5,
        },
      });
    });
    let you: maplibregl.Marker | null = null;
    if (withYou && fix) {
      const element = document.createElement("span");
      element.className = "map-you";
      element.setAttribute("aria-label", t("map.you"));
      you = new maplibregl.Marker({ element }).setLngLat([fix.longitude, fix.latitude]).addTo(instance);
    }
    return () => {
      you?.remove();
      instance.remove();
    };
    // The picture is drawn once per café, style and whether you're in it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shop.id, styleUrl, withYou, stamped, language]);

  return <div ref={container} className="cafe-map__map" role="img" aria-label={t("shop.mapLabel", { shop: shop.name })} />;
}
