require "test_helper"

class AdminKit::ComponentsTest < ViewComponent::TestCase
  Row = Data.define(:name, :cups)

  test "data table renders a table, phone cards and row links" do
    render_inline(AdminKit::DataTableComponent.new(rows: [ Row.new("Abebe", 4) ], caption: "People", row_href: ->(row) { "/people/#{row.name}" })) do |table|
      table.column("Name", phone: :primary) { |row| row.name }
      table.column("Cups", align: :right, phone: :secondary, phone_label: "cups") { |row| row.cups }
    end

    assert_selector "table th", text: "Name"
    assert_selector "td.ak-right", text: "4"
    assert_selector "tr[data-admin-kit--row-link-href-value='/people/Abebe']"
    assert_selector ".ak-table__cards [data-admin-kit--row-link-href-value='/people/Abebe']", text: /Abebe.*4 cups/m
  end

  test "data table with no rows shows the empty state" do
    render_inline(AdminKit::DataTableComponent.new(rows: [], caption: "People", empty_title: "No one yet")) { |table| table.column("Name") { |row| row } }

    assert_selector ".ak-empty__title", text: "No one yet"
    assert_no_selector "table"
  end

  test "status pills pick a tone from the status word" do
    render_inline(AdminKit::StatusPillComponent.new(status: "flagged"))
    assert_selector ".ak-pill--pending", text: "Flagged"
  end

  test "a confirm that needs a reason makes the field required" do
    render_inline(AdminKit::ConfirmComponent.new(label: "Reject", url: "/x", title: "Reject?", tone: :danger, reason: :required))

    assert_selector "dialog form[action='/x'] textarea[name=reason][required]"
    assert_selector "dialog button[type=submit].ak-button--danger", text: "Reject"
  end

  test "the pager links to the pages either side" do
    render_inline(AdminKit::PagerComponent.new(page: 2, pages: 3, total: 120, noun: "person", url: ->(page) { "?page=#{page}" }))

    assert_selector "a[rel=prev][href='?page=1']"
    assert_selector "a[rel=next][href='?page=3']"
    assert_text "120 people"
  end
end

class AdminKit::TimeAgoComponentTest < ViewComponent::TestCase
  test "short relative times with the full time on hover" do
    travel_to Time.zone.local(2026, 12, 14, 12) do
      render_inline(AdminKit::TimeAgoComponent.new(3.hours.ago, suffix: true))
      assert_selector "time[datetime][title]", text: "3h ago"

      render_inline(AdminKit::TimeAgoComponent.new(20.seconds.ago))
      assert_selector "time", text: "now"
    end
  end
end
