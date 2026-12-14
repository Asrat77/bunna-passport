require "test_helper"

class Console::AuditEventsControllerTest < ActionDispatch::IntegrationTest
  setup { sign_in_as users(:two) }

  test "changing a trust level asks why and shows up in the log and on the person" do
    patch console_user_path(users(:one)), params: { user: { trust_level: "curator", reason: "Founding curator" } }

    event = AuditEvent.about(users(:one)).sole
    assert_equal users(:two), event.actor
    assert_equal "console", event.source
    assert_equal "Founding curator", event.reason

    get console_audit_events_path
    assert_response :success
    assert_select ".audit-table td .audit-action", text: "Trust level changed"
    assert_select ".audit-reason", text: "“Founding curator”"

    get console_user_path(users(:one))
    assert_select ".audit-table td .audit-action", text: "Trust level changed"
  end

  test "filters by kind and by who did it" do
    AuditEvent.record!("staff.signed_in", target: users(:two), actor: users(:two))
    users(:one).grant_trust!(:regular, by: users(:two))

    get console_audit_events_path(group: "user")
    assert_select ".audit-table tbody tr", count: 1

    get console_audit_events_path(actor_id: users(:one).id)
    assert_select ".audit-table", count: 0
  end

  test "editing a café records only what changed" do
    shop = shops(:bole)
    patch console_shop_path(shop), params: { shop: { name: shop.name, landmark: "Opposite Edna Mall", amenities: { wifi: "1", jebena_service: "1", outdoor_seating: "0" } } }

    event = AuditEvent.about(shop).sole
    assert_equal "shop.updated", event.action
    assert_equal [ "landmark" ], event.after.keys
  end

  test "is for moderators only" do
    sign_in_as users(:one)
    get console_audit_events_path

    assert_response :forbidden
  end
end
