# A labelled list of thin bars (the busiest cafés, neighbourhoods): label on
# the left, the number on the right, a gold bar on a grey track under them.
#
#   <%= render AdminKit::BarListComponent.new(title: "Busiest cafés", rows: [
#         { label: "Tomoca", value: 41, note: "18 people", href: "..." } ]) %>
module AdminKit
  class BarListComponent < BaseComponent
    def initialize(title:, rows:, empty: "Nothing yet")
      @title = title
      @rows = rows
      @empty = empty
    end

    def call
      return tag.p(@empty, class: "ak-hint") if @rows.empty?

      top = [ @rows.map { |row| row[:value].to_f }.max, 1 ].max
      tag.ul(class: "ak-barlist", aria: { label: @title }) do
        safe_join(@rows.map do |row|
          width = row[:value].to_f.positive? ? [ row[:value] / top * 100, 2 ].max.round(1) : 0
          tag.li do
            safe_join([
              tag.div(class: "ak-barlist__row") do
                safe_join([
                  row[:href] ? link_to(row[:label], row[:href], class: "ak-barlist__label") : tag.span(row[:label], class: "ak-barlist__label"),
                  tag.span(class: "ak-barlist__value ak-num") { safe_join([ helpers.number_with_delimiter(row[:value]), (tag.small(row[:note]) if row[:note]) ].compact) }
                ])
              end,
              tag.div(tag.div(class: "ak-barlist__fill", style: "width: #{width}%"), class: "ak-barlist__track", "aria-hidden": "true")
            ])
          end
        end)
      end
    end
  end
end
