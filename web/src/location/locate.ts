import { locationManager } from "@telegram-apps/sdk-react";
import { inTelegram } from "@/telegram/sdk";

export type Fix = {
  latitude: number;
  longitude: number;
  accuracyMeters: number;
  at: number;
};

export type LocateError = "denied" | "unavailable" | "timeout";

/** Which API answered (or failed): Telegram's LocationManager or the webview's. */
export type LocateSource = "telegram" | "browser";

export class LocationError extends Error {
  constructor(
    readonly reason: LocateError,
    readonly source: LocateSource = "browser",
    readonly attempts = 1,
  ) {
    super(reason);
  }
}

export type Located = Fix & { source: LocateSource; attempts: number };

/** Telegram's mount is one bridge round trip; past this it isn't coming. */
const MOUNT_WAIT_MS = 4_000;
/** Telegram's own prompt, when it shows, needs time to be read and answered. */
const TELEGRAM_FIRST_ASK_MS = 60_000;
const TELEGRAM_MS = 20_000;

/**
 * One fresh position. Telegram's LocationManager (Bot API 8.0) is preferred
 * inside Telegram; the webview's own geolocation is the fallback.
 *
 * PostHog showed iPhone lookups "timing out" one to three seconds after
 * launch. The launch lookup ran before LocationManager had finished mounting,
 * so it fell through to the iOS webview's geolocation, which Telegram doesn't
 * serve and which fails at once. So: wait for the mount, and only then pick.
 */
export async function locate(): Promise<Located> {
  await untilVisible();
  if (await telegramLocationReady()) {
    try {
      return await viaTelegram();
    } catch (error) {
      if (!(error instanceof LocationError) || error.reason !== "unavailable") throw error;
      return browserAfterTelegram();
    }
  }
  return viaBrowser();
}

/**
 * Telegram on Android answers "no position" when it has permission but can't
 * get one (PostHog: new people left a minute after that). The webview's own
 * geolocation sometimes still can, from the network, so try it once.
 */
async function browserAfterTelegram(): Promise<Located> {
  if (!("geolocation" in navigator)) throw new LocationError("unavailable", "telegram");
  try {
    const fix = await browserFix({ enableHighAccuracy: false, timeout: 10_000, maximumAge: 300_000 });
    return { ...fix, source: "browser", attempts: 2 };
  } catch {
    throw new LocationError("unavailable", "telegram", 2);
  }
}

async function telegramLocationReady(): Promise<boolean> {
  if (!inTelegram) return false;
  try {
    if (!locationManager.isMounted()) {
      if (locationManager.isMounting()) {
        await withTimeout(locationManager.mountPromise() ?? Promise.resolve(), MOUNT_WAIT_MS);
      } else if (locationManager.mount.isAvailable()) {
        await withTimeout(locationManager.mount(), MOUNT_WAIT_MS);
      }
    }
  } catch {
    // Older clients, or no answer: the browser API is the fallback.
  }
  return locationManager.requestLocation.isAvailable() && locationManager.isAvailable();
}

async function viaTelegram(): Promise<Located> {
  // The first ask shows Telegram's permission prompt; give people time to read it.
  const ms = locationManager.isAccessRequested() ? TELEGRAM_MS : TELEGRAM_FIRST_ASK_MS;
  let data: { latitude: number; longitude: number; horizontal_accuracy?: number | null } | null;
  try {
    // Two screens can ask at once (the launch lookup and Check in); a second
    // requestLocation() is rejected while one runs, so share the running one.
    const running = locationManager.requestLocationPromise();
    data = (await withTimeout(running ?? locationManager.requestLocation(), ms)) as typeof data;
  } catch (error) {
    if (error instanceof LocationError) throw new LocationError(error.reason, "telegram");
    throw new LocationError("unavailable", "telegram");
  }
  if (!data) {
    throw new LocationError(locationManager.isAccessGranted() ? "unavailable" : "denied", "telegram");
  }
  return {
    latitude: data.latitude,
    longitude: data.longitude,
    accuracyMeters: Math.round(data.horizontal_accuracy ?? 999),
    at: Date.now(),
    source: "telegram",
    attempts: 1,
  };
}

/**
 * GPS first; if that times out or can't get a fix (indoors, cold start),
 * once more with network location and a position up to five minutes old.
 * Check-ins are still checked against the café's range on the server.
 */
async function viaBrowser(): Promise<Located> {
  if (!("geolocation" in navigator)) throw new LocationError("unavailable");
  try {
    return { ...(await browserFix({ enableHighAccuracy: true, timeout: 12_000, maximumAge: 30_000 })), source: "browser", attempts: 1 };
  } catch (error) {
    if (error instanceof LocationError && error.reason === "denied") throw error;
  }
  try {
    return { ...(await browserFix({ enableHighAccuracy: false, timeout: 15_000, maximumAge: 300_000 })), source: "browser", attempts: 2 };
  } catch (error) {
    const reason = error instanceof LocationError ? error.reason : "unavailable";
    throw new LocationError(reason, "browser", 2);
  }
}

function browserFix(options: PositionOptions): Promise<Fix> {
  return new Promise<Fix>((resolve, reject) => {
    // Some webviews never call back at all; don't leave the button spinning.
    const guard = setTimeout(() => reject(new LocationError("timeout")), (options.timeout ?? 15_000) + 5_000);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        clearTimeout(guard);
        resolve({
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
          accuracyMeters: Math.round(position.coords.accuracy),
          at: position.timestamp,
        });
      },
      (error) => {
        clearTimeout(guard);
        reject(
          new LocationError(
            error.code === error.PERMISSION_DENIED ? "denied" : error.code === error.TIMEOUT ? "timeout" : "unavailable",
          ),
        );
      },
      options,
    );
  });
}

/**
 * Telegram can open the app behind another screen; a hidden webview gets no
 * position, so wait until it's on screen.
 */
function untilVisible(): Promise<void> {
  if (typeof document === "undefined" || document.visibilityState !== "hidden") return Promise.resolve();
  return new Promise((resolve) => {
    const onChange = () => {
      if (document.visibilityState === "hidden") return;
      document.removeEventListener("visibilitychange", onChange);
      resolve();
    };
    document.addEventListener("visibilitychange", onChange);
  });
}

/**
 * Some clients never answer a location request that was dismissed, which
 * left the button spinning for good. Give up and let them try again.
 */
export function withTimeout<T>(request: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new LocationError("timeout")), ms);
    request.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error: unknown) => {
        clearTimeout(timer);
        reject(error instanceof Error ? error : new Error(String(error)));
      },
    );
  });
}

/** Lets someone who said no turn location back on. */
export function openLocationSettings(): boolean {
  const [called] = locationManager.openSettings.ifAvailable();
  return called;
}
