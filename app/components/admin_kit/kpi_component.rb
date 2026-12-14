# A headline number: mono uppercase label, a big value with its unit, and a
# footer line (a hint, or a link to the list behind it). `tone: :attention`
# marks a number that wants someone to act.
module AdminKit
  class KpiComponent < BaseComponent
    def initialize(label:, value:, unit: nil, hint: nil, href: nil, tone: :neutral)
      @label = label
      @value = value
      @unit = unit
      @hint = hint
      @href = href
      @tone = tone
    end

    def call
      body = safe_join([
        tag.div(class: "ak-kpi__top") do
          safe_join([
            tag.h3(@label, class: "ak-label"),
            tag.p(class: "ak-kpi__value") { safe_join([ tag.span(formatted, class: "ak-num"), (tag.small(@unit) if @unit) ].compact) }
          ])
        end,
        tag.div(class: "ak-kpi__foot") do
          safe_join([ tag.span(@hint.to_s), (icon(:chevron_right, size: 14) if @href) ].compact)
        end
      ])
      classes = class_names("ak-kpi", "ak-kpi--#{@tone}", "ak-kpi--link": @href)
      @href ? link_to(body, @href, class: classes) : tag.section(body, class: classes)
    end

    private
      def formatted
        @value.is_a?(Numeric) ? helpers.number_with_delimiter(@value) : @value
      end
  end
end
