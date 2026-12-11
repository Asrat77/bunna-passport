import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { ApiRequestError } from "./api/errors";
import { AuthProvider, useAuth } from "./auth/AuthProvider";
import { Doodle } from "./design/doodle/Doodle";
import { I18nProvider, useI18n } from "./i18n/context";
import { LocationProvider } from "./location/LocationProvider";
import { NavigationProvider, useNavigation } from "./nav/Navigation";
import { AllCafes } from "./screens/AllCafes";
import { Ceremony } from "./screens/Ceremony";
import { ShareCard } from "./screens/ShareCard";
import { CheckIn } from "./screens/checkin/CheckIn";
import { Explore } from "./screens/Explore";
import { Invite } from "./screens/Invite";
import { MapScreen } from "./screens/map/MapScreen";
import { Passport } from "./screens/passport/Passport";
import { Profile } from "./screens/profile/Profile";
import { Shop } from "./screens/Shop";
import { SignIn } from "./screens/SignIn";
import { Stats } from "./screens/Stats";
import { Studio } from "./screens/Studio";
import { Welcome } from "./screens/Welcome";
import { AddCafe } from "./screens/contribute/AddCafe";
import { ReportCafe } from "./screens/contribute/ReportCafe";
import { SuggestEdit } from "./screens/contribute/SuggestEdit";
import { ClaimCafe } from "./screens/owner/ClaimCafe";
import { ManageCafe } from "./screens/owner/ManageCafe";
import { setErrorScreen } from "./lib/errorReporting";
import { useSyncBotLanguage } from "./data/me";
import { takeLaunchLink } from "./lib/invite";
import { useCatalog } from "./data/queries";
import { PrimaryAction } from "./telegram/buttons";
import { readFlag, writeFlag } from "./telegram/storage";
import { SchemeContext, useColorScheme } from "./telegram/theme";
import { ErrorBoundary } from "./ui/ErrorBoundary";
import { Headline } from "./ui/Headline";
import { Endpaper } from "./design/paper/Endpaper";
import "./app.css";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60_000,
      // A 4xx won't fix itself; only retry the network.
      retry: (count, error) => count < 2 && !(error instanceof ApiRequestError && error.status < 500),
    },
  },
});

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

function Launching() {
  const { t } = useI18n();
  return (
    <main className="screen screen--glow launch" aria-busy="true">
      <div className="launch__doodle">
        <Doodle seed="bunna" mood="sleepy" size={96} decorative />
      </div>
      <p className="launch__text mono">{t("launch.loading")}</p>
    </main>
  );
}

function LaunchFailed() {
  const { t } = useI18n();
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
