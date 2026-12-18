import { describe, expect, it } from "vitest";
import { launchSourceFrom } from "./launchSource";

describe("launchSourceFrom", () => {
  it("calls a plain launch direct", () => {
    expect(launchSourceFrom(undefined, "")).toEqual({ launch_source: "direct", launch_tag: null });
  });

  it("names a friend's invite without its token", () => {
    expect(launchSourceFrom("invite_AbC123xyz9__src_card", "")).toEqual({ launch_source: "invite", launch_tag: "card" });
    expect(launchSourceFrom(undefined, "?invite=AbC123xyz9")).toEqual({ launch_source: "invite", launch_tag: null });
  });

  it("counts a café stand's slug and a counter sticker as a café QR", () => {
    expect(launchSourceFrom("tomoca-bole", "")).toEqual({ launch_source: "cafe_qr", launch_tag: null });
    expect(launchSourceFrom("shop_12__src_qr-12", "")).toEqual({ launch_source: "cafe_qr", launch_tag: "qr-12" });
  });

  it("tells a café link from a tagged post", () => {
    expect(launchSourceFrom(undefined, "?shop=12")).toEqual({ launch_source: "cafe_link", launch_tag: null });
    expect(launchSourceFrom("src_ig-addiscoffee", "")).toEqual({ launch_source: "tagged_link", launch_tag: "ig-addiscoffee" });
    expect(launchSourceFrom(undefined, "?src=flyer-bole")).toEqual({ launch_source: "tagged_link", launch_tag: "flyer-bole" });
  });

  it("drops a malformed tag", () => {
    expect(launchSourceFrom("src_Not OK!", "")).toEqual({ launch_source: "direct", launch_tag: null });
  });

  it("counts the bot's own buttons as bot opens, even when they open a café", () => {
    expect(launchSourceFrom(undefined, "?src=bot-nudge")).toEqual({ launch_source: "bot", launch_tag: "bot-nudge" });
    expect(launchSourceFrom(undefined, "?shop=12&src=bot-first-cup")).toEqual({ launch_source: "bot", launch_tag: "bot-first-cup" });
  });
});
