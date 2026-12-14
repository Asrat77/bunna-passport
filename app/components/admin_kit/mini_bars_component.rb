# The tiny bars in a KPI card: thin grey bars, the latest one in the accent.
# Decorative beside the card's own number, so it is one labelled image.
module AdminKit
  class MiniBarsComponent < BaseComponent
    def initialize(values:, label:, height: 32, max: 16)
      @values = values.to_a.last(max)
      @label = label
      @height = height
    end

    def call
      top = [ @values.max.to_f, 1 ].max
      tag.div(class: "ak-minibars", role: "img", aria: { label: @label }, style: "height: #{@height}px") do
        safe_join(@values.map do |value|
          bar = value.to_f.positive? ? [ (value / top * @height).round, 3 ].max : 2
          tag.span(class: ("ak-minibars--on" if value.to_f.positive?), style: "height: #{bar}px")
        end)
      end
    end
  end
end
