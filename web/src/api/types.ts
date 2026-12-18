/**
 * Types transcribed from docs/openapi.yml (Bunna Passport Mobile API v1.0.0),
 * ported from mobile/src/api/types.ts.
 *
 * These are hand-written rather than generated so the client stays readable,
 * but the contract file is authoritative: when the two disagree, openapi.yml
 * wins and this file is wrong.
 */

import type { AvatarTraits } from "@/design/doodle/traits";
import type { StampLevel } from "@/design/seal/levels";

export type OpaqueId = number;
export type Timestamp = string;

export type TrustLevel = "newcomer" | "regular" | "curator" | "moderator";
export type PriceBand = "budget" | "standard" | "premium" | "splurge";
export type ShopStatus = "live" | "closed" | "merged";
export type TombstoneStatus = "hidden" | "closed" | "merged";
export type HoursFreshness = "fresh" | "stale" | "unknown";

export type User = {
  id: OpaqueId;
  handle: string;
  display_name: string;
  trust_level: TrustLevel;
  verified_check_ins_count: number;
  stamps_count: number;
  home_neighborhood_id: OpaqueId | null;
  avatar_seed: string | null;
  /** Profile picture parts chosen in the editor; null until someone edits theirs. */
  avatar_traits: Partial<AvatarTraits> | null;
  /** Server-computed against the 04:00 Addis coffee day. */
  had_cup_today: boolean;
  shares_cup_status: boolean;
  /** Whether friends see this person's verified visits in their feed. */
  shares_visits: boolean;
  /** Whether other people see your coffee favorites on your profile page. */
  shares_highlights: boolean;
  /** Whether the bot sends the afternoon "had a cup?" nudge. */
  daily_nudges: boolean;
  /** Whether the bot sends the evening round-up of friends' stamps and reactions. */
  friend_updates: boolean;
  /** The language the bot writes in; the app reports what it shows. Null until known. */
  language: "en" | "am" | null;
  joined_at: Timestamp;
  /** What brought them in: a link tag, "invite", a café sticker (qr-<id>) or "shop". Null for direct signups. */
  signup_source: string | null;
  /** Whether the bot may message this person (they started it, or allowed it from the app). */
  bot_chat: boolean;
  /** The café picked for a first cup while away from one, and when the bot reminds them. */
  first_cup: { shop_id: OpaqueId; remind_at: Timestamp | null } | null;
};

export type Neighborhood = {
  id: OpaqueId;
  name: string;
  name_am: string;
};

export type ShopAttributes = {
  wifi?: boolean;
  outdoor_seating?: boolean;
  jebena_service?: boolean;
  espresso_bar?: boolean;
  takeaway?: boolean;
  parking?: boolean;
};

export type OpeningInterval = { opens: string; closes: string };
export type WeeklyHours = Partial<Record<Weekday, OpeningInterval[]>>;

export type Weekday =
  | "monday"
  | "tuesday"
  | "wednesday"
  | "thursday"
  | "friday"
  | "saturday"
  | "sunday";

export type Shop = {
  id: OpaqueId;
  name: string;
  name_am: string;
  slug: string;
  neighborhood: Neighborhood;
  landmark: string;
  latitude: number;
  longitude: number;
  status: ShopStatus;
  price_band: PriceBand | null;
  /** People whose reported prices set price_band; 0 when the catalog did. */
  price_band_reports?: number;
  attributes: ShopAttributes;
  hours?: ShopHours;
  /** How many public reviews picked each quick tag. Older cached catalogs lack it. */
  review_tags?: Partial<Record<ReviewTag, number>>;
  updated_at: Timestamp;
};

export type ShopHours = {
  schedule: WeeklyHours;
  freshness: HoursFreshness;
  confirmed_at: Timestamp | null;
};

export type Photo = {
  id: OpaqueId;
  caption: string | null;
  urls: { thumb: string; medium: string; full: string };
};

export type MenuCategory = "coffee" | "tea" | "drinks" | "food" | "sweets";

export type MenuItem = {
  id: OpaqueId;
  name: string;
  name_am: string | null;
  price_birr: number | null;
  category: MenuCategory;
};

/** A line of the menu as its owner edits it: switched-off lines too. */
export type EditableMenuItem = MenuItem & { position: number; available: boolean };

export type MenuItemInput = Partial<Omit<EditableMenuItem, "id">>;

/** The caller's claim on a café. */
export type ShopAccount = {
  shop_id: OpaqueId;
  status: "pending" | "approved" | "rejected";
  requested_at: Timestamp;
};

export type ShopDetail = Shop & {
  /** What's on the menu now, in menu order. Older cached pages lack it. */
  menu?: MenuItem[];
  check_ins_count: number;
  stamps_count: number;
  /** The signed-in viewer's own standing here, null for a stranger. */
  stamp: {
    level: StampLevel;
    earned_at: Timestamp;
    check_ins_count: number;
    visits_to_next_level: number | null;
  } | null;
  merged_into_id: OpaqueId | null;
  hours: ShopHours;
  photos: Photo[];
};

export type ShopTombstone = {
  id: OpaqueId;
  status: TombstoneStatus;
  merged_into_id: OpaqueId | null;
  updated_at: Timestamp;
};

export type CatalogPage = {
  shops: Shop[];
  tombstones: ShopTombstone[];
};

export type SignupInput = {
  email_address: string;
  handle: string;
  display_name: string;
  password: string;
  password_confirmation: string;
  home_neighborhood_id?: OpaqueId;
};

export type AuthenticatedPayload = {
  user: User;
  token: string;
  expires_at: Timestamp;
};

export type CheckInInput = {
  shop_id: OpaqueId;
  idempotency_key: string;
  latitude: number;
  longitude: number;
  accuracy_meters: number;
  mock_location?: boolean;
} & Saying;

/** Quick things to say about a café, as codes each reader sees in their language. */
export type ReviewTag =
  | "great_coffee"
  | "cozy"
  | "friendly_staff"
  | "quick_service"
  | "good_for_work"
  | "good_value"
  | "quiet"
  | "lively";

/** What someone says about a visit; every part optional. */
export type Saying = {
  /** A drink code (macchiato, buna, …). Older visits may hold free text. */
  drink?: string;
  rating?: number;
  note?: string;
  tags?: ReviewTag[];
  price_birr?: number;
};

/**
 * The server deliberately never discloses `flagged` — a flagged check-in
 * reports as `accepted` (see docs/SPEC.md §8). The client must not try to
 * infer or display flag state.
 */
export type CheckInStatus = "accepted" | "rejected";

export type RejectionCode = "weak_gps" | "too_far" | "cooldown" | "daily_limit";

export type CheckIn = {
  id: OpaqueId;
  shop: { id: OpaqueId; name: string; name_am: string };
  status: CheckInStatus;
  rejection_code: RejectionCode | null;
  distance_meters: number;
  drink: string | null;
  rating: number | null;
  note: string | null;
  tags: ReviewTag[];
  price_birr: number | null;
  occurred_at: Timestamp;
  /** True when this visit created the user's first stamp at this shop. */
  stamp_earned: boolean;
  stamp_level: StampLevel | null;
};

/** A badge definition, with when the viewer earned it (DESIGN.md §6.3). */
export type Badge = {
  id: OpaqueId;
  slug: string;
  name: string;
  description: string;
  artwork_key: string;
  /** The metal it is struck in; the same ladder as stamp levels. */
  tier: StampLevel | null;
  threshold: number;
  earned_at: Timestamp | null;
  /** Only on a time-boxed challenge such as Bole 10 or Bole 5. */
  challenge?: BadgeChallenge;
};

/**
 * A stamp at the cafés between the two times. A list challenge (Bole 10)
 * lists every café that counts; an area challenge (Bole 5) has a
 * neighborhood, any café there counts up to the threshold, and shops lists
 * only the ones the viewer has stamped so far.
 */
export type BadgeChallenge = {
  starts_at: Timestamp;
  ends_at: Timestamp;
  shops: { id: OpaqueId; name: string; name_am: string | null; visited: boolean }[];
  neighborhood?: { id: OpaqueId; name: string; name_am: string | null };
};

/** GET /badges: every badge, with how far the viewer has got. */
export type BadgeProgress = Badge & { progress: number };

/** The create response: a check-in plus what its ceremony celebrates. */
export type CheckInResult = CheckIn & {
  /** The level this visit took the stamp to (bronze on a first visit), or null. */
  level_reached: StampLevel | null;
  badges_earned: Badge[];
};

/** The rendered share cards for one stamp (POST …/share_cards). */
export type ShareCards = {
  check_in_id: OpaqueId;
  doodle: boolean;
  /** This stamp's place in the passport: 3 for the third café. */
  stamp_number: number;
  /** https://t.me/<bot>, for the story caption and link; null without a bot. */
  bot_url: string | null;
  /** 1080 × 1350, for chats and feeds. */
  post_url: string;
  /** 1080 × 1920, for Telegram, Instagram and TikTok stories. */
  story_url: string;
  /** The sender's invite link; also the button on the prepared message. */
  invite_url: string;
  /** For Telegram's shareMessage; null outside Telegram accounts. */
  prepared_message_id: string | null;
};

export type Review = {
  id: OpaqueId;
  user: {
    id: OpaqueId;
    handle: string;
    display_name: string;
    avatar_seed: string | null;
    avatar_traits: Partial<AvatarTraits> | null;
  };
  rating: number | null;
  note: string | null;
  drink: string | null;
  tags: ReviewTag[];
  price_birr: number | null;
  photo: { thumb: string; full: string } | null;
  occurred_at: Timestamp;
};

export type ReviewFilter = "notes" | "photos";

export type ReviewSummary = {
  /** Each person counted once, by their latest rating. */
  rating_average: number | null;
  rating_count: number;
  /** People who gave each score, keyed "1" to "5". */
  distribution: Record<string, number>;
  top_tags: { tag: ReviewTag; count: number }[];
  /** Median paid per drink over the last six months. */
  typical_prices: { drink: string; median_birr: number; count: number }[];
  /** Reviews matching the filter. */
  total: number;
  next_cursor: OpaqueId | null;
};

export type PassportStamp = {
  id: OpaqueId;
  shop: { id: OpaqueId; name: string; name_am: string };
  earned_at: Timestamp;
  level: StampLevel;
  check_ins_count: number;
  visits_to_next_level: number | null;
};

export type Passport = {
  stamps: PassportStamp[];
  stamped_count: number;
  total_shops: number;
  completion_percentage: number;
  had_cup_today: boolean;
  streak: CoffeeWeeks;
};

/** Monday-first Addis weeks with a verified cup (DESIGN.md §6.4). */
export type CoffeeWeeks = { current_weeks: number; longest_weeks: number; this_week: boolean };

export type ContributionType =
  | "Shop::Submission"
  | "Shop::Edit"
  | "Shop::PhotoSubmission";

export type Contribution = {
  id: OpaqueId;
  type: ContributionType;
  status: "pending" | "approved" | "rejected" | "auto_approved";
  confirmation_count: number;
  reviewed_at: Timestamp | null;
  rejection_reason: string | null;
  created_at: Timestamp;
};

export type LeaderboardScope = "city" | "neighborhood" | "friends";
export type LeaderboardPeriod = "week" | "month" | "all_time";
export type LeaderboardMetric = "cups" | "shops";

export type ApiError = {
  code: string;
  message: string;
  details?: unknown;
};

export type DataEnvelope<T, M = undefined> = M extends undefined
  ? { data: T }
  : { data: T; meta: M };

export type LeaderboardEntry = {
  rank: number;
  value: number;
  user: {
    id: OpaqueId;
    handle: string;
    display_name: string;
    avatar_seed: string | null;
    avatar_traits: Partial<AvatarTraits> | null;
    /** null when that person has turned off sharing their coffee status. */
    had_cup_today: boolean | null;
  };
};

/** A café as the stats name it: just enough to open it. */
export type StatsShop = { id: OpaqueId; name: string; name_am: string };

export type StatsShopCount = { shop: StatsShop; cups: number };

export type StatsDrink = { name: string; cups: number };

export type MonthCount = { month: string; cups: number };

/** GET /stats/me. Verified cups only; times bucketed in Addis local time. */
export type PersonalStats = {
  totals: {
    cups: number;
    cafes: number;
    areas: number;
    reviews: number;
    contributions: number;
    badges: number;
    catalog_cafes: number;
    catalog_areas: number;
    catalog_badges: number;
  };
  first_cup_at: Timestamp | null;
  last_cup_at: Timestamp | null;
  city_rank: { rank: number; drinkers: number } | null;
  streaks: { current_weeks: number; longest_weeks: number; coffee_days: number; best_day_cups: number };
  favorite_cafe: { shop: StatsShop; cups: number; level: StampLevel } | null;
  stamp_levels: Record<StampLevel, number>;
  /** 24 entries, local hour 0–23. */
  by_hour: number[];
  /** 7 entries, Monday first. */
  by_weekday: number[];
  by_month: MonthCount[];
  top_areas: (Neighborhood & { cups: number })[];
  favorite_drink: StatsDrink | null;
  average_rating: number | null;
};

/** GET /stats/city. Public, cached for up to ten minutes. */
export type CityStats = {
  totals: {
    cafes: number;
    areas: number;
    cups: number;
    cups_this_week: number;
    drinkers: number;
    drinkers_this_week: number;
    stamps: number;
    reviews: number;
    contributions: number;
    unstamped_cafes: number;
    jebena_cafes: number;
    cafes_with_hours: number;
    new_cafes: number;
  };
  by_hour: number[];
  by_weekday: number[];
  by_month: MonthCount[];
  top_cafes: StatsShopCount[];
  rising_cafes: StatsShopCount[];
  top_rated: { shop: StatsShop; average: number; ratings: number }[];
  areas: (Neighborhood & { cafes: number; cups: number; cups_this_week: number })[];
  top_drinks: StatsDrink[];
  price_bands: Record<"budget" | "standard" | "premium" | "splurge", number>;
  generated_at: Timestamp;
};

/** Someone the viewer is friends with: a doodle and a handle, nothing more. */
export type Friend = {
  id: OpaqueId;
  handle: string;
  display_name: string;
  avatar_seed: string | null;
  avatar_traits: Partial<AvatarTraits> | null;
  /** null when they've turned off sharing it. */
  had_cup_today: boolean | null;
  stamps_count: number;
  verified_check_ins_count: number;
};

/** One visit on someone's profile: the coffee day it happened on, never the time. */
export type PersonActivity = {
  id: OpaqueId;
  shop: { id: OpaqueId; name: string; name_am: string | null; neighborhood: Neighborhood };
  coffee_day: string;
  stamp_earned: boolean;
  drink: string | null;
  rating: number | null;
  note: string | null;
  tags: string[];
};

export type PersonHighlights = {
  favorite_cafe: { shop: { id: OpaqueId; name: string; name_am: string | null }; cups: number; level: StampLevel } | null;
  favorite_drink: { name: string; cups: number } | null;
  top_area: { id: OpaqueId; name: string; name_am: string | null; cups: number } | null;
  current_weeks: number;
  longest_weeks: number;
  coffee_days: number;
  areas: number;
  stamp_levels: Record<StampLevel, number>;
  average_rating: number | null;
  /** Whether other people see these; only matters on your own page. */
  shared: boolean;
};

/**
 * GET /people/:id, the page a handle opens. Friends (and you) see the
 * month's visits; anyone else sees reviews from before today; "hidden" when
 * that person turned off visit sharing.
 */
export type Person = Friend & {
  trust_level: TrustLevel;
  /** The first day of the month they joined. */
  joined_on: string;
  relationship: "self" | "friend" | "none";
  badges: Badge[];
  /** Coffee favorites, or null when they turned them off. */
  highlights: PersonHighlights | null;
  activity: { kind: "visits" | "reviews" | "hidden"; items: PersonActivity[] };
};

/** GET /invite. bot is the bot's @handle, null without a bot. */
export type Invite = { token: string; url: string; friends_count: number; bot: string | null };

/** POST /invite/message: the invite as a prepared Telegram message, if one could be made. */
export type InviteMessage = Invite & { prepared_message_id: string | null };

/** GET /invites/{token}: who sent the link that was just opened. */
export type InvitePreview = {
  inviter: Friend;
  own: boolean;
  already_friends: boolean;
  /** The viewer hasn't checked in anywhere yet, so the screen explains the app. */
  new_here: boolean;
};

/**
 * A friend's verified visit. It names the coffee day, never the time, so the
 * feed can't say where someone is right now.
 */
export type FeedItem = {
  id: OpaqueId;
  user: Friend;
  shop: { id: OpaqueId; name: string; name_am: string; neighborhood: Neighborhood };
  /** YYYY-MM-DD, the Addis coffee day (starting 04:00). */
  coffee_day: string;
  stamp_earned: boolean;
  stamp_level: StampLevel | null;
  drink: string | null;
  rating: number | null;
  note: string | null;
  reactions: Reactions;
};

export const REACTION_KINDS = ["coffee", "heart", "fire", "clap"] as const;
export type ReactionKind = (typeof REACTION_KINDS)[number];

/** Counts per kind on one visit, and the viewer's own reaction. Never who. */
export type Reactions = {
  counts: { kind: ReactionKind; count: number }[];
  mine: ReactionKind | null;
};

/** A friend's reaction to one of your own visits. */
export type ReceivedReaction = {
  id: OpaqueId;
  kind: ReactionKind;
  user: Friend;
  check_in: { id: OpaqueId; shop: { id: OpaqueId; name: string; name_am: string }; coffee_day: string };
  reacted_at: Timestamp;
};
