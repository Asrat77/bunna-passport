# "← Newer · Page 2 of 9 · Older →" under a list. `url` takes a page number.
module AdminKit
  class PagerComponent < BaseComponent
    def initialize(page:, pages:, url:, total: nil, noun: "row", previous_label: "Previous", next_label: "Next")
      @page = page
      @pages = pages
      @url = url
      @total = total
      @noun = noun
      @previous_label = previous_label
      @next_label = next_label
    end

    def render?
      @pages > 1 || @total
    end

    def call
      tag.nav(class: "ak-pager", aria: { label: "Pages" }) do
        safe_join([
          tag.span(@total ? helpers.pluralize(helpers.number_with_delimiter(@total), @noun) : "", class: "ak-pager__total"),
          tag.div(class: "ak-pager__steps") do
            safe_join([
              step(@previous_label, @page - 1, :chevron_left, @page > 1),
              tag.span("Page #{@page} of #{@pages}", class: "ak-num"),
              step(@next_label, @page + 1, :chevron_right, @page < @pages)
            ])
          end
        ])
      end
    end

    private
      def step(label, page, icon_name, enabled)
        parts = icon_name == :chevron_left ? [ icon(icon_name, size: 14), label ] : [ label, icon(icon_name, size: 14) ]
        if enabled
          link_to(safe_join(parts), @url.call(page), class: "ak-button ak-button--secondary ak-button--sm", rel: (icon_name == :chevron_left ? "prev" : "next"))
        else
          tag.span(safe_join(parts), class: "ak-button ak-button--secondary ak-button--sm", "aria-disabled": "true")
        end
      end
  end
end
