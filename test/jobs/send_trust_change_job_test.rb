require "test_helper"

class SendTrustChangeJobTest < ActiveJob::TestCase
  setup do
    @moderator = users(:two)
  end

  test "tells someone they were raised, with the moderator's reason" do
    person = telegram_user(telegram_chat_started_at: 1.day.ago)

    bot = with_fake_bot do
      perform_enqueued_jobs(only: SendTrustChangeJob) do
        person.grant_trust!(:curator, by: @moderator, reason: "Runs the Bole <meetups>")
      end
    end

    message = bot.sent.sole
    assert_equal person.telegram_user_id, message[:chat_id]
    assert_match "Your level on Bunna Passport is now <b>Curator</b>.", message[:text]
    assert_match "help review what others send in", message[:text]
    assert_match "Moderator's note: Runs the Bole &lt;meetups&gt;", message[:text]
    assert_no_match "mistake", message[:text]
    assert message[:reply_markup][:inline_keyboard].dig(0, 0, :web_app)
  end

  test "a lowered level says what it was and how to object, in their language" do
    person = telegram_user(telegram_chat_started_at: 1.day.ago, trust_level: :curator, language: "am")

    bot = with_fake_bot do
      perform_enqueued_jobs(only: SendTrustChangeJob) do
        person.grant_trust!(:regular, by: @moderator, reason: "Approved a fake café")
      end
    end

    text = bot.sent.sole[:text]
    assert_match "ከአዘጋጅ ወደ <b>ቋሚ</b>", text
    assert_match "Approved a fake café", text
    assert_match "እዚህ ይመልሱልን", text
  end

  test "nothing is queued when the level stays the same or nobody set it by hand" do
    person = telegram_user(telegram_chat_started_at: 1.day.ago, trust_level: :regular)

    assert_no_enqueued_jobs(only: SendTrustChangeJob) do
      person.grant_trust!(:regular, by: @moderator, reason: "Pinning it")
      person.grant_trust!(:curator)
    end
  end

  test "nothing is sent to someone who never started the bot, or whose level was set back" do
    quiet = telegram_user
    undone = telegram_user(telegram_chat_started_at: 1.day.ago)

    bot = with_fake_bot do
      quiet.grant_trust!(:regular, by: @moderator, reason: "Regular at Tomoca")
      undone.grant_trust!(:curator, by: @moderator, reason: "Oops")
      undone.grant_trust!(:newcomer, by: @moderator, reason: "Wrong person")
      perform_enqueued_jobs(only: SendTrustChangeJob)
    end

    assert_equal 1, bot.sent.size
    assert_match "Wrong person", bot.sent.sole[:text]
  end
end
