import { retrieveLaunchParams } from "@telegram-apps/sdk-react";
import { type LaunchSource, launchSourceFrom } from "@/lib/launchSource";
import { inTelegram } from "./sdk";

/** Where this launch came from, for analytics. Never carries the invite token itself. */
export function launchContext(): {
  in_telegram: boolean;
  platform: string;
  launch_source: LaunchSource;
  launch_tag: string | null;
} {
  let platform = "web";
  let startParam: string | undefined;
  if (inTelegram) {
    try {
      const params = retrieveLaunchParams();
      platform = String(params.tgWebAppPlatform ?? "unknown");
      startParam = params.tgWebAppStartParam;
    } catch {
      platform = "unknown";
    }
  }
  return { in_telegram: inTelegram, platform, ...launchSourceFrom(startParam, window.location.search) };
}
