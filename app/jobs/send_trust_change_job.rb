# Tells someone in Telegram that their trust level moved, why, and what they
# can (or can no longer) do. Covers a moderator setting it by hand, visits
# earning (or no longer earning) a level, and an upheld report.
class SendTrustChangeJob < ApplicationJob
  queue_as :default

  retry_on Telegram::Bot::Error, attempts: 3, wait: :polynomially_longer
  discard_on ActiveJob::DeserializationError

  def perform(user, was:, cause: "staff", reason: nil)
    return unless Telegram::Bot.configured? && user.bot_chat?
    # Set back to where it was since this was queued: nothing to tell.
    return if user.trust_level == was.to_s

    Telegram::Bot.new.send_message(chat_id: user.telegram_user_id, **Telegram::Messages.trust_change(user, was: was, cause: cause, reason: reason))
  rescue Telegram::Bot::Forbidden
    user.stop_bot_chat!
  end
end
