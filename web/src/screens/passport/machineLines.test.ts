import { describe, expect, it } from "vitest";
import { machineLines } from "./machineLines";

const base = { handle: "asrat", number: "000042", stamps: 12, cups: 31, joined: "2026-11-30T08:00:00Z" };

describe("machineLines", () => {
  it("puts the surname first, as a data page does", () => {
    const [first, second] = machineLines({ ...base, name: "Asrat Efrem" }).split("\n");
    expect(first.startsWith("P<ETHEFREM<<ASRAT<")).toBe(true);
    expect(second.startsWith("000042<12S<31C<261130<")).toBe(true);
  });

  it("keeps both lines the same length", () => {
    const [first, second] = machineLines({ ...base, name: "Selamawit Tesfaye Gebremedhin Woldegiorgis" }).split("\n");
    expect(first).toHaveLength(36);
    expect(second).toHaveLength(36);
  });

  it("falls back to the handle for a name in Ge'ez script", () => {
    expect(machineLines({ ...base, name: "አስራት" }).startsWith("P<ETHASRAT<<")).toBe(true);
  });

  it("drops accents", () => {
    expect(machineLines({ ...base, name: "José" }).startsWith("P<ETHJOSE<<")).toBe(true);
  });
});
