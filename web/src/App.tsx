import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { lazy, Suspense, useEffect, useState } from "react";
import { ApiRequestError } from "./api/errors";
import { AuthProvider, useAuth } from "./auth/AuthProvider";
import { Doodle } from "./design/doodle/Doodle";
import { I18nProvider, useI18n } from "./i18n/context";
import { LocationProvider } from "./location/LocationProvider";
import { NavigationProvider, useNavigation } from "./nav/Navigation";
import { Explore } from "./screens/Explore";
import { SignIn } from "./screens/SignIn";
import { Welcome } from "./screens/Welcome";
import { setErrorScreen } from "./lib/errorReporting";
import { hideSplash } from "./lib/splash";
import { useSyncBotLanguage } from "./data/me";
import { takeLaunchLink } from "./lib/invite";
import { catalogQuery, useCatalog } from "./data/queries";
import { PrimaryAction } from "./telegram/buttons";
import { readFlag, writeFlag } from "./telegram/storage";
import { SchemeContext, useColorScheme } from "./telegram/theme";
import { ErrorBoundary } from "./ui/ErrorBoundary";
import { Headline } from "./ui/Headline";
import { Endpaper } from "./design/paper/Endpaper";
import "./app.css";

/*
 * Only the screens a launch can open first (Explore, Welcome, sign-in) ship in
 * the first download. The rest load as their own files, fetched in the
 * background right after Explore appears, so they are usually there before
 * anyone taps. On a slow connection this took the first download from about
 * 200 kB to under 130 kB gzipped.
 */
const screenLoaders = {
  AllCafes: () => import("./screens/AllCafes").then((m) => ({ default: m.AllCafes })),
  Ceremony: () => import("./screens/Ceremony").then((m) => ({ default: m.Ceremony })),
  ShareCard: () => import("./screens/ShareCard").then((m) => ({ default: m.ShareCard })),
  CheckIn: () => import("./screens/checkin/CheckIn").then((m) => ({ default: m.CheckIn })),
  Invite: () => import("./screens/Invite").then((m) => ({ default: m.Invite })),
  MapScreen: () => import("./screens/map/MapScreen").then((m) => ({ default: m.MapScreen })),
  Passport: () => import("./screens/passport/Passport").then((m) => ({ default: m.Passport })),
  Profile: () => import("./screens/profile/Profile").then((m) => ({ default: m.Profile })),
  Person: () => import("./screens/person/Person").then((m) => ({ default: m.Person })),
  Shop: () => import("./screens/Shop").then((m) => ({ default: m.Shop })),
  Stats: () => import("./screens/Stats").then((m) => ({ default: m.Stats })),
  Studio: () => import("./screens/Studio").then((m) => ({ default: m.Studio })),
  AddCafe: () => import("./screens/contribute/AddCafe").then((m) => ({ default: m.AddCafe })),
  ReportCafe: () => import("./screens/contribute/ReportCafe").then((m) => ({ default: m.ReportCafe })),
  SuggestEdit: () => import("./screens/contribute/SuggestEdit").then((m) => ({ default: m.SuggestEdit })),
  ClaimCafe: () => import("./screens/owner/ClaimCafe").then((m) => ({ default: m.ClaimCafe })),
  ManageCafe: () => import("./screens/owner/ManageCafe").then((m) => ({ default: m.ManageCafe })),
};

const AllCafes = lazy(screenLoaders.AllCafes);
const Ceremony = lazy(screenLoaders.Ceremony);
const ShareCard = lazy(screenLoaders.ShareCard);
const CheckIn = lazy(screenLoaders.CheckIn);
const Invite = lazy(screenLoaders.Invite);
const MapScreen = lazy(screenLoaders.MapScreen);
const Passport = lazy(screenLoaders.Passport);
const Profile = lazy(screenLoaders.Profile);
const Person = lazy(screenLoaders.Person);
const Shop = lazy(screenLoaders.Shop);
const Stats = lazy(screenLoaders.Stats);
const Studio = lazy(screenLoaders.Studio);
const AddCafe = lazy(screenLoaders.AddCafe);
const ReportCafe = lazy(screenLoaders.ReportCafe);
const SuggestEdit = lazy(screenLoaders.SuggestEdit);
const ClaimCafe = lazy(screenLoaders.ClaimCafe);
const ManageCafe = lazy(screenLoaders.ManageCafe);

/** Fetches every other screen once the first one is up and the line is quiet. */
function prefetchScreens() {
  const all = () => Object.values(screenLoaders).forEach((load) => void load().catch(() => undefined));
  if (typeof window.requestIdleCallback === "function") window.requestIdleCallback(all, { timeout: 4000 });
  else window.setTimeout(all, 1500);
}

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60_000,
      // A 4xx won't fix itself; only retry the network.
      retry: (count, error) => count < 2 && !(error instanceof ApiRequestError && error.status < 500),
    },
  },
});

// The catalog needs no sign-in, so it downloads alongside the sign-in request
// instead of after it: Explore's list is waiting for it on a first launch.
void queryClient.prefetchQuery(catalogQuery);

const WELCOMED = "bunna.welcomed";

export function App() {
  const scheme = useColorScheme();
  return (
    <SchemeContext value={scheme}>
      <QueryClientProvider client={queryClient}>
        <I18nProvider>
          <ErrorBoundary fallback={<Crashed />}>
            <AuthProvider>
              <LocationProvider>
                <Gate />
              </LocationProvider>
            </AuthProvider>
          </ErrorBoundary>
        </I18nProvider>
      </QueryClientProvider>
    </SchemeContext>
  );
}

/** First run, then sign-in, then the app (handoff, Flows). */
function Gate() {
  const { status } = useAuth();
  const [welcomed, setWelcomed] = useState<boolean | null>(null);

  useEffect(() => {
    void readFlag(WELCOMED).then((value) => setWelcomed(value === "1"));
  }, []);

  const starting = welcomed === null || (welcomed && status === "loading");
  useEffect(() => {
    if (!starting) hideSplash();
  }, [starting]);

  if (welcomed === null) return <Launching />;
  if (!welcomed) {
    return (
      <Welcome
        onDone={() => {
          setWelcomed(true);
          void writeFlag(WELCOMED, "1");
        }}
      />
    );
  }
  if (status === "loading") return <Launching />;
  if (status === "failed") return <LaunchFailed />;
  if (status === "signedOut") return <SignIn />;
  return (
    <NavigationProvider initial={{ name: "explore" }}>
      <Endpaper />
      <Screens />
    </NavigationProvider>
  );
}

function Screens() {
  const { route, push } = useNavigation();
  const [launchSlug, setLaunchSlug] = useState<{ slug: string; invite: string | null } | null>(null);
  useSyncBotLanguage();

  // Opened from a café's QR stand or sticker: that café's page over Explore.
  // From a friend's invite: ask about it, over the café if there's both. A
  // stand carries the café's slug, which waits for the catalog to find it.
  useEffect(() => {
    const { invite, shopId, shopSlug } = takeLaunchLink();
    if (!shopId && shopSlug) {
      setLaunchSlug({ slug: shopSlug, invite });
      return;
    }
    if (shopId) push({ name: "shop", id: shopId });
    if (invite) push({ name: "invite", token: invite });
  }, [push]);
  useOpenLaunchSlug(launchSlug, () => setLaunchSlug(null));

  useEffect(() => {
    window.scrollTo(0, 0);
    setErrorScreen(route.name);
  }, [route]);

  useEffect(prefetchScreens, []);

  return <Suspense fallback={<ScreenSkeleton />}>{current(route)}</Suspense>;
}

function current(route: ReturnType<typeof useNavigation>["route"]) {
  switch (route.name) {
    case "explore":
      return <Explore />;
    case "passport":
      return <Passport />;
    case "stats":
      return <Stats />;
    case "shop":
      return <Shop key={route.id} id={route.id} />;
    case "checkin":
      return <CheckIn shopId={route.shopId} />;
    case "ceremony":
      return <Ceremony checkIn={route.checkIn} wasAwake={route.wasAwake} firstStamp={route.firstStamp ?? false} photo={route.photo ?? null} />;
    case "share":
      return <ShareCard target={route.target} shopName={route.shopName} />;
    case "profile":
      return <Profile />;
    case "person":
      return <Person key={route.id} id={route.id} />;
    case "studio":
      return <Studio />;
    case "invite":
      return <Invite token={route.token} />;
    case "map":
      return <MapScreen />;
    case "cafes":
      return <AllCafes route={route} />;
    case "suggestEdit":
      return <SuggestEdit shopId={route.shopId} />;
    case "report":
      return <ReportCafe shopId={route.shopId} />;
    case "claimCafe":
      return <ClaimCafe shopId={route.shopId} />;
    case "manageCafe":
      return <ManageCafe shopId={route.shopId} />;
    case "addCafe":
      return <AddCafe cafeName={route.cafeName} />;
  }
}

/**
 * Opens the café a QR stand's slug names, once the catalog has it. The copy
 * kept from last time may predate a new café, so a slug it lacks waits for
 * the fresh one; a slug that one lacks too opens the map instead.
 */
function useOpenLaunchSlug(launch: { slug: string; invite: string | null } | null, done: () => void) {
  const { push } = useNavigation();
  const catalog = useCatalog();

  useEffect(() => {
    if (!launch) return;
    const shop = catalog.data?.find((s) => s.slug === launch.slug);
    if (!shop && !catalog.isFetched && !catalog.isError) return;
    push(shop ? { name: "shop", id: shop.id } : { name: "map" });
    if (launch.invite) push({ name: "invite", token: launch.invite });
    done();
  }, [launch, catalog.data, catalog.isFetched, catalog.isError, push, done]);
}

/** Under the opening stamp from index.html, which covers it until sign-in ends. */
function Launching() {
  const { t } = useI18n();
  return (
    <main className="screen launch" aria-busy="true">
      <span className="visually-hidden">{t("launch.loading")}</span>
    </main>
  );
}

/** While a screen's code arrives (rarely, since they are fetched ahead). */
function ScreenSkeleton() {
  return (
    <main className="screen" aria-busy="true">
      <div className="skeleton" style={{ height: 180 }} />
      <div className="skeleton" style={{ height: 84 }} />
      <div className="skeleton" style={{ height: 84 }} />
      <div className="skeleton" style={{ height: 84 }} />
    </main>
  );
}

function LaunchFailed() {
  const { t } = useI18n();
  useEffect(hideSplash, []);
  const { retry, telegramId } = useAuth();
  return (
    <main className="screen screen--glow launch">
      <div className="launch__doodle">
        <Doodle seed={telegramId ?? "bunna"} mood="sleepy" size={96} decorative />
      </div>
      <Headline first={t("launch.failed")} second={t("launch.failedB")} size={30} align="center" />
      <p className="launch__text">{t("launch.failedBody")}</p>
      <PrimaryAction text={t("launch.retry")} onClick={retry} />
    </main>
  );
}

/** What a render crash leaves on screen; reopening starts the app fresh. */
function Crashed() {
  const { t } = useI18n();
  useEffect(hideSplash, []);
  return (
    <main className="screen screen--glow launch">
      <div className="launch__doodle">
        <Doodle seed="bunna" mood="sleepy" size={96} decorative />
      </div>
      <Headline first={t("crash.title")} second={t("crash.titleB")} size={30} align="center" />
      <p className="launch__text">{t("crash.body")}</p>
      <PrimaryAction text={t("crash.reload")} onClick={() => window.location.reload()} />
    </main>
  );
}
