import { phFire, phPencilSimple } from "@/ui/icons";
import type { Neighborhood, PassportStamp, User } from "@/api/types";
import { useMyDoodle } from "@/data/me";
import { Doodle } from "@/design/doodle/Doodle";
import { Sheet } from "@/design/paper/Sheet";
import { Seal } from "@/design/seal/Seal";
import { useI18n } from "@/i18n/context";
import { Icon } from "@/ui/Icon";
import { machineLines } from "./machineLines";

type Props = {
  user: User | undefined;
  fallbackName: string;
  home: Neighborhood | undefined;
  stamps: PassportStamp[];
  stampCount: number | undefined;
  weeks: number;
  onOpenProfile: () => void;
  onEditPicture: () => void;
};

/**
 * The top of the Passport tab, printed as a passport's photo page: your
 * picture in the frame, your details as printed fields, stamps and cups
 * kept as two different tallies (DESIGN.md §6.1), and the machine-readable
 * lines along the foot. Same paper as a café's visa page.
 */
export function HolderPage({ user, fallbackName, home, stamps, stampCount, weeks, onOpenProfile, onEditPicture }: Props) {
  const { t, language } = useI18n();
  const doodle = useMyDoodle();
  const name = user?.display_name ?? fallbackName;
  const number = user ? String(user.id % 1_000_000).padStart(6, "0") : "······";
  const since = user
    ? new Intl.DateTimeFormat(language === "am" ? "am-ET" : "en-GB", { month: "short", year: "numeric" }).format(new Date(user.joined_at))
    : "–";
  const homeName = home ? (language === "am" ? home.name_am : home.name) : null;
  const cups = user?.verified_check_ins_count;

  return (
    <Sheet
      as="header"
      className="holder"
      seed={`holder:${user?.id ?? 0}`}
      height={300}
      label={t("passport.holderLabel")}
      watermark={home?.name_am || "ቡና"}
      rosette={{ x: 300, y: 104, radius: 40 }}
      top={[t("passport.holderTitle"), `Nº ${number}`]}
    >
      <div className="holder__id">
        <div className="holder__photo">
          <button type="button" className="holder__frame" onClick={onOpenProfile} aria-label={t("profile.open")}>
            <Doodle
              seed={doodle.seed}
              traits={doodle.traits}
              mood={doodle.awake ? "awake" : "sleepy"}
              size={84}
              label={t(doodle.awake ? "doodle.mineAwake" : "doodle.mineSleepy")}
            />
          </button>
          <button type="button" className="holder__edit" aria-label={t("passport.editDoodle")} onClick={onEditPicture}>
            <Icon path={phPencilSimple} size={16} />
          </button>
        </div>
        <dl className="fields holder__fields">
          <div className="field holder__name">
            <dt>{t("passport.holderName")}</dt>
            <dd>{name}</dd>
          </div>
          <div className="field">
            <dt>{t("passport.holderHandle")}</dt>
            <dd>{user ? `@${user.handle}` : "–"}</dd>
          </div>
          <div className="field">
            <dt>{t("passport.holderStanding")}</dt>
            <dd>{user ? t(`trust.${user.trust_level}`) : "–"}</dd>
          </div>
          {homeName ? (
            <div className="field">
              <dt>{t("passport.holderHome")}</dt>
              <dd>{homeName}</dd>
            </div>
          ) : null}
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
            <span className="tally__value mono">{stampCount ?? "–"}</span>
            <span className="seal-stack" aria-hidden="true">
              {stamps.slice(0, 3).map((stamp) => (
                <Seal key={stamp.id} name={stamp.shop.name} level={stamp.level} size={22} decorative />
              ))}
            </span>
          </span>
          <span className="tally__foot">{t("passport.differentCafes")}</span>
        </div>
        <div className="tally tally--cups">
          <span className="tally__label">{t("passport.cups")}</span>
          <span className="tally__row">
            <span className="tally__value mono">{cups ?? "–"}</span>
            <span className="tally__flame" aria-hidden="true">
              <Icon path={phFire} size={18} />
            </span>
          </span>
          <span className="tally__foot">
            {weeks === 0 ? t("passport.noStreak") : weeks === 1 ? t("passport.coffeeWeekOne") : t("passport.coffeeWeeks", { count: weeks })}
          </span>
        </div>
      </div>

      <div className="mrz" aria-hidden="true">
        {machineLines({ name, handle: user?.handle ?? "", number, stamps: stampCount ?? 0, cups: cups ?? 0, joined: user?.joined_at })}
      </div>
    </Sheet>
  );
}
