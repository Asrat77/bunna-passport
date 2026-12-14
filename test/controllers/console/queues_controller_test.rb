require "test_helper"

# The moderation queues: counts, paging, and decisions that ask for a reason
# and put it in the audit log.
class Console::QueuesControllerTest < ActionDispatch::IntegrationTest
  setup do
    sign_in_as users(:two)
    @reporter = create_user
    @reported = create_user
    @reported.grant_trust!(:curator, by: users(:two), reason: "Founding curator")
  end

  test "flagged check-ins list oldest first with counts, and rejecting keeps the reason" do
    check_in = flagged_check_in("q-1")

    get console_check_ins_path
    assert_select ".ak-chip[aria-current=page]", text: /Flagged\s*1/
    assert_select ".ak-table__wide td a", text: shops(:bole).name

    post console_check_in_rejection_path(check_in), params: { preset: "Location was mocked." }
    assert check_in.reload.rejected?
    event = AuditEvent.about(check_in).sole
    assert_equal "check_in.rejected", event.action
    assert_equal "Location was mocked.", event.reason
  end

  test "a check-in page offers the decision in confirm dialogs" do
    get console_check_in_path(flagged_check_in("q-2"))

    assert_select "dialog form button[type=submit]", text: "Clear as verified"
    assert_select "dialog form button[type=submit]", text: "Reject"
  end

  test "upholding a report says what happens and records the trust drop with the reason" do
    report = Report.create!(user: @reporter, reportable: @reported, reason: :spam)

    get console_report_path(report)
    assert_select ".ak-confirm__body", text: /drops to newcomer, losing the level staff gave them/

    post console_report_upholding_path(report), params: { reason: "Posting ads in reviews" }
    assert @reported.reload.newcomer?
    event = AuditEvent.about(report).sole
    assert_equal({ "reported_user_id" => @reported.id, "trust_level" => "curator" }, event.before)
    assert_equal "Posting ads in reviews", event.reason
  end

  test "reversing a decision needs a reason" do
    report = Report.create!(user: @reporter, reportable: @reported, reason: :spam)
    report.dismiss!(by: users(:two))

    post console_report_reversal_path(report)
    assert report.reload.dismissed?

    post console_report_reversal_path(report), params: { reason: "Dismissed the wrong one" }
    assert report.reload.pending?
    assert_equal "Dismissed the wrong one", AuditEvent.about(report).newest_first.first.reason
  end

  test "reports page with counts" do
    Report.create!(user: @reporter, reportable: @reported, reason: :spam)

    get console_reports_path
    assert_select ".ak-chip[aria-current=page]", text: /Pending\s*1/
    assert_select ".ak-table__wide td a", text: /#{@reported.display_name}/
  end

  private
    def flagged_check_in(key)
      CheckIn.record!(user: @reported, shop: shops(:bole), idempotency_key: key,
        latitude: shops(:bole).latitude, longitude: shops(:bole).longitude, accuracy_meters: 10, mock_location: true)
    end
end
