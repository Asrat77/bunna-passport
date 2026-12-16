import { phPencilSimple } from "@/ui/icons";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { api } from "@/api/client";
import type { User } from "@/api/types";
import { useAuth } from "@/auth/AuthProvider";
import { useMyDoodle } from "@/data/me";
import { useProfile } from "@/data/queries";
import { Doodle } from "@/design/doodle/Doodle";
import { useI18n } from "@/i18n/context";
import { languageNames } from "@/i18n/strings";
import { analyticsEnabled, isAnalyticsOn, setAnalyticsOn } from "@/lib/analytics";
import { useNavigation } from "@/nav/Navigation";
import { BackControl } from "@/telegram/buttons";
import { writeFlag } from "@/telegram/storage";
import { inTelegram } from "@/telegram/sdk";
import { Icon } from "@/ui/Icon";
import { handleLine } from "../passport/Passport";
import { TOUR_SEEN } from "../tour/AppTour";
import "./profile.css";

/**
 * Profile, opened from your doodle on the Passport header: who you are, your
 * doodle, and every setting the Mini App has, kept together in one card.
 */
export function Profile() {
  const { t, language } = useI18n();
  const { back, push } = useNavigation();
  const { firstName } = useAuth();
  const { data: profile } = useProfile();
  const doodle = useMyDoodle();

  return (
    <main className="screen screen--glow profile">
      <BackControl onBack={back} label={t("common.back")} />
      <header className="profile__header">
        <Doodle
          seed={doodle.seed}
          traits={doodle.traits}
          mood={doodle.awake ? "awake" : "sleepy"}
          size={96}
          label={t(doodle.awake ? "doodle.mineAwake" : "doodle.mineSleepy")}
        />
        <h1 className="profile__name">{profile?.display_name ?? firstName ?? ""}</h1>
        {profile ? <span className="profile__handle">{handleLine(profile, t, language)}</span> : null}
        <button type="button" className="pill-button" onClick={() => push({ name: "studio" })}>
          <Icon path={phPencilSimple} size={16} />
          {t("passport.editDoodle")}
        </button>
        {profile ? (
          <button type="button" className="link-button" onClick={() => push({ name: "person", id: profile.id })}>
            {t("profile.viewPublic")}
          </button>
        ) : null}
      </header>

      <Settings profile={profile} />
    </main>
  );
}

/** Language, what friends can see of you, the bot's nudge, and signing out. */
function Settings({ profile }: { profile: User | undefined }) {
  const { t, language, setLanguage } = useI18n();
  const { signOut } = useAuth();
  const { switchTab } = useNavigation();
  const queryClient = useQueryClient();
  const [saving, setSaving] = useState(false);

  async function toggleSharing(change: { shares_cup_status: boolean } | { shares_visits: boolean } | { shares_highlights: boolean }) {
    setSaving(true);
    try {
      const { data } = await api.updateProfile(change);
      queryClient.setQueryData(["profile"], data);
      void queryClient.invalidateQueries({ queryKey: ["leaderboard"] });
      void queryClient.invalidateQueries({ queryKey: ["person"] });
    } finally {
      setSaving(false);
    }
  }

  async function toggleBot(change: { daily_nudges: boolean } | { friend_updates: boolean }) {
    setSaving(true);
    try {
      const { data } = await api.updateProfile(change);
      queryClient.setQueryData(["profile"], data);
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="card settings" aria-labelledby="settings-title">
      <h2 id="settings-title" className="eyebrow">
        {t("passport.settings")}
      </h2>
      <div className="settings__row">
        <span>{t("passport.language")}</span>
        <div className="segment" role="group" aria-label={t("passport.language")}>
          {(["en", "am"] as const).map((code) => (
            <button key={code} type="button" aria-pressed={language === code} onClick={() => setLanguage(code)} lang={code}>
              {languageNames[code]}
            </button>
          ))}
        </div>
      </div>
      {profile ? (
        <label className="settings__row settings__toggle">
          <span className="settings__text">
            {t("passport.shareCupStatus")}
            <span className="muted">{t("passport.shareCupStatusHint")}</span>
          </span>
          <input
            type="checkbox"
            role="switch"
            checked={profile.shares_cup_status}
            disabled={saving}
            onChange={(event) => void toggleSharing({ shares_cup_status: event.target.checked })}
          />
        </label>
      ) : null}
      {profile ? (
        <label className="settings__row settings__toggle">
          <span className="settings__text">
            {t("passport.shareVisits")}
            <span className="muted">{t("passport.shareVisitsHint")}</span>
          </span>
          <input
            type="checkbox"
            role="switch"
            checked={profile.shares_visits}
            disabled={saving}
            onChange={(event) => void toggleSharing({ shares_visits: event.target.checked })}
          />
        </label>
      ) : null}
      {profile ? (
        <label className="settings__row settings__toggle">
          <span className="settings__text">
            {t("passport.shareHighlights")}
            <span className="muted">{t("passport.shareHighlightsHint")}</span>
          </span>
          <input
            type="checkbox"
            role="switch"
            checked={profile.shares_highlights}
            disabled={saving}
            onChange={(event) => void toggleSharing({ shares_highlights: event.target.checked })}
          />
        </label>
      ) : null}
      {profile && inTelegram ? (
        <label className="settings__row settings__toggle">
          <span className="settings__text">
            {t("passport.dailyNudges")}
            <span className="muted">{t("passport.dailyNudgesHint")}</span>
          </span>
          <input
            type="checkbox"
            role="switch"
            checked={profile.daily_nudges}
            disabled={saving}
            onChange={(event) => void toggleBot({ daily_nudges: event.target.checked })}
          />
        </label>
      ) : null}
      {profile && inTelegram ? (
        <label className="settings__row settings__toggle">
          <span className="settings__text">
            {t("passport.friendUpdates")}
            <span className="muted">{t("passport.friendUpdatesHint")}</span>
          </span>
          <input
            type="checkbox"
            role="switch"
            checked={profile.friend_updates}
            disabled={saving}
            onChange={(event) => void toggleBot({ friend_updates: event.target.checked })}
          />
        </label>
      ) : null}
      <UsageDataRow />
      <div className="settings__row">
        <span className="settings__text">
          {t("tour.replayLabel")}
          <span className="muted">{t("tour.replayHint")}</span>
        </span>
        <button
          type="button"
          className="pill-button"
          onClick={() => void writeFlag(TOUR_SEEN, "0").then(() => switchTab("explore"))}
        >
          {t("tour.replay")}
        </button>
      </div>
      {inTelegram ? null : (
        <button type="button" className="link-button" onClick={() => void signOut()}>
          {t("profile.signOut")}
        </button>
      )}
    </section>
  );
}

/** The privacy notice for analytics, and the switch that turns it off. */
function UsageDataRow() {
  const { t } = useI18n();
  const [on, setOn] = useState<boolean | null>(null);

  useEffect(() => {
    let live = true;
    void isAnalyticsOn().then((value) => live && setOn(value));
    return () => {
      live = false;
    };
  }, []);

  if (!analyticsEnabled()) return null;
  return (
    <label className="settings__row settings__toggle">
      <span className="settings__text">
        {t("profile.usageData")}
        <span className="muted">{t("profile.usageDataHint")}</span>
      </span>
      <input
        type="checkbox"
        role="switch"
        checked={on ?? true}
        disabled={on === null}
        onChange={(event) => {
          const next = event.target.checked;
          setOn(next);
          void setAnalyticsOn(next);
        }}
      />
    </label>
  );
}
