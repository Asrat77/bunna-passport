# A small dark tooltip around one focusable element (the content), shown on
# hover and keyboard focus and tied to it with aria-describedby.
module AdminKit
  class TooltipComponent < BaseComponent
    def initialize(text, side: :top)
      @text = text
      @side = side
    end

    def call
      id = "ak-tip-#{SecureRandom.hex(4)}"
      described = content.to_s.sub(/\A(\s*<[a-z]+)/i) { "#{$1} aria-describedby=\"#{id}\"" }.html_safe # rubocop:disable Rails/OutputSafety
      tag.span(class: class_names("ak-tip", "ak-tip--bottom": @side == :bottom)) do
        safe_join([ described, tag.span(@text, id: id, role: "tooltip", class: "ak-tip__bubble") ])
      end
    end
  end
end
