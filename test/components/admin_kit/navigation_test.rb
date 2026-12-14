require "test_helper"

class AdminKit::NavigationTest < ActiveSupport::TestCase
  setup do
    @nav = AdminKit::Navigation.new(root: "/console/dashboard")
      .group("Queues") { |nav| nav.item "Overview", "/console/dashboard", icon: :overview; nav.item "Reports", "/console/reports", icon: :flag, badge: 0 }
      .group("Community") { |nav| nav.item "People", "/console/users", icon: :people, badge: 3 }
  end

  test "the current item is the longest href the path sits under" do
    assert_equal "People", @nav.current("/console/users/12").label
    assert_equal "Overview", @nav.current("/console/dashboard").label
    assert_nil @nav.current("/somewhere/else")
  end

  test "zero badges are dropped" do
    assert_nil @nav.items.find { |item| item.label == "Reports" }.badge
    assert_equal 3, @nav.items.find { |item| item.label == "People" }.badge
  end

  test "breadcrumbs name the section and the record" do
    crumbs = @nav.crumbs("/console/users/12", leaf: "Abebe")
    assert_equal [ "Console", "People", "Abebe" ], crumbs.map(&:label)
    assert_equal [ "/console/dashboard", "/console/users", nil ], crumbs.map(&:href)
  end
end
