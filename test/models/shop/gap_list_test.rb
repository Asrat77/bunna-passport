require "test_helper"

class Shop::GapListTest < ActiveSupport::TestCase
  test "keeps a name that starts like a formula from running as one" do
    shop = shops(:bole)
    shop.name = "=HYPERLINK(1)"
    row = CSV.parse(Shop::GapList.new([ shop ]).to_csv, headers: true).first

    assert_equal "'=HYPERLINK(1)", row["Name"]
  end
end
