import { describe, expect, it } from "vitest";
import { secondName, stampSubline } from "./shopNames";

describe("secondName", () => {
  it("keeps an Amharic name under a Latin one", () => {
    expect(secondName({ name: "Tomoca", name_am: "ቶሞካ" })).toBe("ቶሞካ");
  });

  it("drops a copy of the same name", () => {
    expect(secondName({ name: "AtMosSphere Digital cafe", name_am: "AtMosSphere Digital cafe" })).toBeNull();
    expect(secondName({ name: "Bella Coffee", name_am: " Bella Coffee " })).toBeNull();
  });

  it("drops a second Latin spelling", () => {
    expect(secondName({ name: "Bella Coffee", name_am: "Bella cafe" })).toBeNull();
  });

  it("drops an empty one", () => {
    expect(secondName({ name: "Bella Coffee", name_am: null })).toBeNull();
    expect(secondName({ name: "Bella Coffee", name_am: "" })).toBeNull();
  });
});

describe("stampSubline", () => {
  it("joins the Amharic name and the area", () => {
    expect(stampSubline({ name: "Tomoca", name_am: "ቶሞካ" }, "ፒያሳ")).toBe("ቶሞካ · ፒያሳ");
  });

  it("shows only the area when there's no Amharic name", () => {
    expect(stampSubline({ name: "Bella Coffee", name_am: "Bella Coffee" }, "አያት")).toBe("አያት");
  });
});
