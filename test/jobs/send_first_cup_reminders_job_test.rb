require "test_helper"

class SendFirstCupRemindersJobTest < ActiveJob::TestCase
  ADDIS = ActiveSupport::TimeZone["Africa/Addis_Ababa"]

  test "the reminder is the next morning the café opens, never the same day" do
    shop = shops(:bole)
    # Thursday 2026-12-17, 07:30 Addis, at a café open only Thursdays and Saturdays.
    set_hours(shop, { "thursday" => [ { "opens" => "06:30", "closes" => "20:00" } ],
                      "saturday" => [ { "opens" => "09:15", "closes" => "20:00" } ] })

    at = User.first_cup_reminder_time(shop, now: ADDIS.local(2026, 12, 17, 7, 30))

    assert_equal ADDIS.local(2026, 12, 19, 9, 15), at
  end

  test "an early opener is reminded at 07:00, and unknown hours at 08:00" do
    early = shops(:bole)
    set_hours(early, Shop::Hours::DAYS.index_with { [ { "opens" => "05:00", "closes" => "20:00" } ] })

    assert_equal ADDIS.local(2026, 12, 18, 7, 0), User.first_cup_reminder_time(early, now: ADDIS.local(2026, 12, 17, 22))
    assert_equal ADDIS.local(2026, 12, 18, 8, 0), User.first_cup_reminder_time(shops(:piassa), now: ADDIS.local(2026, 12, 17, 22))
  end

  test "sends the reminder once, to people with a bot chat and no stamp, and counts it as the day's nudge" do
    due = telegram_user(telegram_chat_started_at: 1.day.ago)
    no_chat = telegram_user
    stamped = telegram_user(telegram_chat_started_at: 1.day.ago)
    [ due, no_chat, stamped ].each { |user| user.plan_first_cup!(shops(:piassa), now: ADDIS.local(2026, 12, 17, 9)) }
    stamped.update!(stamps_count: 1)

    bot = with_fake_bot do
      SendFirstCupRemindersJob.perform_now(now: ADDIS.local(2026, 12, 18, 7, 59))
      SendFirstCupRemindersJob.perform_now(now: ADDIS.local(2026, 12, 18, 8, 0))
      SendFirstCupRemindersJob.perform_now(now: ADDIS.local(2026, 12, 18, 8, 15))
    end

    message = bot.sent.sole
    assert_equal due.telegram_user_id, message[:chat_id]
    assert_match "Today's the day for your first cup", message[:text]
    assert_match "City Coffee", message[:text]
    button = message[:reply_markup][:inline_keyboard].dig(0, 0)
    assert_equal "https://bunna.example?shop=#{shops(:piassa).id}&src=bot-first-cup", button.dig(:web_app, :url)
    assert due.reload.first_cup_reminded_at
    assert_not User.nudgeable(ADDIS.local(2026, 12, 18, 15)).exists?(due.id)
  end

  test "says when the café opens, in the person's language" do
    set_hours(shops(:bole), Shop::Hours::DAYS.index_with { [ { "opens" => "07:30", "closes" => "20:00" } ] })
    user = telegram_user(telegram_chat_started_at: 1.day.ago, language: "am")
    user.plan_first_cup!(shops(:bole), now: ADDIS.local(2026, 12, 17, 9))

    text = Telegram::Messages.first_cup(user)[:text]

    assert_match "ቡና ቤት", text
    assert_match "07:30", text
  end

  test "drops a plan for a café that's no longer live" do
    user = telegram_user(telegram_chat_started_at: 1.day.ago)
    user.plan_first_cup!(shops(:piassa), now: ADDIS.local(2026, 12, 17, 9))
    shops(:piassa).update_column(:status, "closed")

    bot = with_fake_bot { SendFirstCupRemindersJob.perform_now(now: ADDIS.local(2026, 12, 18, 9)) }

    assert_empty bot.sent
    assert_nil user.reload.first_cup_shop_id
  end

  private
    def set_hours(shop, schedule)
      (shop.hours || shop.build_hours).update!(schedule: schedule, confirmed_by: users(:two), confirmed_at: 1.day.ago)
    end
end
