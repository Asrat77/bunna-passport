require "test_helper"

class AreaChallengeBadgeTest < ActiveSupport::TestCase
  setup do
    @starts = Time.zone.parse("2026-12-19")
    @ends = Time.zone.parse("2027-01-03")
    @badge = Badge.install_area_challenge!(
      slug: "bole-5", name: "Bole 5", description: "Any two Bole cafés.",
      neighborhood: neighborhoods(:bole), count: 2, starts_at: @starts, ends_at: @ends
    )
    @user = create_user
  end

  test "any cafés in the neighbourhood count, once each, inside the window" do
    visit(shops(:bole), at: @starts - 1.hour) # before it opened
    visit(shops(:piassa), at: @starts + 1.day) # another neighbourhood
    assert_equal 0, @badge.progress_for(@user)

    visit(shops(:bole), at: @starts + 1.day)
    visit(shops(:bole), at: @starts + 2.days) # same café again
    assert_equal 1, @badge.progress_for(@user)
    assert_not @badge.earned_by?(@user)

    visit(shops(:hidden), at: @starts + 3.days)
    assert_equal [ @badge ], Badge.evaluate_for(@user).map(&:badge) & [ @badge ]
  end

  test "progress stops at the goal" do
    @badge.update!(threshold: 1)
    visit(shops(:bole), at: @starts + 1.day)
    visit(shops(:hidden), at: @starts + 2.days)

    assert_equal 1, @badge.progress_for(@user)
  end

  test "keeps no café list, and running it again updates it" do
    assert_not @badge.update(shop_ids: [ shops(:bole).id ])

    assert_no_difference -> { Badge.count } do
      Badge.install_area_challenge!(slug: "bole-5", name: "Bole 5", description: "Five.", neighborhood: neighborhoods(:bole), count: 5, starts_at: @starts, ends_at: @ends)
    end
    assert_equal 5, @badge.reload.threshold
    assert @badge.area_challenge?
  end

  test "a list challenge installed over it drops the neighbourhood" do
    Badge.install_challenge!(slug: "bole-5", name: "Bole 5", description: "One café.", shops: [ shops(:bole) ], starts_at: @starts, ends_at: @ends)

    assert_not @badge.reload.area_challenge?
    assert_equal [ shops(:bole).id ], @badge.shop_ids
  end

  private
    def visit(shop, at:)
      CheckIn.create!(
        user: @user, shop: shop, idempotency_key: SecureRandom.uuid, occurred_at: at,
        latitude: shop.latitude, longitude: shop.longitude, accuracy_meters: 10, distance_meters: 0,
        status: :verified, verified_at: at
      )
    end
end
