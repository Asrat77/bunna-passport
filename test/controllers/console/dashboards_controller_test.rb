require "test_helper"

class Console::DashboardsControllerTest < ActionDispatch::IntegrationTest
  setup { sign_in_as users(:two) }

  test "lists café claims waiting beside the other queues" do
    ShopAccount.request!(shop: shops(:bole), user: users(:one), note: "I run it")

    get console_dashboard_path

    assert_response :success
    assert_select ".ak-card h2", text: "Owner claims"
    assert_select ".ak-table td a", text: shops(:bole).name
    assert_select ".ak-nav__item[aria-current=page]", text: /Overview/
    assert_select ".ak-nav__item", text: /Owner claims\s*1/
  end

  test "is for moderators only" do
    sign_in_as users(:one)
    get console_dashboard_path

    assert_response :forbidden
  end
end
