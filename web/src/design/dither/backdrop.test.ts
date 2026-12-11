import { describe, expect, it } from "vitest";
import { INKS, backdrop } from "./backdrop";

describe("backdrop", () => {
  it("is the same for the same seed", () => {
    expect(backdrop(40, 80, 7).inks).toEqual(backdrop(40, 80, 7).inks);
  });

  it("keeps the top of the screen dark and inks the bottom", () => {
    const { width, height, inks } = backdrop(90, 200, 3);
    const share = (rows: [number, number]) => {
      let inked = 0;
      for (let y = rows[0]; y < rows[1]; y++) for (let x = 0; x < width; x++) if (inks[y * width + x] > 0) inked++;
      return inked / ((rows[1] - rows[0]) * width);
    };
    expect(share([0, 60])).toBeLessThan(0.02);
    expect(share([height - 10, height])).toBeGreaterThan(0.9);
  });

  it("only uses the header's inks", () => {
    const { inks } = backdrop(30, 60, 1);
    expect(Math.max(...inks)).toBeLessThan(INKS.length);
  });
});
