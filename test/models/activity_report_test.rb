require "test_helper"

class ActivityReportTest < ActiveSupport::TestCase
  setup { CheckIn.delete_all; Stamp.delete_all; Shop::Scan.delete_all }

  test "counts cups, people, stamps, sign-ups and scans by Addis day" do
    noon = Time.find_zone(ActivityReport::ZONE).local(2026, 12, 9, 12)
    person = create_user
    friend = create_user
    travel_to(noon - 1.day) { visit(person, "yesterday") }
    travel_to noon do
      visit(person, "today")
      visit(friend, "friend-today")
      Shop::Scan.record!(shop: shops(:bole), user: person, opened_at: 1.hour.ago, first_open: true)

      report = ActivityReport.new
      today, yesterday = report.days.first(2)

      assert_equal 30, report.days.size
      assert_equal Date.new(2026, 12, 9), today.date
      assert_equal [ 2, 2, 1 ], [ today.check_ins, today.people, today.scans ]
      assert_equal [ 1, 1 ], [ yesterday.check_ins, yesterday.people ]
      assert_equal 2, report.totals[:people]
      assert_equal report.days.sum(&:stamps), Stamp.count
    end
  end

  test "a check-in just after midnight Addis time lands on that day" do
    zone = Time.find_zone(ActivityReport::ZONE)
    travel_to zone.local(2026, 12, 9, 0, 30) do
      visit(create_user, "after-midnight")

      report = ActivityReport.new
      assert_equal [ Date.new(2026, 12, 9), 1 ], [ report.days.first.date, report.days.first.check_ins ]
    end
  end

  test "ranks cafés by cups in the chosen window" do
    person = create_user
    travel(-10.days) { visit(person, "old") }

    assert_empty ActivityReport.new(window: 7).cafes
    cafe = ActivityReport.new(window: 30).cafes.sole
    assert_equal [ shops(:bole), 1, 1 ], [ cafe.shop, cafe.check_ins, cafe.people ]
  end

  test "leaves out stamps whose check-in is not verified" do
    check_in = visit(create_user, "flagged")
    assert Stamp.exists?(first_check_in: check_in)
    check_in.update_column(:status, "flagged")

    report = ActivityReport.new
    assert_equal [ 0, 1 ], [ report.days.first.stamps, report.days.first.flagged ]
    assert_empty report.cafes
  end

  test "falls back to a week for a window it does not offer" do
    assert_equal 7, ActivityReport.new(window: "365").window
  end

  private
    def visit(user, key)
      CheckIn.record!(user: user, shop: shops(:bole), idempotency_key: key,
        latitude: shops(:bole).latitude, longitude: shops(:bole).longitude, accuracy_meters: 10)
    end
end
