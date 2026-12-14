# An (i) button with a small tooltip, for a line of explanation beside a
# card title or a KPI. The tip shows on hover and on keyboard focus.
module AdminKit
  class InfoTipComponent < BaseComponent
    def initialize(text, label: "More info", side: :top)
      @text = text
      @label = label
      @side = side
    end

    def call
      render TooltipComponent.new(@text, side: @side) do
        tag.button(icon(:info, size: 14), type: "button", class: "ak-infotip", aria: { label: @label })
      end
    end
  end
end
