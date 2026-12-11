import { describe, expect, it } from "vitest";
import { ENDPAPER_HEIGHT, endpaper } from "./endpaper";

describe("endpaper", () => {
  it("draws the same lines every time", () => {
    expect(endpaper()).toEqual(endpaper());
  });

  it("covers the screen from top to bottom", () => {
    const ys = [...endpaper().waves.matchAll(/[ML]-?[\d.]+ (-?[\d.]+)/g)].map((m) => Number(m[1]));
    expect(Math.min(...ys)).toBeLessThan(80);
    expect(Math.max(...ys)).toBeGreaterThan(ENDPAPER_HEIGHT - 120);
  });

  it("draws one closed rosette", () => {
    expect(endpaper().rosette.match(/M/g)).toHaveLength(1);
  });
});
