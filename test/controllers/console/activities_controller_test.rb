require "test_helper"

class Console::ActivitiesControllerTest < ActionDispatch::IntegrationTest
  test "shows cups by day and the busiest cafés" do
    sign_in_as users(:two)
    CheckIn.record!(user: users(:one), shop: shops(:bole), idempotency_key: "activity",
      latitude: shops(:bole).latitude, longitude: shops(:bole).longitude, accuracy_meters: 10)

    get console_activity_path(window: 30)

    assert_response :success
    assert_select ".activity-table tbody tr", minimum: 30
    assert_select ".activity-table td a", text: shops(:bole).name
    assert_select ".shop-filters b", text: "Last 30 days"
  end

  test "is for moderators only" do
    sign_in_as users(:one)

    get console_activity_path

    assert_response :forbidden
  end
end
