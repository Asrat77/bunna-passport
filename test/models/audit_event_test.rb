require "test_helper"

class AuditEventTest < ActiveSupport::TestCase
  test "records who did what, with the current request's context" do
    Current.source = "console"
    Current.request_id = "req-1"
    event = AuditEvent.record!("user.trust_changed", target: users(:one), actor: users(:two),
      before: { trust_level: "newcomer" }, after: { trust_level: "curator" }, reason: "  Founding curator ")

    assert_equal users(:two), event.actor
    assert_equal users(:one), event.target
    assert_equal "First Drinker (@first_drinker)", event.target_label
    assert_equal "Founding curator", event.reason
    assert_equal "console", event.source
    assert_equal "req-1", event.request_id
    assert_equal [ [ "trust_level", "newcomer", "curator" ] ], event.changed_values
  ensure
    Current.reset
  end

  test "can't be changed or deleted" do
    event = AuditEvent.record!("staff.signed_in", actor: users(:two))

    assert_raises(AdminKit::Audited::Immutable) { event.update!(action: "staff.signed_out") }
    assert_raises(AdminKit::Audited::Immutable) { event.destroy! }
  end

  test "a moderator setting a trust level is recorded with the reason" do
    users(:one).grant_trust!(:curator, by: users(:two), reason: "Runs the Bole meetups")

    event = AuditEvent.about(users(:one)).sole
    assert_equal "user.trust_changed", event.action
    assert_equal({ "trust_level" => "newcomer" }, event.before)
    assert_equal({ "trust_level" => "curator" }, event.after)
    assert_equal "Runs the Bole meetups", event.reason
  end

  test "diff keeps only what a save changed" do
    shop = shops(:bole)
    shop.update!(landmark: "Next to the new bank")

    before, after = AuditEvent.diff(shop.saved_changes)
    assert_equal [ "landmark" ], after.keys
    assert_equal "Next to the new bank", after["landmark"]
    refute_equal before["landmark"], after["landmark"]
  end
end
