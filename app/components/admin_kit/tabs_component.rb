# Tabs as an underlined row of links, each with an optional count; the
# current one is marked aria-current. Scrolls sideways on phones.
#
#   <%= render AdminKit::TabsComponent.new(label: "Café", tabs: [
#         { label: "Overview", href: console_shop_path(shop), current: true },
#         { label: "Menu", href: console_shop_menu_items_path(shop), count: 12 } ]) %>
module AdminKit
  class TabsComponent < BaseComponent
    def initialize(label:, tabs:)
      @label = label
      @tabs = tabs
    end

    def call
      tag.nav(class: "ak-tabs", aria: { label: @label }) do
        safe_join(@tabs.map do |tab|
          link_to(tab[:href], class: "ak-tab", aria: { current: (tab[:current] ? "page" : nil) }) do
            safe_join([ tab[:label], (tag.span(helpers.number_with_delimiter(tab[:count]), class: "ak-tab__count") unless tab[:count].nil?) ].compact)
          end
        end)
      end
    end
  end
end
