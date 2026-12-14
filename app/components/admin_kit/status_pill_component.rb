# A coloured dot and a label on a bordered chip. Give a `status` word (the
# tone comes from TONES) or a `tone` and a `label`.
module AdminKit
  class StatusPillComponent < BaseComponent
    TONES = {
      success: %w[ approved auto_approved verified live upheld active credited ok accepted ],
      pending: %w[ pending flagged waiting open review ],
      danger: %w[ rejected hidden closed failed banned error ],
      neutral: %w[ dismissed merged reversed draft unknown ]
    }.flat_map { |tone, words| words.map { |word| [ word, tone ] } }.to_h.freeze

    def self.tone_for(status)
      TONES.fetch(status.to_s, :neutral)
    end

    def initialize(status: nil, tone: nil, label: nil)
      @tone = tone || self.class.tone_for(status)
      @label = label || status.to_s.humanize
    end

    def call
      tag.span(class: "ak-pill ak-pill--#{@tone}") do
        safe_join([ tag.span(class: "ak-pill__dot", "aria-hidden": "true"), @label ])
      end
    end
  end
end
