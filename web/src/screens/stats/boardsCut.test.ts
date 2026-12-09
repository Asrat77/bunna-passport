import { describe, expect, it } from "vitest";
import type { PersonalStats } from "@/api/types";
import { hasValueOn } from "./BoardsSection";

const stats = (over: Partial<PersonalStats> & { cups?: number; cafes?: number } = {}) =>
  ({
    totals: { cups: over.cups ?? 0, cafes: over.cafes ?? 0 },
    last_cup_at: over.last_cup_at ?? null,
    top_areas: over.top_areas ?? [],
  }) as unknown as PersonalStats;

// Wednesday 9 Dec 2026, so the week began Monday 7 Dec at 00:00 UTC.
const now = new Date("2026-12-09T12:00:00Z");

describe("hasValueOn", () => {
  it("is false with no cups, so a full board doesn't say 100+", () => {
    expect(hasValueOn(stats(), { weekly: false, metric: "cups" }, now)).toBe(false);
    expect(hasValueOn(stats(), { weekly: true, metric: "cups" }, now)).toBe(false);
  });

  it("counts all-time cups and cafés", () => {
    expect(hasValueOn(stats({ cups: 3, cafes: 1 }), { weekly: false, metric: "cups" }, now)).toBe(true);
    expect(hasValueOn(stats({ cups: 3, cafes: 0 }), { weekly: false, metric: "shops" }, now)).toBe(false);
  });

  it("needs a cup since Monday for the weekly board", () => {
    expect(hasValueOn(stats({ cups: 3, last_cup_at: "2026-12-06T20:00:00Z" }), { weekly: true, metric: "cups" }, now)).toBe(false);
    expect(hasValueOn(stats({ cups: 3, last_cup_at: "2026-12-07T08:00:00Z" }), { weekly: true, metric: "cups" }, now)).toBe(true);
  });

  it("needs a cup in that area for an area board", () => {
    const areas = [{ id: 4, cups: 2 }] as unknown as PersonalStats["top_areas"];
    expect(hasValueOn(stats({ cups: 3, top_areas: areas }), { weekly: false, metric: "cups", neighborhoodId: 4 }, now)).toBe(true);
    expect(hasValueOn(stats({ cups: 3, top_areas: areas }), { weekly: false, metric: "cups", neighborhoodId: 9 }, now)).toBe(false);
  });
});
