# Tells someone in Telegram that a moderator moved their trust level in the
# console, and why. Levels that change on their own (visits, upheld reports)
# send nothing.
class SendTrustChangeJob < ApplicationJob
  queue_as :default

  retry_on Telegram::Bot::Error, attempts: 3, wait: :polynomially_longer
  discard_on ActiveJob::DeserializationError

  def perform(user, was:, reason: nil)
    return unless Telegram::Bot.configured? && user.bot_chat?
    # Set back to where it was since this was queued: nothing to tell.
    return if user.trust_level == was.to_s

    Telegram::Bot.new.send_message(chat_id: user.telegram_user_id, **Telegram::Messages.trust_change(user, was: was, reason: reason))
  rescue Telegram::Bot::Forbidden
    user.stop_bot_chat!
  end
end
