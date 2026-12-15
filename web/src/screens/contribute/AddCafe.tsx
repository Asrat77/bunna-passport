import { track } from "@/lib/analytics";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useRef, useState } from "react";
import { api } from "@/api/client";
import { ApiRequestError } from "@/api/errors";
import type { OpaqueId, PriceBand, Shop } from "@/api/types";
import { useCatalog } from "@/data/queries";
import { useI18n, type Key } from "@/i18n/context";
import type { Coordinate } from "@/lib/distance";
import { useLocation } from "@/location/LocationProvider";
import { useNavigation } from "@/nav/Navigation";
import { BackControl, PrimaryAction, SecondaryAction } from "@/telegram/buttons";
import { hapticError } from "@/telegram/haptics";
import { Headline } from "@/ui/Headline";
import { ShopRow } from "@/ui/ShopRow";
import { AreaField, FormError, HoursField, PhotoField, PinField, PriceField, sendFailure, TextField } from "./Fields";
import { DEFAULT_HOURS, hoursValid, nearestNeighborhood, neighborhoodsOf, submissionFor, type HoursForm } from "./form";
import { Sent } from "./Sent";
import "./contribute.css";

type Step = "pin" | "name" | "nameAm" | "landmark" | "area" | "hours";

/** What the main button says while a step is still missing. */
const STEP_LABEL: Record<Exclude<Step, "pin">, Key> = {
  name: "addCafe.next.name",
  nameAm: "addCafe.next.nameAm",
  landmark: "addCafe.next.landmark",
  area: "addCafe.next.area",
  hours: "addCafe.next.hours",
};

/**
 * Adding a café asks for what a moderator can't work out alone: both names,
 * and the landmark that finds it without a street address. The pin comes
 * from standing there, not from typing. `cafeName` carries over a search that
 * found nothing.
 */
export function AddCafe({ cafeName: initialName = "" }: { cafeName?: string }) {
  const { t, language } = useI18n();
  const { back, replace } = useNavigation();
  const queryClient = useQueryClient();
  const catalog = useCatalog();
  const shops = catalog.data ?? [];

  const [name, setName] = useState(initialName.trim());
  const [nameAm, setNameAm] = useState("");
  const [landmark, setLandmark] = useState("");
  const [neighborhoodId, setNeighborhoodId] = useState<OpaqueId | null>(null);
  const [priceBand, setPriceBand] = useState<PriceBand | null>(null);
  const [hours, setHours] = useState<HoursForm>(DEFAULT_HOURS);
  const [pin, setPin] = useState<Coordinate | null>(null);
  const [photo, setPhoto] = useState<File | null>(null);
  const [duplicates, setDuplicates] = useState<Shop[] | null>(null);

  const areas = useMemo(() => neighborhoodsOf(shops, language), [shops, language]);

  // Standing somewhere is the best guess at which area it is.
  useEffect(() => {
    if (pin && neighborhoodId === null) setNeighborhoodId(nearestNeighborhood(shops, pin));
  }, [pin, neighborhoodId, shops]);

  // The main button always does something: until the form is done it names
  // the next missing step and takes you there, and for the pin it locates.
  const next: Step | null = !pin
    ? "pin"
    : !name.trim()
      ? "name"
      : !nameAm.trim()
        ? "nameAm"
        : !landmark.trim()
          ? "landmark"
          : neighborhoodId === null
            ? "area"
            : !hoursValid(hours)
              ? "hours"
              : null;
  const form = useRef<HTMLElement>(null);
  const locatePin = useRef<() => void>(null);
  const locating = useLocation().status === "locating";

  function goTo(step: Step) {
    const field = form.current?.querySelector<HTMLElement>(`[data-field="${step}"]`);
    field?.scrollIntoView({ behavior: "smooth", block: "center" });
    if (step === "pin") return locatePin.current?.();
    field?.querySelector<HTMLElement>("input, select")?.focus({ preventScroll: true });
  }

  const send = useMutation({
    mutationFn: async (override: boolean) => {
      if (!pin || neighborhoodId === null) throw new Error("incomplete");
      return (await api.submitShop(submissionFor({ name, nameAm, landmark, neighborhoodId, priceBand, hours, pin }, override), photo)).data;
    },
    onSuccess: (contribution) => {
      track("cafe_contributed", { kind: "add", status: contribution.status, has_photo: Boolean(photo) });
      if (contribution.status !== "pending") void queryClient.invalidateQueries({ queryKey: ["catalog"] });
    },
    onError: (error) => {
      // A 409 names the cafés this might already be. That's a question for
      // the person standing there, not a failure.
      if (error instanceof ApiRequestError && error.isDuplicateCandidates) {
        setDuplicates(Array.isArray(error.details) ? (error.details as Shop[]) : []);
        return;
      }
      hapticError();
    },
  });

  if (send.data) return <Sent body={send.data.status === "pending" ? "sent.cafePending" : "sent.cafeLive"} />;

  if (duplicates) {
    return (
      <main className="screen contribute">
        <BackControl onBack={() => setDuplicates(null)} label={t("common.back")} />
        <Headline first={t("addCafe.duplicateTitleA")} second={t("addCafe.duplicateTitleB")} size={30} />
        <p className="contribute__body">{t("addCafe.duplicateBody")}</p>
        <ul className="shop-list">
          {duplicates.map((shop) => (
            <li key={shop.id}>
              <ShopRow shop={shop} stamp={undefined} distance={null} onOpen={() => replace({ name: "shop", id: shop.id })} />
            </li>
          ))}
        </ul>
        {send.isError && !(send.error instanceof ApiRequestError && send.error.isDuplicateCandidates) ? (
          <FormError>{t(sendFailure(send.error))}</FormError>
        ) : null}
        <PrimaryAction text={t("addCafe.different")} loading={send.isPending} onClick={() => !send.isPending && send.mutate(true)} />
        <SecondaryAction text={t("common.cancel")} onClick={back} />
      </main>
    );
  }

  return (
    <main className="screen contribute" ref={form}>
      <BackControl onBack={back} label={t("common.back")} />
      <Headline first={t("addCafe.titleA")} second={t("addCafe.titleB")} size={30} />
      <p className="contribute__body">{t("addCafe.body")}</p>

      <PinField ref={locatePin} label={t("contribute.location")} idle={t("addCafe.pinIdle")} value={pin} onChange={setPin} />
      <TextField field="name" label={t("contribute.name")} value={name} onChange={setName} />
      <TextField field="nameAm" label={t("contribute.nameAm")} value={nameAm} onChange={setNameAm} lang="am" />
      <TextField
        field="landmark"
        label={t("contribute.landmark")}
        hint={t("contribute.landmarkHint")}
        value={landmark}
        onChange={setLandmark}
        maxLength={200}
      />
      <AreaField areas={areas} value={neighborhoodId} onChange={setNeighborhoodId} />
      <HoursField value={hours} onChange={setHours} />
      <PriceField value={priceBand} onChange={setPriceBand} />
      <PhotoField value={photo} onChange={setPhoto} />

      {send.isError && !(send.error instanceof ApiRequestError && send.error.isDuplicateCandidates) ? (
        <FormError>{t(sendFailure(send.error))}</FormError>
      ) : null}

      <PrimaryAction
        text={next === null ? t("addCafe.send") : next === "pin" ? t("contribute.pinHere") : t(STEP_LABEL[next])}
        loading={send.isPending || (next === "pin" && locating)}
        onClick={() => {
          if (send.isPending) return;
          if (next) return goTo(next);
          send.mutate(false);
        }}
      />
    </main>
  );
}
