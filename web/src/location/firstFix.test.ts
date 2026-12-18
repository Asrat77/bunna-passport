import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/telegram/sdk", () => ({ inTelegram: true }));
vi.mock("@telegram-apps/sdk-react", () => ({ locationManager: {} }));

const { firstFix, LocationError } = await import("./locate");
type Located = Awaited<ReturnType<typeof firstFix>>;

const fix = (source: "telegram" | "browser"): Located => ({ latitude: 9, longitude: 38.8, accuracyMeters: 40, at: 1, source, attempts: source === "telegram" ? 1 : 2 });
const options = { headStartMs: 1_500, giveUpMs: 10_000 };
const never = () => new Promise<Located>(() => {});
const later = <T,>(ms: number, value: () => T) => new Promise<T>((resolve, reject) => setTimeout(() => {
  try { resolve(value()); } catch (error) { reject(error); }
}, ms));

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe("firstFix", () => {
  it("takes a quick Telegram answer without starting the webview lookup", async () => {
    const browser = vi.fn(never);
    const result = firstFix(later(300, () => fix("telegram")), browser, options);
    await vi.advanceTimersByTimeAsync(300);
    await expect(result).resolves.toMatchObject({ source: "telegram" });
    expect(browser).not.toHaveBeenCalled();
  });

  it("starts the webview lookup when Telegram is slow, and takes whichever answers first", async () => {
    const browser = vi.fn(() => later(2_000, () => fix("browser")));
    const result = firstFix(later(18_000, () => fix("telegram")), browser, options);
    await vi.advanceTimersByTimeAsync(3_500);
    await expect(result).resolves.toMatchObject({ source: "browser" });
    expect(browser).toHaveBeenCalledOnce();
  });

  it("gives up after the cap instead of waiting on Telegram for 20 seconds", async () => {
    const result = firstFix(never(), never, options);
    const settled = expect(result).rejects.toMatchObject({ reason: "timeout", attempts: 2 });
    await vi.advanceTimersByTimeAsync(10_000);
    await settled;
  });

  it("fails as soon as both have failed, with Telegram's reason", async () => {
    const browser = () => later(100, (): Located => { throw new LocationError("unavailable"); });
    const result = firstFix(later(50, (): Located => { throw new LocationError("unavailable", "telegram"); }), browser, options);
    const settled = expect(result).rejects.toMatchObject({ reason: "unavailable", source: "telegram", attempts: 2 });
    await vi.advanceTimersByTimeAsync(150);
    await settled;
  });

  it("stops at once when Telegram says location is denied", async () => {
    const browser = vi.fn(never);
    const result = firstFix(Promise.reject(new LocationError("denied", "telegram")), browser, options);
    await expect(result).rejects.toMatchObject({ reason: "denied" });
    expect(browser).not.toHaveBeenCalled();
  });
});
