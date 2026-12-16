import { describe, expect, it } from "vitest";
import { currentCafeFilters, filterByTag, NO_FILTERS, setCafeFilters } from "./cafeFilters";

describe("filterByTag", () => {
  it("starts a fresh search with only the tapped tag", () => {
    setCafeFilters({ openNow: true, prices: ["budget"], tags: ["wifi"] });
    filterByTag("quiet");
    expect(currentCafeFilters()).toEqual({ ...NO_FILTERS, tags: ["quiet"] });
  });
});
