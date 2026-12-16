import { phCaretDown } from "@/ui/icons";
import { useMemo, useState } from "react";
import type { LeaderboardEntry, LeaderboardMetric, LeaderboardPeriod, OpaqueId, PersonalStats } from "@/api/types";
import { doodleSeedFor, doodleTraitsFor, useMyDoodle } from "@/data/me";
import { useOpenPerson } from "@/data/people";
import { useCatalog, useFriends, useLeaderboard, usePassport, usePersonalStats, useProfile } from "@/data/queries";
import { Doodle } from "@/design/doodle/Doodle";
import { Sheet } from "@/design/paper/Sheet";
import { useI18n } from "@/i18n/context";
import { Headline } from "@/ui/Headline";
import { Icon } from "@/ui/Icon";
import "./boards.css";

const SHOWN_BELOW_PODIUM = 7;

/** The server keeps each city and neighbourhood board to its top 100. */
const BOARD_SIZE = 100;

/** The two periods the app shows: this week's race, and everyone's total. */
type BoardPeriod = Extract<LeaderboardPeriod, "week" | "all_time">;

/**
 * The boards (DESIGN.md §6.5), the first section of Stats: this week or all
 * time, for your neighbourhood, all Addis, or just you and your friends. Handles
 * only, never real names. A doodle is awake when that person has had a cup
 * today, unless they've chosen to keep it to themselves.
 */
export function BoardsSection() {
  const { t, language } = useI18n();
  const openPerson = useOpenPerson();
  const { data: profile } = useProfile();
  const { data: passport } = usePassport();
  const catalog = useCatalog();
  const mine = useMyDoodle();
  const { data: friends } = useFriends();
  const hasFriends = (friends?.length ?? 0) > 0;
  const [scope, setScope] = useState<"neighborhood" | "city" | "friends">("neighborhood");
  const [metric, setMetric] = useState<LeaderboardMetric>("cups");
  const [period, setPeriod] = useState<BoardPeriod>("week");
  const weekly = period === "week";

  // Your board is your home neighbourhood, else wherever you last got a stamp.
  const neighborhood = useMemo(() => {
    const shops = catalog.data ?? [];
    const home = profile?.home_neighborhood_id;
    const fromHome = home ? shops.find((s) => s.neighborhood.id === home)?.neighborhood : undefined;
    const newest = passport?.stamps[0]?.shop.id;
    return fromHome ?? shops.find((s) => s.id === newest)?.neighborhood;
  }, [catalog.data, profile, passport]);

  const effectiveScope =
    scope === "friends" && hasFriends ? "friends" : scope === "neighborhood" && neighborhood ? "neighborhood" : "city";
  const board = useLeaderboard({ scope: effectiveScope, neighborhoodId: neighborhood?.id, period, metric });
  const entries = board.data ?? [];
  const place =
    effectiveScope === "friends"
      ? t("boards.friendsPlace")
      : effectiveScope === "neighborhood" && neighborhood
        ? language === "am"
          ? neighborhood.name_am
          : neighborhood.name
        : t("boards.city");
  const me = profile ? entries.find((entry) => entry.user.id === profile.id) : undefined;
  // A full board you're not on means you're below its cut, not off it. Your
  // all-time cups rank across Addis is known exactly from your own stats.
  const { data: stats } = usePersonalStats();
  const belowCut =
    !me && effectiveScope !== "friends" && entries.length >= BOARD_SIZE && hasValueOn(stats, { weekly, metric, neighborhoodId: effectiveScope === "neighborhood" ? neighborhood?.id : undefined });
  const exact =
    belowCut && !weekly && effectiveScope === "city" && metric === "cups" && stats?.city_rank
      ? { rank: stats.city_rank.rank, value: stats.totals.cups }
      : null;
  const top = entries.slice(0, 3);
  const podium = [top[1], top[0], top[2]].filter(Boolean) as LeaderboardEntry[];
  const rest = entries.slice(3, 3 + SHOWN_BELOW_PODIUM);
  // The board's place in Amharic, faint behind its rows, as on a passport page.
  const watermark = effectiveScope === "neighborhood" && neighborhood ? neighborhood.name_am : effectiveScope === "city" ? "አዲስ አበባ" : undefined;
  const value = (entry: LeaderboardEntry) =>
    t(metric === "cups" ? "boards.cupsCount" : "boards.cafesCount", { count: entry.value });

  return (
    <>
      <Headline first={t(weekly ? "boards.thisWeekIn" : "boards.allTimeIn")} second={t("boards.place", { place })} size={32} />

      <div className="segment segment--raised boards__period" role="group" aria-label={t("boards.period")}>
        {(["week", "all_time"] as const).map((key) => (
          <button key={key} type="button" aria-pressed={period === key} onClick={() => setPeriod(key)}>
            {t(key === "week" ? "boards.periodWeek" : "boards.periodAllTime")}
          </button>
        ))}
      </div>

      <div className="boards__controls">
        <div className="segment segment--raised" role="group" aria-label={t("boards.scope")}>
          {neighborhood ? (
            <button type="button" aria-pressed={effectiveScope === "neighborhood"} onClick={() => setScope("neighborhood")}>
              {language === "am" ? neighborhood.name_am : neighborhood.name}
            </button>
          ) : null}
          <button type="button" aria-pressed={effectiveScope === "city"} onClick={() => setScope("city")}>
            {t("boards.allAddis")}
          </button>
          {hasFriends ? (
            <button type="button" aria-pressed={effectiveScope === "friends"} onClick={() => setScope("friends")}>
              {t("boards.friends")}
            </button>
          ) : null}
        </div>
        <label className="select-pill">
          <span className="visually-hidden">{t("boards.metric")}</span>
          <select value={metric} onChange={(event) => setMetric(event.target.value as LeaderboardMetric)}>
            <option value="cups">{t("boards.cups")}</option>
            <option value="shops">{t("boards.cafes")}</option>
          </select>
          <Icon path={phCaretDown} size={16} />
        </label>
      </div>

      {board.isPending ? (
        <div className="skeleton" style={{ height: 220 }} />
      ) : entries.length === 0 ? (
        <p className="notice">{t(weekly ? "boards.empty" : "boards.emptyAllTime")}</p>
      ) : (
        <>
          <ol className="podium" aria-label={t("boards.topThree")}>
            {podium.map((entry) => {
              const first = entry.rank === 1;
              return (
                <li key={entry.user.id} className={first ? "podium__place podium__place--first" : "podium__place"} value={entry.rank}>
                  <button type="button" className="podium__open" onClick={() => openPerson(entry.user)}>
                    <EntryDoodle entry={entry} size={first ? 66 : 56} />
                    <span className="podium__handle">@{entry.user.handle}</span>
                  </button>
                  <span className="podium__value mono">{value(entry)}</span>
                  <div className={`podium__block podium__block--${entry.rank}`}>
                    <span className="mono">{entry.rank}</span>
                  </div>
                </li>
              );
            })}
          </ol>

          {rest.length > 0 ? (
            <Sheet as="div" className="sheet--slip board-ledger" seed={`board:${effectiveScope}:${period}`} height={360} bands={[0.22, 0.72]} watermark={watermark}>
              <ol className="board-rows" aria-label={t("boards.rest")}>
                {rest.map((entry) => (
                  <li key={entry.user.id} className="board-row" value={entry.rank}>
                    <span className="board-row__rank mono">{entry.rank}</span>
                    <button type="button" className="board-row__open" onClick={() => openPerson(entry.user)}>
                      <EntryDoodle entry={entry} size={36} />
                      <span className="board-row__who">
                        <span className="board-row__handle">@{entry.user.handle}</span>
                        <span className="board-row__note">{cupNote(entry, t)}</span>
                      </span>
                    </button>
                    <span className="board-row__value mono">{entry.value}</span>
                  </li>
                ))}
              </ol>
            </Sheet>
          ) : null}
        </>
      )}

      {profile ? (
        <Sheet as="div" className="sheet--slip board-me" seed={`board-me:${profile.id}`} height={80} bands={[0.55]}>
          <span className="board-me__rank mono">{me ? `#${me.rank}` : exact ? `#${exact.rank}` : belowCut ? `${BOARD_SIZE}+` : "–"}</span>
          <Doodle seed={mine.seed} traits={mine.traits} mood={mine.awake ? "awake" : "sleepy"} size={38} label={t(mine.awake ? "doodle.mineAwake" : "doodle.mineSleepy")} />
          <span className="board-row__who">
            <span className="board-row__handle">{t("boards.you")}</span>
            <span className="board-row__note">{me || exact
                ? t(weekly ? "boards.yourRank" : "boards.yourRankAllTime", { rank: (me ?? exact)!.rank })
                : belowCut
                  ? t("boards.belowCut", { count: BOARD_SIZE })
                  : t(weekly ? "boards.unranked" : "boards.unrankedAllTime")}</span>
          </span>
          <span className="board-row__value mono">{me?.value ?? exact?.value ?? (belowCut ? "" : 0)}</span>
        </Sheet>
      ) : null}

      <p className="boards__footnote">{t("boards.footnote")}</p>
    </>
  );
}

function cupNote(entry: LeaderboardEntry, t: ReturnType<typeof useI18n>["t"]): string {
  if (entry.user.had_cup_today === null) return t("boards.private");
  return entry.user.had_cup_today ? t("boards.hadCup") : t("boards.noCupYet");
}

function EntryDoodle({ entry, size }: { entry: LeaderboardEntry; size: number }) {
  const { t } = useI18n();
  const handle = `@${entry.user.handle}`;
  const awake = entry.user.had_cup_today === true;
  const label =
    entry.user.had_cup_today === null
      ? t("doodle.other", { handle })
      : t(awake ? "doodle.otherAwake" : "doodle.otherSleepy", { handle });
  return <Doodle seed={doodleSeedFor(entry.user)} traits={doodleTraitsFor(entry.user)} mood={awake ? "awake" : "sleepy"} size={size} label={label} />;
}

/**
 * Whether your own stats show you have anything on this board, so a full
 * board you're missing from means you're below its cut, not that you have
 * nothing yet. Weekly boards start Monday 00:00 UTC, like the server's.
 */
export function hasValueOn(
  stats: PersonalStats | undefined,
  board: { weekly: boolean; metric: LeaderboardMetric; neighborhoodId?: OpaqueId },
  now = new Date(),
): boolean {
  if (!stats) return false;
  if (board.weekly) {
    if (!stats.last_cup_at) return false;
    const monday = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - ((now.getUTCDay() + 6) % 7)));
    if (new Date(stats.last_cup_at) < monday) return false;
  } else if ((board.metric === "cups" ? stats.totals.cups : stats.totals.cafes) === 0) {
    return false;
  }
  return board.neighborhoodId ? stats.top_areas.some((area) => area.id === board.neighborhoodId) : true;
}
