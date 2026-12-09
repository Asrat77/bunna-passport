require "test_helper"

class Shop::BulkEditTest < ActiveSupport::TestCase
  test "sets a price band, status and amenity on every ticked café and keeps the rest" do
    edit = Shop::BulkEdit.new(
      shop_ids: [ shops(:bole).id, shops(:piassa).id ],
      price_band: "premium", status: "", amenities: { "wifi" => "off", "parking" => "", "bogus" => "on" },
      editor: users(:two)
    )

    assert_equal 2, edit.apply!
    [ shops(:bole), shops(:piassa) ].each(&:reload).each do |shop|
      assert_equal "premium", shop.price_band
      assert shop.live?
      assert_equal false, shop.amenities["wifi"]
      assert_not shop.amenities.key?("bogus")
    end
    assert_equal true, shops(:bole).amenities["jebena_service"]
  end

  test "clears a price band" do
    assert Shop::BulkEdit.new(shop_ids: [ shops(:bole).id ], price_band: "none", editor: users(:two)).apply!
    assert_nil shops(:bole).reload.price_band
  end

  test "replaces the week's hours on the ticked days, confirmed by the editor" do
    edit = Shop::BulkEdit.new(shop_ids: [ shops(:piassa).id ], opens: "07:00", closes: "20:00", days: %w[ monday saturday ], editor: users(:two))

    assert edit.apply!
    hours = shops(:piassa).reload.hours
    assert_equal %w[ monday saturday ], hours.schedule.keys
    assert_equal [ { "opens" => "07:00", "closes" => "20:00" } ], hours.schedule["monday"]
    assert_equal users(:two), hours.confirmed_by
  end

  test "means every day when no day is ticked" do
    assert Shop::BulkEdit.new(shop_ids: [ shops(:piassa).id ], opens: "07:00", closes: "20:00", editor: users(:two)).apply!
    assert_equal Shop::Hours::DAYS, shops(:piassa).reload.hours.schedule.keys
  end

  test "refuses no cafés, no change, half the hours or an unknown band" do
    assert_not Shop::BulkEdit.new(shop_ids: [], price_band: "budget").valid?
    assert_not Shop::BulkEdit.new(shop_ids: [ shops(:bole).id ]).valid?
    assert_not Shop::BulkEdit.new(shop_ids: [ shops(:bole).id ], opens: "07:00").valid?
    assert_not Shop::BulkEdit.new(shop_ids: [ shops(:bole).id ], price_band: "free").valid?
    assert_not Shop::BulkEdit.new(shop_ids: [ shops(:bole).id ], status: "merged").valid?
  end

  test "changes nothing when one café can't take the change" do
    edit = Shop::BulkEdit.new(shop_ids: [ shops(:bole).id, shops(:piassa).id ], price_band: "budget", opens: "7am", closes: "20:00", editor: users(:two))

    assert_not edit.apply!
    assert_equal "standard", shops(:bole).reload.price_band
    assert_match(/schedule/i, edit.errors.full_messages.to_sentence)
  end
end
