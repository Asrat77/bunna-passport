# A compact pill switch for two to four short options (7 days / 30 days),
# as links; the current one is marked aria-current.
module AdminKit
  class SegmentedComponent < BaseComponent
    def initialize(label:, options:)
      @label = label
      @options = options
    end

    def call
      tag.nav(class: "ak-segmented", aria: { label: @label }) do
        safe_join(@options.map { |option| link_to(option[:label], option[:href], aria: { current: (option[:current] ? "true" : nil) }) })
      end
    end
  end
end
