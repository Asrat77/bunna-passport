import { describe, expect, it } from "vitest";
import type { BadgeProgress } from "@/api/types";
import { challengeCounts, challengeLastDay, challengeProgress, challengeRunning } from "./challenges";

const base = {
  id: 1,
  slug: "bole-5",
  name: "Bole 5",
  description: "",
  artwork_key: "bole-5-shops",
  tier: "gold",
  threshold: 5,
  earned_at: null,
  progress: 2,
} satisfies Partial<BadgeProgress>;

const window_ = { starts_at: "2026-12-18T21:00:00Z", ends_at: "2027-01-02T21:00:00Z" };

const area: BadgeProgress = {
  ...base,
  challenge: {
    ...window_,
    neighborhood: { id: 7, name: "Bole", name_am: "ቦሌ" },
    shops: [
      { id: 10, name: "Moyee", name_am: null, visited: true },
      { id: 11, name: "Dukamo", name_am: null, visited: true },
    ],
  },
};

const list: BadgeProgress = {
  ...base,
  slug: "bole-10",
  threshold: 2,
  challenge: {
    ...window_,
    shops: [
      { id: 10, name: "Moyee", name_am: null, visited: true },
      { id: 12, name: "Tomoca", name_am: null, visited: false },
    ],
  },
};

describe("challenges", () => {
  it("counts an area challenge against its goal, not the cafés listed", () => {
    expect(challengeProgress(area)).toEqual({ visited: 2, goal: 5 });
    expect(challengeProgress(list)).toEqual({ visited: 1, goal: 2 });
  });

  it("any café in the area counts; a list counts only its cafés", () => {
    expect(challengeCounts(area, { id: 99, neighborhood: { id: 7 } })).toBe(true);
    expect(challengeCounts(area, { id: 10, neighborhood: { id: 8 } })).toBe(false);
    expect(challengeCounts(list, { id: 12, neighborhood: { id: 8 } })).toBe(true);
    expect(challengeCounts(list, { id: 99, neighborhood: { id: 7 } })).toBe(false);
  });

  it("runs from its start until the midnight after its last day, Addis time", () => {
    expect(challengeRunning(area, new Date("2026-12-18T20:59:59Z"))).toBe(false);
    expect(challengeRunning(area, new Date("2026-12-18T21:00:00Z"))).toBe(true);
    expect(challengeRunning(area, new Date("2027-01-02T21:00:00Z"))).toBe(false);
    expect(challengeLastDay(area, "en")).toBe("2 Jan");
  });
});
