import { describe, expect, it } from "vitest";
import { addressBarUrl, cleanUrl, cleanUrlProperties } from "./cleanUrl";

const LAUNCH =
  "https://bunna.example/app?tgWebAppStartParam=invite_AbC123xyz9&shop=12#tgWebAppData=user%3D%257B%2522id%2522%253A1%257D%26hash%3Dabc%26signature%3Ddef&tgWebAppVersion=9.1";

describe("cleanUrl", () => {
  it("drops Telegram's launch data and the invite token", () => {
    expect(cleanUrl(LAUNCH)).toBe("https://bunna.example/app?shop=12");
  });

  it("drops a website invite", () => {
    expect(cleanUrl("https://bunna.example/app?invite=AbC123xyz9&src=flyer")).toBe("https://bunna.example/app?src=flyer");
  });

  it("leaves a plain URL alone", () => {
    expect(cleanUrl("https://bunna.example/app")).toBe("https://bunna.example/app");
  });

  it("blanks anything unparseable that still carries launch data", () => {
    expect(cleanUrl("not a url tgWebAppData=x")).toBe("");
    expect(cleanUrl("$direct")).toBe("$direct");
  });
});

describe("cleanUrlProperties", () => {
  it("cleans event and $set_once URLs in place", () => {
    const properties: Record<string, unknown> = { $current_url: LAUNCH, screen: "explore" };
    const setOnce: Record<string, unknown> = { $initial_current_url: LAUNCH };
    cleanUrlProperties(properties, setOnce, undefined);
    expect(properties).toEqual({ $current_url: "https://bunna.example/app?shop=12", screen: "explore" });
    expect(setOnce.$initial_current_url).toBe("https://bunna.example/app?shop=12");
  });
});

describe("addressBarUrl", () => {
  it("drops Telegram's launch data but keeps a website invite for the app to read", () => {
    expect(addressBarUrl(LAUNCH)).toBe("https://bunna.example/app?shop=12");
    expect(addressBarUrl("https://bunna.example/app?invite=AbC123xyz9")).toBe("https://bunna.example/app?invite=AbC123xyz9");
  });
});
