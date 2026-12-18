# The morning reminder for people who picked a café for their first cup
# (User::FirstCup). Runs every 15 minutes; each person gets it once, at the
# time worked out when they made the plan.
class SendFirstCupRemindersJob < ApplicationJob
  queue_as :default

  def perform(now: Time.current)
    return unless Telegram::Bot.configured?

    User.first_cup_due(now).includes(first_cup_shop: :hours).find_each do |user|
      remind(user, now)
    end
  end

  private
    def remind(user, now)
      # A café that closed or merged since the plan isn't worth a trip.
      unless user.first_cup_shop.live?
        user.plan_first_cup!(nil)
        return
      end

      Telegram::Bot.new.send_message(chat_id: user.telegram_user_id, **Telegram::Messages.first_cup(user))
      # Counts as today's nudge, so the afternoon one doesn't repeat it.
      user.update!(first_cup_reminded_at: now, last_nudged_at: now)
    rescue Telegram::Bot::Forbidden
      user.stop_bot_chat!
    rescue Telegram::Bot::Error => error
      Rails.logger.warn("first cup reminder for user #{user.id} failed: #{error.message}")
    end
end
