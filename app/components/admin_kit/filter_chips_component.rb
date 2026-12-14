# Filters as a row of link chips, each with an optional count. The current
# one is marked aria-current. Scrolls sideways on phones.
module AdminKit
  class FilterChipsComponent < BaseComponent
    Chip = Data.define(:label, :href, :count, :current)

    def initialize(label:, chips:)
      @label = label
      @chips = chips.map { |chip| chip.is_a?(Chip) ? chip : Chip.new(**{ count: nil, current: false }.merge(chip)) }
    end

    def call
      tag.nav(class: "ak-chips", aria: { label: @label }) do
        safe_join(@chips.map do |chip|
          link_to(chip.href, class: "ak-chip", aria: { current: (chip.current ? "page" : nil) }) do
            safe_join([ chip.label, (tag.span(helpers.number_with_delimiter(chip.count), class: "ak-num ak-chip__count") unless chip.count.nil?) ].compact)
          end
        end)
      end
    end
  end
end
