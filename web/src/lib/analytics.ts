import type { PostHog } from "posthog-js";
import type { User } from "@/api/types";
import { readFlag, writeFlag } from "@/telegram/storage";
import { addressBarUrl, cleanUrlProperties } from "./cleanUrl";

/**
 * Product analytics through PostHog. Off unless VITE_POSTHOG_KEY is set, and
 * then posthog-js loads in its own chunk, so a build without a key ships none
 * of it. Named events below plus autocapture, heatmaps, errors and session
 * replay (inputs masked), as the Profile privacy notice says. Named events
 * never carry coordinates, notes, emails or Telegram names. Anyone can turn
 * it all off with "Share usage data" in Profile.
 */
const KEY: string | undefined = import.meta.env.VITE_POSTHOG_KEY || undefined;
const HOST: string = import.meta.env.VITE_POSTHOG_HOST || "https://eu.i.posthog.com";

export type AnalyticsEvent =
  | "app_opened"
  | "signed_in"
  | "screen_viewed"
  | "location_granted"
  | "location_failed"
  | "location_needs_phone"
  | "check_in_submitted"
  | "check_in_succeeded"
  | "check_in_rejected"
  | "check_in_failed"
  | "stamp_earned"
  | "share_card_shared"
  | "invite_accepted"
  | "review_saved"
  | "friend_reacted"
  | "cafe_contributed"
  | "tour_finished"
  | "first_cup_planned"
  | "first_cup_dropped";

type Properties = Record<string, string | number | boolean | null | undefined>;

let client: PostHog | null = null;
let loading: Promise<PostHog | null> | null = null;
// Calls made before posthog-js arrives, replayed once it has.
const queue: Array<(posthog: PostHog) => void> = [];

export const analyticsEnabled = (): boolean => Boolean(KEY);

/** "1" once someone turns off "Share usage data" in Profile; synced by Telegram. */
export const ANALYTICS_OFF = "analytics_off";

let optedOut = false;
let launchProperties: Properties = {};
// How this launch began (launch_source, launch_tag), kept as the person's
// first-touch source when they sign in.
let launchSource: Properties = {};

/**
 * How long after the page's load event posthog-js waits before it downloads.
 * It is as big as the app itself (about 120 kB gzipped, plus the replay and
 * web vitals scripts it fetches next), and on a slow Addis connection that
 * download ran alongside the app's own first load and slowed it by seconds.
 * Calls made meanwhile wait in the queue with their own timestamps, and web
 * vitals are read from the browser's buffered entries, so nothing is lost.
 */
const AFTER_LOAD_MS = 3000;

function quietMoment(): Promise<void> {
  return new Promise((resolve) => {
    const idle = () => {
      if (typeof window.requestIdleCallback === "function") window.requestIdleCallback(() => resolve(), { timeout: 2000 });
      else resolve();
    };
    const later = () => window.setTimeout(idle, AFTER_LOAD_MS);
    if (document.readyState === "complete") later();
    else window.addEventListener("load", later, { once: true });
  });
}

let starts = 0;

export function initAnalytics(context: Properties = {}, launch: Properties = launchSource, wait = true): void {
  if (!KEY || loading) return;
  launchProperties = context;
  launchSource = launch;
  // A later start (the Profile switch turned back on) replaces one still waiting.
  const run = ++starts;
  loading = readFlag(ANALYTICS_OFF)
    .then(async (off) => {
      if (off === "1") {
        optedOut = true;
        queue.length = 0;
        return null;
      }
      if (wait) await quietMoment();
      if (optedOut || run !== starts) return null;
      const { default: posthog } = await import("posthog-js");
      // Telegram's signed launch data (id, name, username, the sign-in hash)
      // rides in the URL. Take it out before PostHog or a replay sees it.
      const bare = addressBarUrl(window.location.href);
      if (bare !== window.location.href) window.history.replaceState(window.history.state, "", bare);
      posthog.init(KEY, {
        api_host: HOST,
        before_send: (event) => {
          if (event) cleanUrlProperties(event.properties, event.$set, event.$set_once);
          return event;
        },
        person_profiles: "identified_only",
        // The app is one URL with an in-memory screen stack, so screens are
        // reported as screen_viewed instead of pageviews.
        capture_pageview: false,
        capture_pageleave: false,
        // Usage data as the Profile notice describes it: taps, heatmaps, dead
        // clicks, web vitals, errors and session replay. Whatever anyone types
        // is masked in replays.
        autocapture: true,
        capture_heatmaps: true,
        capture_dead_clicks: true,
        capture_performance: { web_vitals: true, network_timing: false },
        capture_exceptions: true,
        session_recording: { maskAllInputs: true },
        // Nothing that pops up in front of people.
        disable_surveys: true,
        disable_product_tours: true,
        disable_conversations: true,
        disable_web_experiments: true,
        advanced_disable_feature_flags: true,
        // Telegram's webview may drop cookies between launches.
        persistence: "localStorage+cookie",
      });
      posthog.register({ app: "miniapp", ...context });
      client = posthog;
      for (const call of queue.splice(0)) call(posthog);
      return posthog;
    })
    .catch(() => null);
}

export async function isAnalyticsOn(): Promise<boolean> {
  return (await readFlag(ANALYTICS_OFF)) !== "1";
}

/** The Profile switch. Turning it on starts analytics without a relaunch. */
export async function setAnalyticsOn(on: boolean): Promise<void> {
  await writeFlag(ANALYTICS_OFF, on ? "0" : "1");
  optedOut = !on;
  if (on) {
    if (client) client.opt_in_capturing();
    else {
      loading = null;
      initAnalytics(launchProperties, launchSource, false);
    }
  } else {
    queue.length = 0;
    if (client) {
      client.stopSessionRecording();
      client.opt_out_capturing();
    }
  }
}

function withClient(call: (posthog: PostHog) => void): void {
  if (!KEY || optedOut) return;
  if (client) call(client);
  else if (queue.length < 100) queue.push(call);
}

export function track(event: AnalyticsEvent, properties?: Properties): void {
  // Stamped now, so an event queued while posthog-js loads keeps its real time.
  const timestamp = new Date();
  withClient((posthog) => posthog.capture(event, properties, { timestamp }));
}

/**
 * Ties events to the Bunna user id. The Bunna display name and handle go on
 * the profile so people are recognisable in PostHog; emails and Telegram
 * launch data never do.
 */
export function identifyUser(user: User): void {
  withClient((posthog) =>
    posthog.identify(
      String(user.id),
      {
        name: user.display_name,
        handle: user.handle,
        trust_level: user.trust_level,
        stamps_count: user.stamps_count,
        verified_check_ins_count: user.verified_check_ins_count,
        has_home_neighborhood: user.home_neighborhood_id !== null,
        language: user.language,
      },
      {
        // When the account was made and what brought them in, so launch
        // gates and signups by source count real signups, not first opens.
        joined_at: user.joined_at,
        signup_source: user.signup_source ?? "direct",
        first_launch_source: launchSource.launch_source,
        first_launch_tag: launchSource.launch_tag,
      },
    ),
  );
}

export function resetAnalytics(): void {
  withClient((posthog) => posthog.reset());
}
