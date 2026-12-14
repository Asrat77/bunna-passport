# The "needs attention" strip at the top of an overview: a chip per thing
# that wants a person (tone :warn or :alert), then calm ones (:ok, :neutral).
# When nothing needs anyone it says so in one quiet line.
#
#   <%= render AdminKit::AttentionComponent.new(items: [
#         { label: "Reports", text: "3 waiting", detail: "oldest 2 h", href: "...", tone: :alert } ]) %>
module AdminKit
  class AttentionComponent < BaseComponent
    def initialize(items:, clear_text: "Nothing needs you right now")
      @items = items
      @clear_text = clear_text
    end

    def call
      urgent = @items.select { |item| %i[ warn alert ].include?(item[:tone]) }
      tag.section(class: "ak-attention", aria: { label: "Needs attention" }) do
        safe_join([
          tag.h2(urgent.any? ? "Needs attention" : "All clear", class: "ak-label"),
          (tag.p(class: "ak-attention__clear") { safe_join([ icon(:check, size: 16), @clear_text ]) } if urgent.empty?),
          *@items.map { |item| chip(item) }
        ].compact)
      end
    end

    private
      def chip(item)
        link_to(item[:href], class: "ak-attention__chip ak-attention__chip--#{item[:tone] || :neutral}") do
          safe_join([
            tag.span(class: "ak-attention__dot", "aria-hidden": "true"),
            (tag.span(item[:label], class: "ak-label") if item[:label]),
            tag.span(item[:text], class: "ak-num"),
            (tag.span(item[:detail], class: "ak-attention__detail") if item[:detail]),
            icon(:chevron_right, size: 14)
          ].compact)
        end
      end
  end
end
