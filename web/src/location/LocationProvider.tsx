import { createContext, use, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { track } from "@/lib/analytics";
import { onDesktopTelegram } from "@/telegram/platform";
import { readFlag, writeFlag } from "@/telegram/storage";
import { LocationError, locate, type Fix, type LocateError } from "./locate";

/** "desktop": Telegram Desktop or Web, where asking for a position only fails. */
type Status = "idle" | "locating" | "ready" | "desktop" | LocateError;

type LocationState = {
  fix: Fix | null;
  status: Status;
  /** Asks for a fresh position; resolves with it, or null on failure. */
  refresh: () => Promise<Fix | null>;
};

const LocationContext = createContext<LocationState | null>(null);
const GRANTED_KEY = "bunna.locationGranted";
const DESKTOP = onDesktopTelegram();

/**
 * Holds the last known position for sorting lists. Location is only asked
 * for when someone taps something that needs it, or on launch once they've
 * said yes before — never in the background (DESIGN.md, location primer).
 */
export function LocationProvider({ children }: { children: ReactNode }) {
  const [fix, setFix] = useState<Fix | null>(null);
  const [status, setStatus] = useState<Status>("idle");
  const pending = useRef<Promise<Fix | null> | null>(null);
  // One location_granted per launch, not one per refresh.
  const reported = useRef(false);

  const refresh = useCallback(() => {
    // Telegram Desktop has no location to give (PostHog showed every lookup
    // there failing), so don't ask: screens point people to their phone.
    if (DESKTOP) {
      setStatus("desktop");
      if (!reported.current) {
        reported.current = true;
        track("location_needs_phone");
      }
      return Promise.resolve(null);
    }
    if (pending.current) return pending.current;
    setStatus("locating");
    const started = performance.now();
    pending.current = locate()
      .then(({ source, attempts, ...next }) => {
        setFix(next);
        setStatus("ready");
        if (!reported.current) {
          reported.current = true;
          track("location_granted", {
            accuracy_meters: Math.round(next.accuracyMeters),
            source,
            attempts,
            elapsed_ms: Math.round(performance.now() - started),
          });
        }
        void writeFlag(GRANTED_KEY, "1");
        return next;
      })
      .catch((error: unknown) => {
        const failure = error instanceof LocationError ? error : new LocationError("unavailable");
        setStatus(failure.reason);
        track("location_failed", {
          reason: failure.reason,
          source: failure.source,
          attempts: failure.attempts,
          elapsed_ms: Math.round(performance.now() - started),
        });
        return null;
      })
      .finally(() => {
        pending.current = null;
      });
    return pending.current;
  }, []);

  useEffect(() => {
    // "Said yes before" syncs from the phone through Telegram's cloud storage;
    // on a computer it would only start a lookup that can't succeed.
    if (DESKTOP) return;
    void readFlag(GRANTED_KEY).then((granted) => {
      if (granted) void refresh();
    });
  }, [refresh]);

  const value = useMemo(() => ({ fix, status, refresh }), [fix, status, refresh]);
  return <LocationContext value={value}>{children}</LocationContext>;
}

/** A lookup that ended without a position, for screens that say so. */
export function locationFailed(status: Status): status is LocateError {
  return status === "denied" || status === "unavailable" || status === "timeout";
}

export function useLocation(): LocationState {
  const location = use(LocationContext);
  if (!location) throw new Error("useLocation must be used inside <LocationProvider>");
  return location;
}
