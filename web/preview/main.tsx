import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createRoot } from "react-dom/client";
import type { FeedItem, Passport, Review, ShopDetail } from "@/api/types";
import { I18nProvider } from "@/i18n/context";
import { NavigationProvider } from "@/nav/Navigation";
import { Shop } from "@/screens/Shop";
import { preview } from "./stubs/location";
import "@/styles/fonts";
import "@/styles/tokens.css";
import "@/styles/base.css";
import "@/ui/ui.css";
import "@/app.css";

// ?case=bare|rich&theme=light|dark&lang=en|am
const params = new URLSearchParams(location.search);
const which = params.get("case") ?? "rich";
document.documentElement.dataset.theme = params.get("theme") ?? "light";
localStorage.setItem("bunna.language", params.get("lang") ?? "en");

const now = new Date().toISOString();
const ago = (days: number) => new Date(Date.now() - days * 86_400_000).toISOString();

const bare: ShopDetail = {
  id: 4127,
  name: "AtMosSphere Digital",
  name_am: "",
  slug: "atmosphere-digital",
  neighborhood: { id: 31, name: "Ayat", name_am: "አያት" },
  landmark: "Ayat",
  latitude: 9.0215,
  longitude: 38.8789,
  status: "live",
  price_band: null,
  attributes: {},
  updated_at: now,
  menu: [],
  check_ins_count: 0,
  stamps_count: 0,
  stamp: null,
  merged_into_id: null,
  hours: { schedule: {}, freshness: "unknown", confirmed_at: null },
  photos: [],
};

const day = [{ opens: "07:00", closes: "21:00" }];
const rich: ShopDetail = {
  id: 1208,
  name: "Garden of Coffee",
  name_am: "ጋርደን ኦፍ ኮፊ",
  slug: "garden-of-coffee",
  neighborhood: { id: 4, name: "Bole", name_am: "ቦሌ" },
  landmark: "Behind Edna Mall, next to the pharmacy",
  latitude: 8.9967,
  longitude: 38.7889,
  status: "live",
  price_band: "standard",
  price_band_reports: 9,
  attributes: { wifi: true, outdoor_seating: true, jebena_service: true, espresso_bar: true, takeaway: true },
  updated_at: now,
  menu: [
    { id: 1, name: "Macchiato", name_am: "ማኪያቶ", price_birr: 60, category: "coffee" },
    { id: 2, name: "Jebena buna", name_am: "የጀበና ቡና", price_birr: 45, category: "coffee" },
    { id: 3, name: "Spris", name_am: "ስፕሪስ", price_birr: 90, category: "drinks" },
    { id: 4, name: "Kategna", name_am: "ቃተኛ", price_birr: 120, category: "food" },
  ],
  check_ins_count: 214,
  stamps_count: 48,
  stamp: { level: "silver", earned_at: ago(40), check_ins_count: 7, visits_to_next_level: 8 },
  merged_into_id: null,
  hours: {
    schedule: { monday: day, tuesday: day, wednesday: day, thursday: day, friday: day, saturday: day, sunday: [{ opens: "08:00", closes: "20:00" }] },
    freshness: "fresh",
    confirmed_at: ago(12),
  },
  photos: [],
};

const shop = which === "bare" ? bare : rich;
preview.fix =
  which === "bare" ? null : { latitude: shop.latitude + 0.004, longitude: shop.longitude - 0.003, accuracyMeters: 20, at: Date.now() };

const friend = (id: number, name: string, seed: string) => ({
  id,
  handle: name.toLowerCase(),
  display_name: name,
  avatar_seed: seed,
  avatar_traits: null,
  had_cup_today: true,
  stamps_count: 12,
  verified_check_ins_count: 30,
});

const feed: FeedItem[] =
  which === "bare"
    ? []
    : [friend(11, "Meklit", "meklit"), friend(12, "Dawit", "dawit"), friend(13, "Hana", "hana")].map((user, i) => ({
        id: 900 + i,
        user,
        shop: { id: shop.id, name: shop.name, name_am: shop.name_am, neighborhood: shop.neighborhood },
        coffee_day: ago(i + 1).slice(0, 10),
        stamp_earned: false,
        stamp_level: null,
        drink: "Macchiato",
        rating: 5,
        note: null,
        reactions: { counts: [], mine: null },
      }));

const reviews: Review[] =
  which === "bare"
    ? []
    : [
        {
          id: 1,
          user: { id: 11, handle: "meklit", display_name: "Meklit", avatar_seed: "meklit", avatar_traits: null },
          rating: 5,
          note: "Best macchiato in Bole, and the garden is lovely in the afternoon.",
          drink: "Macchiato",
          tags: ["great_coffee", "cozy"],
          price_birr: 60,
          photo: null,
          occurred_at: ago(2),
        },
        {
          id: 2,
          user: { id: 12, handle: "dawit", display_name: "Dawit", avatar_seed: "dawit", avatar_traits: null },
          rating: 4,
          note: "Quick service, wifi works. Busy at lunch.",
          drink: "Jebena buna",
          tags: ["quick_service"],
          price_birr: 45,
          photo: null,
          occurred_at: ago(6),
        },
      ];

const summary =
  which === "bare"
    ? { rating_average: null, rating_count: 0, distribution: {}, top_tags: [], typical_prices: [], total: 0, next_cursor: null }
    : {
        rating_average: 4.4,
        rating_count: 23,
        distribution: { "5": 13, "4": 7, "3": 2, "2": 1, "1": 0 },
        top_tags: [
          { tag: "great_coffee", count: 14 },
          { tag: "cozy", count: 9 },
          { tag: "quick_service", count: 6 },
        ],
        typical_prices: [{ drink: "Macchiato", median_birr: 60, count: 11 }],
        total: 2,
        next_cursor: null,
      };

const passport: Passport = {
  stamps: shop.stamp
    ? [{ id: 1, shop: { id: shop.id, name: shop.name, name_am: shop.name_am }, ...shop.stamp }]
    : [],
  stamped_count: shop.stamp ? 1 : 0,
  total_shops: 1043,
  completion_percentage: 0,
  had_cup_today: false,
  streak: { current_weeks: 0, longest_weeks: 0, this_week: false },
};

// Every API call answers from the fixtures.
window.fetch = async (input: RequestInfo | URL) => {
  const url = new URL(typeof input === "string" ? input : input instanceof URL ? input.href : input.url, location.href);
  const path = url.pathname.replace(/^.*\/api\/v1/, "");
  const json = (data: unknown, meta?: unknown) =>
    new Response(JSON.stringify({ data, meta }), { status: 200, headers: { "Content-Type": "application/json" } });
  if (path === `/shops/${shop.id}`) return json(shop);
  if (path === `/shops/${shop.id}/reviews`) return json(reviews, summary);
  if (path === "/passport") return json(passport);
  if (path === "/feed") return json(feed, { next_cursor: null });
  return json([]);
};

const client = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } });

createRoot(document.getElementById("root")!).render(
  <QueryClientProvider client={client}>
    <I18nProvider>
      <NavigationProvider initial={{ name: "shop", id: shop.id }}>
        <Shop id={shop.id} />
      </NavigationProvider>
    </I18nProvider>
  </QueryClientProvider>,
);
