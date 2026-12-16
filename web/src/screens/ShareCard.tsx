import { phDownloadSimple } from "@/ui/icons";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { api, type ShareTarget } from "@/api/client";
import { useInvite } from "@/data/queries";
import { useI18n } from "@/i18n/context";
import { track } from "@/lib/analytics";
import { canShareStory, saveStoryCard, shareCardToChat, shareCardToStory } from "@/lib/share";
import { useNavigation } from "@/nav/Navigation";
import { BackControl, PrimaryAction } from "@/telegram/buttons";
import { hapticSuccess } from "@/telegram/haptics";
import { Headline } from "@/ui/Headline";
import { Icon } from "@/ui/Icon";
import "./sharecard.css";

/**
 * Previews the stamp's share card and sends it on: to a Telegram chat as a
 * photo, to a Telegram story, or saved to the phone for Instagram and TikTok.
 * The server draws the cards (app/models/share_card.rb).
 */
export function ShareCard({ target, shopName }: { target: ShareTarget; shopName: string }) {
  const { t, language } = useI18n();
  const { back } = useNavigation();
  const [hideDoodle, setHideDoodle] = useState(false);
  const caption = t("share.caption", { shop: shopName });
  // A chat message can carry more than a story: say what the app is and
  // that the button is also a friend request, for someone who's never heard of it.
  // The bot's @handle is there for when they close the Mini App and want it back.
  const invite = useInvite();
  const bot = invite.data?.bot;
  const message = [caption, t("share.inviteNote"), bot ? t("friends.inviteBot", { bot }) : null]
    .filter(Boolean)
    .join("\n\n");
  const cards = useQuery({
    queryKey: ["shareCards", target, !hideDoodle, message, language],
    queryFn: async () => (await api.createShareCards(target, { doodle: !hideDoodle, caption: message, language })).data,
    // Waits for the handle so the cards aren't drawn twice.
    enabled: !invite.isLoading,
    // A prepared Telegram message lasts a while; the image URLs don't change.
    staleTime: 10 * 60_000,
    retry: 1,
  });
  const card = cards.data;
  // A story is seen by people who've never heard of the app, so its caption
  // says which stamp this is and where to start their own.
  const storyCaption = card
    ? [
        t("share.storyCaption", { ordinal: ordinal(card.stamp_number, language) }),
        card.bot_url ? t("share.storyStart", { link: card.bot_url.replace(/^https:\/\//, "") }) : null,
      ]
        .filter(Boolean)
        .join(" ")
    : caption;
  const storyLink = card?.bot_url ? { url: card.bot_url, name: "Bunna Passport" } : undefined;
  const done = (target: "chat" | "story" | "save") => (shared: boolean) => {
    track("share_card_shared", { target, shared, doodle: !hideDoodle });
    if (shared) hapticSuccess();
  };

  return (
    <main className="screen share-card">
      <BackControl onBack={back} label={t("common.back")} />
      <Headline first={t("share.title")} second={t("share.titleB")} />

      <figure className="share-card__preview card">
        {card ? (
          <img src={card.post_url} alt={t("share.preview", { shop: shopName })} width={1080} height={1350} />
        ) : cards.isError ? (
          <figcaption className="share-card__failed">
            {t("share.failed")}{" "}
            <button type="button" className="link-button" onClick={() => void cards.refetch()}>
              {t("common.retry")}
            </button>
          </figcaption>
        ) : (
          <div className="skeleton share-card__skeleton" aria-busy="true" />
        )}
      </figure>

      <label className="share-card__toggle">
        <span className="share-card__toggle-text">
          {t("share.hideDoodle")}
          <span className="muted">{t("share.hideDoodleHint")}</span>
        </span>
        <input type="checkbox" role="switch" checked={hideDoodle} onChange={(event) => setHideDoodle(event.target.checked)} />
      </label>

      <div className="share-card__more">
        {canShareStory() ? (
          <button type="button" className="action action--secondary" disabled={!card} onClick={() => card && done("story")(shareCardToStory(card.story_url, storyCaption, storyLink))}>
            {t("share.toStory")}
          </button>
        ) : null}
        <button type="button" className="action action--secondary" disabled={!card} onClick={() => card && void saveStoryCard(card.story_url).then(done("save"))}>
          <Icon path={phDownloadSimple} size={20} />
          {t("share.save")}
        </button>
        <p className="share-card__hint muted">{t("share.saveHint")}</p>
        <p className="share-card__hint muted">{t("share.invites")}</p>
      </div>

      <PrimaryAction
        text={t("share.toChat")}
        disabled={!card}
        loading={cards.isFetching}
        onClick={() => {
          if (!card) return;
          void shareCardToChat(
            { postUrl: card.post_url, preparedMessageId: card.prepared_message_id, inviteUrl: card.invite_url },
            message,
          ).then(done("chat"));
        }}
      />
    </main>
  );
}

/** "3rd" in English, "3ኛ" in Amharic. */
function ordinal(n: number, language: string): string {
  if (language === "am") return `${n}ኛ`;
  const teen = n % 100 >= 11 && n % 100 <= 13;
  const suffix = teen ? "th" : ({ 1: "st", 2: "nd", 3: "rd" } as Record<number, string>)[n % 10] ?? "th";
  return `${n}${suffix}`;
}
