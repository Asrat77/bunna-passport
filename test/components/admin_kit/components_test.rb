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
    assert_text "51–100 of 120 people"
  end

  test "sortable columns link to the other direction and mark the current sort" do
    render_inline(AdminKit::DataTableComponent.new(rows: [ Row.new("Abebe", 4) ], caption: "People",
      sort: { key: "cups", dir: "desc" }, sort_url: ->(key, dir) { "?sort=#{key}&dir=#{dir}" })) do |table|
      table.column("Name", sort: "name") { |row| row.name }
      table.column("Cups", sort: "cups") { |row| row.cups }
    end

    assert_selector "th[aria-sort=descending] a.ak-table__sort--on[href='?sort=cups&dir=asc']", text: "Cups"
    assert_selector "th:not([aria-sort]) a[href='?sort=name&dir=desc']", text: "Name"
  end

  test "a type-to-confirm dialog starts with its button off" do
    render_inline(AdminKit::ConfirmComponent.new(label: "Merge", url: "/x", title: "Merge?", tone: :danger, confirm_word: "Tomoca"))

    assert_selector "input[name=confirm_word][data-word=Tomoca]"
    assert_selector "dialog button[type=submit][disabled]", text: "Merge"
  end
end

class AdminKit::KpiComponentTest < ViewComponent::TestCase
  test "shows mini bars and the change against the previous period" do
    render_inline(AdminKit::KpiComponent.new(label: "Cups", value: 110, bars: [ 1, 2, 3 ], current: 110, previous: 100))

    assert_selector ".ak-minibars[role=img] span", count: 6 # one set for wide screens, one for phones
    assert_selector ".ak-change--good", text: "+10.0%"
  end

  test "a drop is good news when inverted, and something from nothing is new" do
    render_inline(AdminKit::KpiComponent.new(label: "Flagged", value: 5, current: 5, previous: 10, invert: true))
    assert_selector ".ak-change--good", text: "\u221250.0%"

    render_inline(AdminKit::KpiComponent.new(label: "New", value: 3, current: 3, previous: 0))
    assert_selector ".ak-change", text: "new"
  end
end

class AdminKit::ChartsTest < ViewComponent::TestCase
  test "a chart carries its data for the browser and a table for screen readers" do
    render_inline(AdminKit::ChartComponent.new(title: "Cups per day", series: [ { name: "Verified" }, { name: "Flagged", tone: :grey } ],
      points: [ { label: "1 Dec", values: [ 4, 1 ] } ]))

    assert_selector ".ak-chart[data-admin-kit--chart-kind-value=pixel]"
    assert_selector ".ak-chart__legend li", text: "Flagged"
    assert_selector ".ak-sr-only table tbody tr", text: /1 Dec\s*4\s*1/
  end

  test "a bar list scales every bar to the biggest value" do
    render_inline(AdminKit::BarListComponent.new(title: "Cafés", rows: [ { label: "Tomoca", value: 10, href: "/s/1" }, { label: "Galani", value: 5 } ]))

    assert_selector "a.ak-barlist__label[href='/s/1']", text: "Tomoca"
    assert_selector ".ak-barlist__fill[style='width: 100.0%']"
    assert_selector ".ak-barlist__fill[style='width: 50.0%']"
  end
end

class AdminKit::PiecesTest < ViewComponent::TestCase
  test "a person gets initials, a stable colour and a link" do
    render_inline(AdminKit::PersonComponent.new(name: "Sara Tesfaye", id: 4, sub: "@sara", href: "/u/4", tag: "Mod"))

    assert_selector "a.ak-person[href='/u/4'] .ak-person__avatar", text: "ST"
    assert_selector ".ak-person__sub", text: "@sara"
    assert_selector ".ak-tag", text: "Mod"
  end

  test "tabs and the segmented switch mark the current link" do
    render_inline(AdminKit::TabsComponent.new(label: "Café", tabs: [ { label: "Overview", href: "/a", current: true }, { label: "Menu", href: "/b", count: 3 } ]))
    assert_selector "a.ak-tab[aria-current=page]", text: "Overview"
    assert_selector "a.ak-tab .ak-tab__count", text: "3"

    render_inline(AdminKit::SegmentedComponent.new(label: "Window", options: [ { label: "7 days", href: "/7", current: true }, { label: "30 days", href: "/30" } ]))
    assert_selector ".ak-segmented a[aria-current]", text: "7 days"
  end

  test "a field shows its error instead of its hint" do
    render_inline(AdminKit::FieldComponent.new(label: "Name", hint: "As on the sign", error: "can't be blank").with_content("<input>".html_safe))

    assert_selector "label.ak-field.ak-field--invalid input"
    assert_selector ".ak-field__error", text: "can't be blank"
    assert_no_selector ".ak-field__hint"
  end

  test "an info tip describes its button" do
    render_inline(AdminKit::InfoTipComponent.new("Verified cups only", label: "About cups"))

    id = page.find("[role=tooltip]", visible: :all)[:id]
    assert_selector "button.ak-infotip[aria-label='About cups'][aria-describedby='#{id}']"
  end

  test "attention chips say when nothing needs anyone" do
    render_inline(AdminKit::AttentionComponent.new(items: [ { label: "Cafés", text: "2 live", href: "/s", tone: :ok } ]))

    assert_selector ".ak-attention__clear", text: "Nothing needs you right now"
    assert_selector "a.ak-attention__chip--ok[href='/s']", text: /Cafés\s*2 live/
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
