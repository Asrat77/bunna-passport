# A day-by-day chart drawn in the browser by the admin-kit--chart controller,
# sized to its card:
#
#   :pixel — each day a column of small rounded squares on a faint grid, one or
#            two stacked series (the console's signature chart);
#   :bars  — thin rounded bars over grey tracks.
#
# Hover or the arrow keys move a guide with a tooltip. A hidden table carries
# the numbers for screen readers.
#
#   <%= render AdminKit::ChartComponent.new(title: "Check-ins per day", kind: :pixel,
#         series: [ { name: "Verified" }, { name: "Flagged", tone: :grey } ],
#         points: days.map { |day| { label: day.date.strftime("%-d %b"), values: [ day.verified, day.flagged ] } }) %>
module AdminKit
  class ChartComponent < BaseComponent
    TONES = { primary: "--ak-accent", soft: "--ak-accent2", grey: "--ak-ink3" }.freeze

    def initialize(title:, points:, series: [ { name: "Value" } ], kind: :pixel, height: 220)
      @title = title
      @points = points
      @series = series
      @kind = kind
      @height = height
    end

    def call
      tag.div(class: "ak-chart", data: {
        controller: "admin-kit--chart",
        admin_kit__chart_kind_value: @kind,
        admin_kit__chart_height_value: @height,
        admin_kit__chart_title_value: @title,
        admin_kit__chart_series_value: @series.each_with_index.map { |series, index| series.merge(color: colour(series, index)) }.to_json,
        admin_kit__chart_points_value: @points.to_json
      }) do
        safe_join([
          (legend if @series.size > 1),
          tag.div(class: "ak-chart__plot", style: "min-height: #{@height + 26}px", tabindex: 0, role: "group",
                  aria: { label: "#{@title}. Use the left and right arrow keys to read each day." },
                  data: { admin_kit__chart_target: "plot", action: "keydown->admin-kit--chart#key blur->admin-kit--chart#leave" }),
          tag.p(class: "ak-sr-only", aria: { live: "polite" }, data: { admin_kit__chart_target: "live" }),
          table
        ].compact)
      end
    end

    private
      def colour(series, index)
        "rgb(var(#{TONES.fetch((series[:tone] || (index.zero? ? :primary : :soft)).to_sym)}))"
      end

      def legend
        tag.ul(class: "ak-chart__legend") do
          safe_join(@series.each_with_index.map do |series, index|
            tag.li(class: "ak-label") { safe_join([ tag.span(class: "ak-chart__dot", style: "background: #{colour(series, index)}"), series[:name] ]) }
          end)
        end
      end

      def table
        tag.div(class: "ak-sr-only") do
          tag.table do
            safe_join([
              tag.caption(@title),
              tag.thead(tag.tr(safe_join([ tag.th("Day", scope: "col"), *@series.map { |series| tag.th(series[:name], scope: "col") } ]))),
              tag.tbody(safe_join(@points.map do |point|
                tag.tr(safe_join([ tag.th(point[:label], scope: "row"), *@series.each_index.map { |index| tag.td(point[:values][index].to_i) } ]))
              end))
            ])
          end
        end
      end
  end
end
