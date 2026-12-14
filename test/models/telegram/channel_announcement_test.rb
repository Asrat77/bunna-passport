require "test_helper"

class Telegram::ChannelAnnouncementTest < ActiveSupport::TestCase
  test "reaches people who started the bot, in their language, with a channel button" do
    english = telegram_user(telegram_chat_started_at: 1.day.ago)
    amharic = telegram_user(telegram_chat_started_at: 1.day.ago, language: "am")
    telegram_user(telegram_chat_started_at: nil)
    bot = FakeTelegramBot.new

    result = Telegram::ChannelAnnouncement.new(Telegram::ChannelAnnouncement.recipients, bot: bot, pause: 0).deliver

    assert_equal 2, result.sent
    assert_equal [ english.telegram_user_id, amharic.telegram_user_id ], bot.sent.map { |message| message[:chat_id] }
    assert_match "here's our channel: @bunnapasschannel", bot.sent.first[:text]
    assert_match "ቻናላችን ይኸው፦ @bunnapasschannel", bot.sent.second[:text]
    assert_equal "https://t.me/bunnapasschannel", bot.sent.first[:reply_markup][:inline_keyboard].dig(0, 0, :url)
  end

  test "someone who blocked the bot is marked and the rest still go out" do
    blocked = telegram_user(telegram_chat_started_at: 1.day.ago)
    bot = FakeTelegramBot.new(fail_with: Telegram::Bot::Forbidden.new("blocked"))

    result = Telegram::ChannelAnnouncement.new(Telegram::ChannelAnnouncement.recipients, bot: bot, pause: 0).deliver

    assert_equal 1, result.blocked
    assert_not blocked.reload.bot_chat?
  end

  test "resumes after a user id" do
    first = telegram_user(telegram_chat_started_at: 1.day.ago)
    second = telegram_user(telegram_chat_started_at: 1.day.ago)

    assert_equal [ second ], Telegram::ChannelAnnouncement.recipients(from_id: first.id).to_a
  end
end
