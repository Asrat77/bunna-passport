import { describe, expect, it } from "vitest";
import { nextChange, openStatus } from "./hours";

// 09:00 and 22:30 on Wednesday 21 October 2026 in Addis (UTC+3).
const morning = new Date("2026-10-21T06:00:00Z");
const lateNight = new Date("2026-10-21T19:30:00Z");

describe("openStatus", () => {
  it("is unknown without a schedule", () => {
    expect(openStatus(undefined, morning)).toBe("unknown");
    expect(openStatus({}, morning)).toBe("unknown");
  });

  it("reads the schedule in Addis time", () => {
    const schedule = { wednesday: [{ opens: "07:00", closes: "20:00" }] };
    expect(openStatus(schedule, morning)).toBe("open");
    expect(openStatus(schedule, lateNight)).toBe("closed");
  });

  it("warns when closing within the hour", () => {
    expect(openStatus({ wednesday: [{ opens: "07:00", closes: "09:30" }] }, morning)).toBe("closingSoon");
  });

  it("carries a late close into the next morning", () => {
    const schedule = { tuesday: [{ opens: "18:00", closes: "02:00" }] };
    expect(openStatus(schedule, new Date("2026-10-20T22:00:00Z"))).toBe("open");
  });
});

describe("nextChange", () => {
  it("says when an opening ends", () => {
    expect(nextChange({ wednesday: [{ opens: "07:00", closes: "20:00" }] }, morning)).toEqual({ kind: "until", clock: "20:00" });
  });

  it("says when the next opening today starts", () => {
    expect(nextChange({ wednesday: [{ opens: "10:00", closes: "20:00" }] }, morning)).toEqual({ kind: "opens", clock: "10:00" });
  });

  it("says nothing once the day's hours are over, or without hours", () => {
    expect(nextChange({ wednesday: [{ opens: "07:00", closes: "20:00" }] }, lateNight)).toBeNull();
    expect(nextChange({}, morning)).toBeNull();
  });

  it("follows a late close past midnight", () => {
    const schedule = { tuesday: [{ opens: "18:00", closes: "02:00" }] };
    expect(nextChange(schedule, new Date("2026-10-20T22:00:00Z"))).toEqual({ kind: "until", clock: "02:00" });
  });
});
