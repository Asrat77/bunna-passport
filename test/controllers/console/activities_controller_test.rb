require "test_helper"

class Console::ActivitiesControllerTest < ActionDispatch::IntegrationTest
  test "shows cups by day and the busiest cafés" do
    sign_in_as users(:two)
    CheckIn.record!(user: users(:one), shop: shops(:bole), idempotency_key: "activity",
      latitude: shops(:bole).latitude, longitude: shops(:bole).longitude, accuracy_meters: 10)

    get console_activity_path(window: 30)

    assert_response :success
    # One chart point per day in the window, oldest first.
    chart = css_select("[data-controller='admin-kit--chart']").first
    points = JSON.parse(chart["data-admin-kit--chart-points-value"])
    assert_equal 30, points.size
    assert_equal 1, points.last["values"].first
    assert_select ".ak-table a", text: /#{shops(:bole).name}/
    assert_select ".ak-barlist a", text: shops(:bole).name
    assert_select ".ak-segmented a[aria-current=true]", text: "30 days"
  end

  test "is for moderators only" do
    sign_in_as users(:one)

    get console_activity_path

    assert_response :forbidden
  end
end
