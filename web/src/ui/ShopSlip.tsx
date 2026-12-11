import { phDotsThreeVertical } from "./icons";
import type { PassportStamp, Shop } from "@/api/types";
import { Sheet } from "@/design/paper/Sheet";
import { isEthiopic } from "@/design/script";
import { Seal } from "@/design/seal/Seal";
import { useI18n } from "@/i18n/context";
import { formatMeters } from "@/lib/distance";
import { openStatus } from "@/lib/hours";
import { shopMenu } from "@/lib/maps";
import { secondName, usefulLandmark } from "@/lib/shopNames";
import { Icon } from "./Icon";
import "./shopSlip.css";

type Props = {
  shop: Shop;
  stamp: PassportStamp | undefined;
  distance: number | null;
  onOpen: () => void;
};

/**
 * A café in a list, printed as a small visa slip: the café's seal, its names
 * and where it stands in your passport on the paper, and the distance on a
 * torn-off stub, the way a ticket keeps its number. Explore and All cafés.
 */
export function ShopSlip({ shop, stamp, distance, onOpen }: Props) {
  const { t, language } = useI18n();
  const status = openStatus(shop.hours?.schedule);
  // "Open" is the normal case, so only the exceptions show.
  const statusText = status === "closingSoon" ? t("explore.closingSoon") : status === "closed" ? t("explore.closed") : null;
  const area = language === "am" ? shop.neighborhood.name_am : shop.neighborhood.name;
  const other = secondName(shop);
  const landmark = usefulLandmark(shop);
  const level = stamp ? t(`level.${stamp.level}`) : "";

  return (
    <Sheet
      as="div"
      className={stamp ? "sheet--slip shop-slip shop-slip--stamped" : "sheet--slip shop-slip"}
      seed={`${shop.id}`}
      height={104}
      bands={[0.58]}
      watermark={shop.neighborhood.name_am || undefined}
    >
      <button type="button" className="shop-slip__main" onClick={onOpen}>
        <Seal name={shop.name} level={stamp?.level ?? null} size={48} decorative />
        <span className="shop-slip__text">
          <span className={isEthiopic(shop.name) ? "shop-slip__name ethiopic" : "shop-slip__name"}>{shop.name}</span>
          {other ? (
            <span className="shop-slip__other" lang={isEthiopic(other) ? "am" : "en"}>
              {other}
            </span>
          ) : null}
          <span className="shop-slip__where">{[area, landmark].filter(Boolean).join(" · ")}</span>
          {stamp ? (
            <span className="shop-slip__standing">
              {stamp.check_ins_count === 1
                ? t("explore.cupsLevelOne", { level })
                : t("explore.cupsLevel", { count: stamp.check_ins_count, level })}
            </span>
          ) : (
            <span className="shop-slip__standing shop-slip__standing--new">{t("explore.notInPassport")}</span>
          )}
        </span>
        <span className="shop-slip__stub">
          {distance !== null ? <span className="shop-slip__distance mono">{formatMeters(distance)}</span> : null}
          {statusText ? <span className={`shop-slip__status shop-slip__status--${status}`}>{statusText}</span> : null}
        </span>
      </button>
      <button
        type="button"
        className="shop-slip__menu"
        aria-label={t("shop.directions") + ": " + shop.name}
        onClick={() => void shopMenu(shop, { title: shop.name, openMaps: t("shop.directions"), cancel: t("common.cancel") })}
      >
        <Icon path={phDotsThreeVertical} size={18} />
      </button>
    </Sheet>
  );
}
