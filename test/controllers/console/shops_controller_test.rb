require "test_helper"

class Console::ShopsControllerTest < ActionDispatch::IntegrationTest
  setup { sign_in_as users(:two) }

  test "searches the catalog in either script" do
    get console_shops_path(q: "ከተማ")

    assert_response :success
    assert_select "td .ak-person__name", text: shops(:piassa).name
    assert_select "td .ak-person__name", text: shops(:bole).name, count: 0
  end

  test "filters by area and by what's missing" do
    get console_shops_path(neighborhood_id: shops(:bole).neighborhood_id)
    assert_select "td .ak-person__name", text: shops(:bole).name
    assert_select "td .ak-person__name", text: shops(:piassa).name, count: 0

    shops(:piassa).update!(price_band: nil)
    get console_shops_path(missing: "price")
    assert_select "td .ak-person__name", text: shops(:piassa).name
    assert_select "td .ak-person__name", text: shops(:bole).name, count: 0
  end

  test "lists cafés with no hours or no price, and downloads them as a spreadsheet" do
    Shop::Hours.where(shop: shops(:bole)).delete_all
    shops(:piassa).update!(price_band: nil)

    get console_shops_path(missing: "hours_or_price")
    assert_select "td .ak-person__name", text: shops(:bole).name
    assert_select "td .ak-person__name", text: shops(:piassa).name

    get console_shops_path(missing: "hours_or_price", format: :csv)
    assert_response :success
    assert_equal "text/csv", response.media_type
    rows = CSV.parse(response.body, headers: true)
    assert_equal Shop::GapList::HEADERS, rows.headers
    bole = rows.find { |row| row["Name"] == shops(:bole).name }
    assert_includes bole["Missing"], "hours"
    assert_match %r{\Ahttps://www.google.com/maps/search/}, bole["Map"]
  end

  test "lists cafés whose hours need confirming" do
    shops(:bole).create_hours!(schedule: { "monday" => [ { "opens" => "07:00", "closes" => "20:00" } ] }, confirmed_by: users(:two), confirmed_at: 2.months.ago) unless shops(:bole).hours
    shops(:bole).hours.update!(confirmed_at: 2.months.ago)

    get console_shops_path(missing: "stale_hours", neighborhood_id: shops(:bole).neighborhood_id)
    assert_select "td .ak-person__name", text: shops(:bole).name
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
