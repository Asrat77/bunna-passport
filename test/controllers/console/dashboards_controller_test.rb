require "test_helper"

class Console::DashboardsControllerTest < ActionDispatch::IntegrationTest
  setup { sign_in_as users(:two) }

  test "lists café claims waiting beside the other queues" do
    ShopAccount.request!(shop: shops(:bole), user: users(:one), note: "I run it")

    get console_dashboard_path

    assert_response :success
    assert_select ".ak-card h2", text: /Owner claims · 1/
    assert_select ".ak-table td a", text: shops(:bole).name
    assert_select ".ak-nav__item[aria-current=page]", text: /Overview/
    assert_select ".ak-nav__item", text: /Owner claims\s*1/
  end

  test "shows what needs attention and the week's numbers against the week before" do
    Report.create!(user: users(:one), reportable: shops(:bole), reason: "spam")

    get console_dashboard_path

    assert_select ".ak-attention__chip--alert", text: /Reports\s*1 waiting/
    assert_select ".ak-kpi", count: 4
    assert_select ".ak-kpi .ak-label", text: "Cups"
    assert_select ".ak-kpi .ak-change"
    assert_select ".ak-chart[data-controller='admin-kit--chart'] table caption", text: "Check-ins per day"
  end

  test "is for moderators only" do
    sign_in_as users(:one)
    get console_dashboard_path

    assert_response :forbidden
  end
end
