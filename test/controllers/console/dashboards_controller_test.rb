require "test_helper"

class Console::DashboardsControllerTest < ActionDispatch::IntegrationTest
  setup { sign_in_as users(:two) }

  test "lists café claims waiting beside the other queues" do
    ShopAccount.request!(shop: shops(:bole), user: users(:one), note: "I run it")

    get console_dashboard_path

    assert_response :success
    assert_select ".panel h2", text: "Café claims"
    assert_select ".record-list a", text: "@#{users(:one).handle} for #{shops(:bole).name}"
  end
end
