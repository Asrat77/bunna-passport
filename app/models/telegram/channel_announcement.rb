# Tells everyone who can hear from the bot about the news channel, once.
# Run by bunna:telegram:announce_channel. People who blocked the bot are
# marked so nothing else tries to write to them.
class Telegram::ChannelAnnouncement
  # Telegram allows about 30 messages a second across chats; stay well under.
  PAUSE = 0.05

  Result = Struct.new(:sent, :blocked, :failed, :last_user_id)

  def self.recipients(from_id: nil)
    users = User.where.not(telegram_user_id: nil).where.not(telegram_chat_started_at: nil).order(:id)
    from_id ? users.where("id > ?", from_id) : users
  end

  def initialize(users, bot: Telegram::Bot.new, pause: PAUSE, log: nil)
    @users, @bot, @pause, @log = users, bot, pause, log
  end

  def deliver
    result = Result.new(0, 0, 0, nil)
    @users.find_each do |user|
      @bot.send_message(chat_id: user.telegram_user_id, **Telegram::Messages.channel_announcement(user))
      result.sent += 1
    rescue Telegram::Bot::Forbidden
      user.stop_bot_chat!
      result.blocked += 1
    rescue Telegram::Bot::Error => error
      result.failed += 1
      @log&.call("user #{user.id}: #{error.message}")
    ensure
      result.last_user_id = user.id
      sleep @pause if @pause.positive?
    end
    result
  end
end
