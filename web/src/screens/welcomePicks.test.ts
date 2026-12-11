import { describe, expect, it } from "vitest";
import type { Shop } from "../api/types";
import { welcomePicks } from "./welcomePicks";

const shop = (name: string, review_tags: Shop["review_tags"] = {}) => ({ name, review_tags }) as Shop;

describe("welcomePicks", () => {
  it("skips names that start with punctuation or run long", () => {
    const picks = welcomePicks([shop(", ኬክ እና ካፌ"), shop("( )Qida coffee"), shop("(bakery & pastry"), shop("A very long café name indeed"), shop("Tomoca")]);
    expect(picks.map((s) => s.name)).toEqual(["Tomoca"]);
  });

  it("keeps Amharic names", () => {
    expect(welcomePicks([shop("ቶሞካ ቡና")]).map((s) => s.name)).toEqual(["ቶሞካ ቡና"]);
  });

  it("puts the most reviewed first and breaks ties by name", () => {
    const picks = welcomePicks([shop("Beta"), shop("Alpha"), shop("Kaldi's", { cozy: 4 })]);
    expect(picks.map((s) => s.name)).toEqual(["Kaldi's", "Alpha", "Beta"]);
  });
});
