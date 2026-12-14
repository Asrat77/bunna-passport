require "test_helper"

class Console::KitsControllerTest < ActionDispatch::IntegrationTest
  test "shows every admin kit component" do
    sign_in_as users(:two)
    get console_kit_path

    assert_response :success
    %w[ .ak-page-header .ak-kpi .ak-pill .ak-chips .ak-table .ak-pager .ak-confirm .ak-facts .ak-empty ].each do |selector|
      assert_select selector
    end
    assert_select ".ak-crumbs [aria-current=page]", text: "UI kit"
  end
end
