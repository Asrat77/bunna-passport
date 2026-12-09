require "test_helper"

class Console::ShopsControllerTest < ActionDispatch::IntegrationTest
  setup { sign_in_as users(:two) }

  test "searches the catalog in either script" do
    get console_shops_path(q: "ከተማ")

    assert_response :success
    assert_select "td a", text: shops(:piassa).name
    assert_select "td a", text: shops(:bole).name, count: 0
  end

  test "filters by area and by what's missing" do
    get console_shops_path(neighborhood_id: shops(:bole).neighborhood_id)
    assert_select "td a", text: shops(:bole).name
    assert_select "td a", text: shops(:piassa).name, count: 0

    shops(:piassa).update!(price_band: nil)
    get console_shops_path(missing: "price")
    assert_select "td a", text: shops(:piassa).name
    assert_select "td a", text: shops(:bole).name, count: 0
  end

  test "applies a bulk edit to the ticked cafés and returns to the same filter" do
    post console_shop_bulk_edits_path, params: {
      shop_bulk_edit: { shop_ids: [ shops(:bole).id, shops(:piassa).id ], price_band: "splurge" },
      filters: { q: "coffee" }
    }

    assert_redirected_to console_shops_path(q: "coffee")
    assert_equal %w[ splurge splurge ], [ shops(:bole), shops(:piassa) ].map { |shop| shop.reload.price_band }
  end

  test "says what was wrong with a bulk edit" do
    post console_shop_bulk_edits_path, params: { shop_bulk_edit: { price_band: "budget" } }

    assert_redirected_to console_shops_path
    assert_match(/tick at least one café/, flash[:alert])
  end

  test "is for moderators only" do
    sign_in_as users(:one)
    post console_shop_bulk_edits_path, params: { shop_bulk_edit: { shop_ids: [ shops(:bole).id ], status: "hidden" } }

    assert_response :forbidden
    assert shops(:bole).reload.live?
  end
end
