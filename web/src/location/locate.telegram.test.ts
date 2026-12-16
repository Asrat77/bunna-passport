import { afterEach, describe, expect, it, vi } from "vitest";

const manager = vi.hoisted(() => ({
  answer: null as null | { latitude: number; longitude: number; horizontal_accuracy: number },
}));

vi.mock("@/telegram/sdk", () => ({ inTelegram: true }));
vi.mock("@telegram-apps/sdk-react", () => {
  const available = Object.assign(() => true, { isAvailable: () => true });
  return {
    locationManager: {
      isMounted: () => true,
      isMounting: () => false,
      mount: available,
      mountPromise: () => undefined,
      isAvailable: () => true,
      isAccessRequested: () => true,
      isAccessGranted: () => true,
      requestLocationPromise: () => undefined,
      requestLocation: Object.assign(() => Promise.resolve(manager.answer), { isAvailable: () => true }),
      openSettings: { ifAvailable: () => [false] },
    },
  };
});

const { locate } = await import("./locate");

function fakeGeolocation(answer: "ok" | "fail") {
  const calls: PositionOptions[] = [];
  vi.stubGlobal("navigator", {
    geolocation: {
      getCurrentPosition(ok: PositionCallback, fail: PositionErrorCallback, options: PositionOptions) {
        calls.push(options);
        if (answer === "ok") ok({ coords: { latitude: 8.99, longitude: 38.79, accuracy: 120 }, timestamp: 1 } as GeolocationPosition);
        else fail({ code: 2, PERMISSION_DENIED: 1, POSITION_UNAVAILABLE: 2, TIMEOUT: 3, message: "" } as GeolocationPositionError);
      },
    },
  });
  return calls;
}

afterEach(() => {
  vi.unstubAllGlobals();
  manager.answer = null;
});

describe("locate inside Telegram", () => {
  it("uses Telegram's position when it has one", async () => {
    manager.answer = { latitude: 9, longitude: 38.8, horizontal_accuracy: 30 };
    const calls = fakeGeolocation("ok");
    await expect(locate()).resolves.toMatchObject({ source: "telegram", attempts: 1 });
    expect(calls).toHaveLength(0);
  });

  it("falls back to the webview once when Telegram has no position", async () => {
    const calls = fakeGeolocation("ok");
    await expect(locate()).resolves.toMatchObject({ source: "browser", attempts: 2, accuracyMeters: 120 });
    expect(calls[0]).toMatchObject({ enableHighAccuracy: false });
  });

  it("still reports Telegram's failure when the webview can't help either", async () => {
    fakeGeolocation("fail");
    await expect(locate()).rejects.toMatchObject({ reason: "unavailable", source: "telegram", attempts: 2 });
  });
});
