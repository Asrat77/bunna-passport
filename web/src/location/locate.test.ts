import { afterEach, describe, expect, it, vi } from "vitest";
import { LocationError, locate } from "./locate";

type Call = { options: PositionOptions };
const PERMISSION_DENIED = 1;
const TIMEOUT = 3;

function fakeGeolocation(answers: Array<"ok" | number>) {
  const calls: Call[] = [];
  const geolocation = {
    getCurrentPosition(ok: PositionCallback, fail: PositionErrorCallback, options: PositionOptions) {
      calls.push({ options });
      const answer = answers.shift();
      if (answer === "ok") {
        ok({ coords: { latitude: 8.99, longitude: 38.79, accuracy: 42.4 }, timestamp: 1 } as GeolocationPosition);
      } else {
        fail({ code: answer, PERMISSION_DENIED, POSITION_UNAVAILABLE: 2, TIMEOUT, message: "" } as GeolocationPositionError);
      }
    },
  };
  vi.stubGlobal("navigator", { geolocation });
  return calls;
}

afterEach(() => vi.unstubAllGlobals());

describe("locate outside Telegram", () => {
  it("returns the GPS fix on the first try", async () => {
    const calls = fakeGeolocation(["ok"]);
    await expect(locate()).resolves.toMatchObject({ accuracyMeters: 42, source: "browser", attempts: 1 });
    expect(calls[0].options.enableHighAccuracy).toBe(true);
  });

  it("retries a timeout with network location and an older fix", async () => {
    const calls = fakeGeolocation([TIMEOUT, "ok"]);
    await expect(locate()).resolves.toMatchObject({ attempts: 2 });
    expect(calls[1].options).toMatchObject({ enableHighAccuracy: false, maximumAge: 300_000 });
  });

  it("doesn't ask twice after a no", async () => {
    const calls = fakeGeolocation([PERMISSION_DENIED]);
    await expect(locate()).rejects.toMatchObject({ reason: "denied" });
    expect(calls).toHaveLength(1);
  });

  it("reports a timeout once both tries fail", async () => {
    fakeGeolocation([TIMEOUT, TIMEOUT]);
    const error = await locate().catch((e: unknown) => e);
    expect(error).toBeInstanceOf(LocationError);
    expect(error).toMatchObject({ reason: "timeout", attempts: 2 });
  });
});
