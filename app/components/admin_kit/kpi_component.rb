# A headline number: mono uppercase label, a big value with its unit, mini
# bars of the recent days on the right, and a footer with the change against
# the previous period (green up, red down, grey flat or new) or a hint.
#
#   <%= render AdminKit::KpiComponent.new(label: "Cups", value: 412, unit: "verified",
#         bars: daily_counts, current: 412, previous: 380, info: "Verified check-ins, last 7 days") %>
#
# `invert: true` for numbers where down is good. `tone: :attention` colours a
# number that wants someone to act; `href` makes the card a link.
module AdminKit
  class KpiComponent < BaseComponent
    def initialize(label:, value:, unit: nil, hint: nil, href: nil, tone: :neutral, bars: nil, current: nil,
                   previous: nil, invert: false, info: nil, compare_label: "vs previous week")
      @label = label
      @value = value
      @unit = unit
      @hint = hint
      @href = href
      @tone = tone
      @bars = bars
      @current = current
      @previous = previous
      @invert = invert
      @info = info
      @compare_label = compare_label
    end

    def call
      body = safe_join([
        tag.div(class: "ak-kpi__top") do
          safe_join([
            tag.div(class: "ak-kpi__text") do
              safe_join([
                tag.h3(@label, class: "ak-label"),
                tag.p(class: "ak-kpi__value") { safe_join([ tag.span(formatted, class: "ak-num"), (tag.small(@unit) if @unit) ].compact) }
              ])
            end,
            (mini_bars(32) if @bars.present?)
          ].compact)
        end,
        tag.div(class: "ak-kpi__foot") do
          safe_join([
            (render(InfoTipComponent.new(@info, label: "About #{@label}")) if @info && !@href),
            (mini_bars(16, max: 10) if @bars.present?),
            (tag.span(@hint, class: "ak-kpi__hint") if @hint),
            (change_line if compare?),
            (icon(:chevron_right, size: 14) if @href && !compare?)
          ].compact)
        end
      ])
      classes = class_names("ak-kpi", "ak-kpi--#{@tone}", "ak-kpi--link": @href)
      @href ? link_to(body, @href, class: classes) : tag.section(body, class: classes)
    end

    private
      def formatted
        @value.is_a?(Numeric) ? helpers.number_with_delimiter(@value) : @value
      end

      def compare?
        !@current.nil? && !@previous.nil?
      end

      def mini_bars(height, max: 16)
        render MiniBarsComponent.new(values: @bars, height: height, max: max, label: "#{@label}, day by day")
      end

      def change_line
        tag.span(class: "ak-kpi__change") do
          safe_join([ render(ChangeComponent.new(current: @current, previous: @previous, invert: @invert)),
                      tag.span(@compare_label, class: "ak-kpi__compare") ])
        end
      end
  end
end
