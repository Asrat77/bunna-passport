import { phCamera, phCoffee, phCoffeeFill, phPlus } from "@/ui/icons";
import { track } from "@/lib/analytics";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { api } from "@/api/client";
import { ApiRequestError } from "@/api/errors";
import type { RejectionCode } from "@/api/types";
import { candidatesAround, newIdempotencyKey } from "@/data/checkin";
import { useCatalog, usePassport, useProfile } from "@/data/queries";
import { DRINKS } from "@/data/reviews";
import { useStampsByShop } from "@/data/stamps";
import { Seal } from "@/design/seal/Seal";
import { useI18n } from "@/i18n/context";
import { distanceMeters, formatMeters } from "@/lib/distance";
import { openLocationSettings } from "@/location/locate";
import { useLocation } from "@/location/LocationProvider";
import { useNavigation } from "@/nav/Navigation";
import { BackControl, PrimaryAction } from "@/telegram/buttons";
import { hapticError, hapticSelection } from "@/telegram/haptics";
import { onDesktopTelegram } from "@/telegram/platform";
import { AddChip, FilterChip } from "@/ui/Chip";
import { Headline } from "@/ui/Headline";
import { Icon } from "@/ui/Icon";
import { Radar } from "./Radar";
import "./checkin.css";


type Outcome = { kind: "rejected"; code: RejectionCode; shop: string } | { kind: "failed" } | null;

/**
 * Candidate confirm (DESIGN.md §5.3). The idempotency key is made the moment
 * the screen opens, so a retry after a dropped connection can never count
 * twice. Only the tap is needed; drink, note, rating and photo are optional.
 */
export function CheckIn({ shopId }: { shopId?: number }) {
  const { t } = useI18n();
  const { back, replace } = useNavigation();
  const queryClient = useQueryClient();
  const location = useLocation();
  const catalog = useCatalog();
  const stamps = useStampsByShop();
  const { data: profile } = useProfile();
  const { data: passport } = usePassport();
  const [idempotencyKey, setIdempotencyKey] = useState(newIdempotencyKey);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [drink, setDrink] = useState<string | null>(null);
  const [noteOpen, setNoteOpen] = useState(false);
  const [note, setNote] = useState("");
  const [rating, setRating] = useState<number | null>(null);
  const [photo, setPhoto] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [outcome, setOutcome] = useState<Outcome>(null);
  const photoInput = useRef<HTMLInputElement>(null);
  const desktop = onDesktopTelegram();

  // A position from before this screen opened can't vouch for being here now.
  useEffect(() => {
    if (!desktop) void location.refresh();
  }, [desktop, location.refresh]);

  const fix = location.status === "locating" ? null : location.fix;
  const candidates = useMemo(() => (fix ? candidatesAround(catalog.data ?? [], fix) : []), [fix, catalog.data]);
  const inRange = candidates.filter((c) => c.inRange);

  // Opened from a café's page that turns out to be out of range: say so and
  // leave the choice open, rather than quietly offering the café next door.
  const asked = shopId ? catalog.data?.find((shop) => shop.id === shopId) : undefined;
  const askedTooFar = asked && fix && !inRange.some((c) => c.shop.id === asked.id) ? { shop: asked, distance: distanceMeters(fix, asked) } : null;

  useEffect(() => {
    if (inRange.length === 0) return;
    setSelectedId((current) => {
      if (current && inRange.some((c) => c.shop.id === current)) return current;
      if (shopId) return inRange.find((c) => c.shop.id === shopId)?.shop.id ?? null;
      return inRange[0].shop.id;
    });
  }, [inRange, shopId]);

  const selected = inRange.find((c) => c.shop.id === selectedId) ?? null;
  const selectedStamp = selected ? stamps.get(selected.shop.id) : undefined;

  async function submit() {
    if (!selected || !fix || submitting) return;
    setSubmitting(true);
    setOutcome(null);
    const wasAwake = profile?.had_cup_today ?? false;
    // Known before the visit lands; the passport refetches straight after.
    const passportWasEmpty = passport?.stamped_count === 0;
    const details = {
      repeat_visit: Boolean(selectedStamp),
      has_photo: Boolean(photo),
      has_drink: Boolean(drink),
      has_rating: rating != null,
      has_note: note.trim().length > 0,
      candidates_in_range: inRange.length,
    };
    track("check_in_submitted", details);
    try {
      const { data } = await api.checkIn(
        {
          shop_id: selected.shop.id,
          idempotency_key: idempotencyKey,
          latitude: fix.latitude,
          longitude: fix.longitude,
          accuracy_meters: fix.accuracyMeters,
          // A code, so each reader sees the drink in their own language.
          drink: drink ?? undefined,
          rating: rating ?? undefined,
          note: note.trim() || undefined,
        },
        photo,
      );
      for (const key of [["passport"], ["profile"], ["checkIns"], ["shop", selected.shop.id], ["leaderboard"], ["stats", "me"], ["badges"]]) {
        void queryClient.invalidateQueries({ queryKey: key });
      }
      track("check_in_succeeded", {
        ...details,
        status: data.status,
        stamp_earned: data.stamp_earned,
        stamp_level: data.stamp_level,
        distance_meters: Math.round(data.distance_meters),
        first_stamp: passportWasEmpty && data.stamp_earned,
      });
      if (data.stamp_earned) track("stamp_earned", { stamp_level: data.stamp_level, first_stamp: passportWasEmpty });
      replace({ name: "ceremony", checkIn: data, wasAwake, firstStamp: passportWasEmpty && data.stamp_earned, photo });
    } catch (error) {
      hapticError();
      const code = error instanceof ApiRequestError ? error.rejectionCode : null;
      // The server keeps a rejected visit under its key, so the next attempt
      // needs a fresh one. A dropped connection keeps the key: that retry may
      // be the same visit landing twice.
      if (code) setIdempotencyKey(newIdempotencyKey());
      if (code) track("check_in_rejected", { ...details, rejection_code: code });
      else track("check_in_failed", details);
      setOutcome(code ? { kind: "rejected", code, shop: selected.shop.name } : { kind: "failed" });
      setSubmitting(false);
    }
  }

  const ctaText = selected
    ? t(selectedStamp ? "checkin.cupAt" : "checkin.stampAt", { shop: selected.shop.name })
    : t("checkin.locate");
  const titleFirst =
    inRange.length === 0
      ? t("checkin.titleNone")
      : inRange.length === 1
        ? t("checkin.titleOne")
        : t("checkin.titleMany", { count: inRange.length });

  let body: ReactNode;
  if (desktop) {
    body = <p className="notice">{t("checkin.needsPhone")}</p>;
  } else if (!fix) {
    body = (
      <>
        {location.status === "denied" ? (
          <Headline first={t("checkin.deniedTitle")} second={t("checkin.deniedTitleB")} size={32} />
        ) : (
          <Headline first={t("checkin.locatingTitle")} second={t("checkin.locatingTitleB")} size={32} />
        )}
        {location.status === "locating" || location.status === "idle" ? (
          <div className="radar card radar--locating" aria-busy="true">
            <span className="radar__pulse" />
          </div>
        ) : (
          <div className="notice notice--caution">
            {t(
              location.status === "denied"
                ? "checkin.locationDenied"
                : location.status === "timeout"
                  ? "checkin.locationTimeout"
                  : "checkin.locationUnavailable",
            )}
            {location.status === "denied" ? (
              <button type="button" className="link-button" onClick={() => openLocationSettings()}>
                {t("checkin.openSettings")}
              </button>
            ) : null}
          </div>
        )}
      </>
    );
  } else if (outcome?.kind === "rejected") {
    body = (
      <>
        {outcome.code === "cooldown" ? (
          <Headline first={t("checkin.cooldownTitle")} second={t("checkin.cooldownTitleB")} size={32} />
        ) : (
          <Headline first={t("checkin.rejectedTitle")} second={t("checkin.rejectedTitleB")} size={32} />
        )}
        <div className="notice notice--caution">
          {t(`checkin.error.${outcome.code}`, { shop: outcome.shop })}
          {outcome.code === "cooldown" ? <><br />{t("checkin.cooldownHint")}</> : null}
          {outcome.code === "too_far" ? <><br />{t("checkin.error.too_far_action")}</> : null}
        </div>
        <Radar fix={fix} candidates={candidates} selectedId={selectedId} />
      </>
    );
  } else {
    body = (
      <>
        <Headline first={titleFirst} second={t("checkin.titleB")} size={32} />
        <Radar fix={fix} candidates={candidates} selectedId={selectedId} />

        {askedTooFar ? (
          <p className="notice notice--caution">
            {t(inRange.length === 0 ? "checkin.tooFarFromAlone" : "checkin.tooFarFrom", {
              shop: askedTooFar.shop.name,
              distance: formatMeters(askedTooFar.distance),
            })}
          </p>
        ) : null}

        {inRange.length === 0 ? (
          <div className="notice">
            {askedTooFar ? null : (
              <>
                {t("checkin.noneNearby")}
                <br />
                {t("checkin.noneNearbyHint")}
                <br />
              </>
            )}
            <button type="button" className="link-button" onClick={() => replace({ name: "cafes" })}>
              {t("checkin.seeNearest")}
            </button>
          </div>
        ) : (
          <div className="candidates" role="radiogroup" aria-label={t("checkin.pickShop")}>
            {inRange.map(({ shop, distance }) => {
              const stamp = stamps.get(shop.id);
              const chosen = shop.id === selectedId;
              return (
                <button
                  key={shop.id}
                  type="button"
                  role="radio"
                  aria-checked={chosen}
                  className="candidate"
                  onClick={() => {
                    hapticSelection();
                    setSelectedId(shop.id);
                  }}
                >
                  <Seal name={shop.name} level={stamp?.level ?? null} size={46} decorative />
                  <span className="candidate__text">
                    <span className="candidate__name">{shop.name}</span>
                    <span className="candidate__meta">
                      {stamp
                        ? t("checkin.cupsSoFar", { distance: formatMeters(distance), count: stamp.check_ins_count })
                        : t("checkin.firstStampHere", { distance: formatMeters(distance) })}
                    </span>
                  </span>
                  <span className={stamp ? "candidate__badge candidate__badge--cup" : "candidate__badge"}>
                    {t(stamp ? "checkin.plusCup" : "checkin.newStamp")}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {inRange.length > 0 ? (
          <>
            <div className="extras">
              <span className="extras__prompt">
                {t("checkin.drinkPrompt")} <span className="extras__optional">{t("common.optional")}</span>
              </span>
              <div className="chip-wrap" role="group" aria-label={t("checkin.drink")}>
                {DRINKS.map((key) => (
                  <FilterChip key={key} selected={drink === key} onClick={() => setDrink((d) => (d === key ? null : key))}>
                    {t(`drink.${key}`)}
                  </FilterChip>
                ))}
                <AddChip pressed={noteOpen} onClick={() => setNoteOpen((open) => !open)} icon={<Icon path={phPlus} size={16} />}>
                  {t("checkin.addNote")}
                </AddChip>
              </div>
              {noteOpen ? (
                <label className="note">
                  <span className="visually-hidden">{t("checkin.note")}</span>
                  <textarea
                    value={note}
                    maxLength={280}
                    rows={2}
                    placeholder={t("checkin.notePlaceholder")}
                    onChange={(event) => setNote(event.target.value)}
                  />
                </label>
              ) : null}
            </div>

            <div className="rating">
              <span className="rating__label">{t("checkin.rate")}</span>
              <div className="rating__cups" role="group" aria-label={t("checkin.rateGroup")}>
                {[1, 2, 3, 4, 5].map((n) => (
                  <button
                    key={n}
                    type="button"
                    className={rating !== null && n <= rating ? "rating__cup rating__cup--on" : "rating__cup"}
                    aria-label={t("checkin.rateCups", { count: n })}
                    aria-pressed={rating === n}
                    onClick={() => setRating((r) => (r === n ? null : n))}
                  >
                    <Icon path={rating !== null && n <= rating ? phCoffeeFill : phCoffee} size={22} />
                  </button>
                ))}
              </div>
            </div>

            <DrinkPhoto photo={photo} onPick={() => photoInput.current?.click()} onClear={() => setPhoto(null)} />
            <input
              ref={photoInput}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              capture="environment"
              hidden
              onChange={(event) => {
                setPhoto(event.target.files?.[0] ?? null);
                event.target.value = "";
              }}
            />
          </>
        ) : null}

        {outcome?.kind === "failed" ? <p className="notice notice--caution">{t("checkin.error.generic")}</p> : null}
      </>
    );
  }

  const ready = !desktop && fix && selected && outcome?.kind !== "rejected";

  return (
    <main className="screen checkin">
      <BackControl onBack={back} label={t("common.back")} />
      {body}
      {desktop ? null : ready ? (
        <PrimaryAction text={ctaText} onClick={() => void submit()} loading={submitting} />
      ) : outcome?.kind === "rejected" && outcome.code === "cooldown" ? (
        // Asking again only gets the same answer until the four hours are up.
        <PrimaryAction text={t("common.back")} onClick={back} />
      ) : fix && inRange.length > 0 && !selected && outcome?.kind !== "rejected" ? (
        <PrimaryAction text={t("checkin.pick")} onClick={() => undefined} disabled />
      ) : fix || location.status !== "locating" ? (
        <PrimaryAction
          text={outcome?.kind === "rejected" ? t("checkin.retry") : t("checkin.locate")}
          onClick={() => {
            setOutcome(null);
            void location.refresh();
          }}
        />
      ) : (
        <PrimaryAction text={t("checkin.locating")} onClick={() => undefined} loading />
      )}
    </main>
  );
}

/**
 * The drink photo, offered as part of the stamp: it shows on the ceremony
 * with the stamp pressed over it. Still optional; the tap alone checks in.
 */
function DrinkPhoto({ photo, onPick, onClear }: { photo: File | null; onPick: () => void; onClear: () => void }) {
  const { t } = useI18n();
  const preview = useObjectUrl(photo);

  return (
    <div className={photo ? "drink-photo drink-photo--set" : "drink-photo"}>
      <button type="button" className="drink-photo__pick" onClick={onPick} aria-label={photo ? t("checkin.photoChange") : t("checkin.photoPrompt")}>
        {preview ? <img className="drink-photo__preview" src={preview} alt="" /> : <Icon path={phCamera} size={26} />}
      </button>
      <span className="drink-photo__text">
        <span className="drink-photo__title">{photo ? t("checkin.photoAdded") : t("checkin.photoPrompt")}</span>
        <span className="drink-photo__hint">{t("checkin.photoHint")}</span>
      </span>
      {photo ? (
        <button type="button" className="link-button drink-photo__clear" onClick={onClear}>
          {t("checkin.photoRemove")}
        </button>
      ) : null}
    </div>
  );
}

/** A URL for showing a picked file, revoked when it changes or goes. */
export function useObjectUrl(file: File | null | undefined): string | null {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!file) {
      setUrl(null);
      return;
    }
    const next = URL.createObjectURL(file);
    setUrl(next);
    return () => URL.revokeObjectURL(next);
  }, [file]);
  return url;
}
