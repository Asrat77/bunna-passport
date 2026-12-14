require "application_system_test_case"

class ModerationConsoleTest < ApplicationSystemTestCase
  setup do
    @contributor = create_user
    @contribution = Contribution.record!(
      user: @contributor,
      contributable: Shop::Submission.new(
        name: "Console Coffee",
        name_am: "የኮንሶል ቡና",
        neighborhood: neighborhoods(:bole),
        landmark: "Near the operations queue",
        latitude: 8.998,
        longitude: 38.792
      )
    )
    @report = Report.create!(
      user: users(:one),
      reportable: @contributor,
      reason: :spam,
      note: "Console review fixture"
    )
    @flagged = CheckIn.record!(
      user: @contributor,
      shop: shops(:bole),
      idempotency_key: "console-flag",
      latitude: shops(:bole).latitude,
      longitude: shops(:bole).longitude,
      accuracy_meters: 10,
      mock_location: true
    )
  end

  test "founder resolves the unified moderation queue" do
    sign_in

    assert_text "Overview"
    assert_text "New café: Console Coffee"
    assert_text @contributor.display_name
    assert_text "Spam: User"
    assert_text shops(:bole).name

    visit console_contribution_path(@contribution)
    assert_text "New café"
    assert_text "Near the operations queue"
    click_on "Approve"
    assert_text "Approved “Console Coffee”."
    assert @contribution.reload.approved?
    assert @contribution.shop_submission.created_shop.live?

    visit console_report_path(@report)
    assert_text "Spam"
    confirm "Uphold"
    assert_text "Report upheld."
    assert @report.reload.upheld?
    assert @contributor.reload.newcomer?

    visit console_check_in_path(@flagged)
    assert_text shops(:bole).name
    confirm "Clear as verified"
    assert_text "Check-in verified and counters applied."
    assert @flagged.reload.verified?
  end

  test "founder bulk creates and non-destructively merges shops" do
    sign_in
    visit new_console_shop_batch_path
    fill_in "shops_json", with: [
      {
        name: "Batch Coffee",
        name_am: "የጥቅል ቡና",
        neighborhood_id: neighborhoods(:bole).id,
        landmark: "Batch landmark",
        latitude: 8.997,
        longitude: 38.791
      }
    ].to_json
    click_on "Add these cafés"
    assert_text "1 shops created."

    loser = Shop.find_by!(name: "Batch Coffee")
    visit new_console_shop_merge_path(loser)
    select "#{shops(:bole).name} · #{shops(:bole).neighborhood.name}", from: "winner_id"
    click_on "Choose"
    # The chosen café is the first row; its dialog asks for the duplicate's name.
    first("input[name=confirm_word]", visible: :all).set(loser.name)
    within(first("form:has(input[name=confirm_word])", visible: :all)) do
      find(:button, "Merge", visible: :all, disabled: :all).click
    end

    assert_text "was merged into"
    assert loser.reload.merged?
    assert_equal shops(:bole), loser.merged_into
  end

  private
    # Decisions open a confirm dialog; submit its form.
    def confirm(label)
      find("dialog button[type=submit]", text: label, visible: :all).click
    end

    def sign_in
      visit new_session_path
      fill_in "email_address", with: users(:two).email_address
      fill_in "password", with: "password"
      click_on "Sign in"
      assert_text "Overview"
    end
end
