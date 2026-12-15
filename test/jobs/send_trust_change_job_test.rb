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
    assert_match "Now you can:\n• Your edits to cafés go live straight away", message[:text]
    assert_match "• New cafés and photos you add go live straight away too.", message[:text]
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
    assert_match "• የሚያክሏቸው አዲስ ካፌዎች", text
    assert_no_match "ማስተካከያ አወያይ ሳይጠብቅ", text
    assert_match "አሁንም ወዲያውኑ ይታያል", text
    assert_match "እዚህ ይመልሱልን", text
  end

  test "a level earned from visits says so and lists what it unlocks" do
    person = telegram_user(telegram_chat_started_at: 1.day.ago)
    person.define_singleton_method(:earned_trust_level) { :regular }

    bot = with_fake_bot do
      perform_enqueued_jobs(only: SendTrustChangeJob) { person.evaluate_trust! }
    end

    text = bot.sent.sole[:text]
    assert_match "now <b>Regular</b>", text
    assert_match "You earned it with your verified visits", text
    assert_match "• Your edits to cafés go live straight away", text
    assert_no_match "New cafés and photos", text
  end

  test "losing an earned level lists what no longer applies and what still works" do
    person = telegram_user(telegram_chat_started_at: 1.day.ago, trust_level: :curator)

    bot = with_fake_bot do
      perform_enqueued_jobs(only: SendTrustChangeJob) { person.evaluate_trust! }
    end

    text = bot.sent.sole[:text]
    assert_match "from Curator to <b>Newcomer</b>", text
    assert_match "Some of your visits no longer count", text
    assert_match "These no longer apply to you:\n• Your edits to cafés go live straight away, without waiting for a moderator.\n• New cafés and photos", text
    assert_match "You can still check in, collect stamps", text
    assert_no_match "mistake", text
  end

  test "an upheld report says why the level dropped" do
    person = telegram_user(telegram_chat_started_at: 1.day.ago, trust_level: :regular)
    report = Report.create!(user: create_user, reportable: person, reason: "spam")

    bot = with_fake_bot do
      perform_enqueued_jobs(only: SendTrustChangeJob) { report.uphold!(by: @moderator, reason: "Internal note") }
    end

    text = bot.sent.sole[:text]
    assert_match "from Regular to <b>Newcomer</b>", text
    assert_match "A moderator upheld a report", text
    assert_no_match "Internal note", text
    assert_match "If you think this is a mistake, reply here.", text
  end

  test "nothing is queued when the level stays the same or nobody set it by hand" do
    person = telegram_user(telegram_chat_started_at: 1.day.ago, trust_level: :regular)

    assert_no_enqueued_jobs(only: SendTrustChangeJob) do
      person.grant_trust!(:regular, by: @moderator, reason: "Pinning it")
      person.grant_trust!(:curator)
      person.evaluate_trust!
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
