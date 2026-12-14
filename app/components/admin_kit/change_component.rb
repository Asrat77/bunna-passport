# A period-over-period change as a coloured chip: "+12.4%", "−3.0%", "new"
# when there was nothing before, "0%" when nothing moved. Green is good, red
# bad; `invert: true` when a drop is the good news.
module AdminKit
  class ChangeComponent < BaseComponent
    MINUS = "−".freeze

    def self.text(current, previous)
      return current.to_f.zero? ? "0%" : "new" if previous.to_f.zero?

      ratio = (current.to_f - previous) / previous
      return "0%" if ratio.zero?

      pct = (ratio * 100).abs
      number = pct >= 10_000 ? "9,999%+" : (pct >= 100 ? "#{pct.round.to_fs(:delimited)}%" : format("%.1f%%", pct))
      "#{ratio.positive? ? "+" : MINUS}#{number}"
    end

    def initialize(current:, previous:, invert: false)
      @current = current.to_f
      @previous = previous.to_f
      @invert = invert
    end

    def call
      trend = @current > @previous ? :up : (@current < @previous ? :down : :flat)
      mood = if trend == :flat then :flat
      elsif (trend == :up) ^ @invert then :good
      else :bad
      end
      tag.span(class: "ak-change ak-change--#{mood}") do
        safe_join([ (icon(trend == :up ? :arrow_up : :arrow_down, size: 12) unless trend == :flat), self.class.text(@current, @previous) ].compact)
      end
    end
  end
end
