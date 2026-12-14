# Label/value rows for a detail panel. Pass pairs; nil values show a dash.
module AdminKit
  class FactsComponent < BaseComponent
    def initialize(facts)
      @facts = facts.to_a
    end

    def call
      tag.dl(class: "ak-facts") do
        safe_join(@facts.flat_map { |label, value| [ tag.dt(label), tag.dd(value.presence || "—") ] })
      end
    end
  end
end
