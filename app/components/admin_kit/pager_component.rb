# "1–50 of 180" with previous and next buttons, under a list. `url` takes a
# page number; pages count from 1.
module AdminKit
  class PagerComponent < BaseComponent
    def initialize(page:, pages:, url:, total: nil, per_page: 50, noun: "row", previous_label: "Previous page", next_label: "Next page")
      @page = page
      @pages = pages
      @url = url
      @total = total
      @per_page = per_page
      @noun = noun
      @previous_label = previous_label
      @next_label = next_label
    end

    def render?
      @pages > 1 || @total.to_i.positive?
    end

    def call
      tag.nav(class: "ak-pager", aria: { label: "Pages" }) do
        safe_join([
          tag.p(range, class: "ak-pager__total", aria: { live: "polite" }),
          tag.div(class: "ak-pager__steps") do
            safe_join([
              step(@previous_label, @page - 1, :chevron_left, @page > 1, "prev"),
              step(@next_label, @page + 1, :chevron_right, @page < @pages, "next")
            ])
          end
        ])
      end
    end

    private
      def range
        return "Page #{@page} of #{@pages}" unless @total

        first = (@page - 1) * @per_page + 1
        last = [ @page * @per_page, @total ].min
        number = ->(n) { helpers.number_with_delimiter(n) }
        safe_join([ "#{number.(first)}–#{number.(last)} ", tag.span("of"), " #{number.(@total)} #{@noun.pluralize(@total)}" ])
      end

      def step(label, page, icon_name, enabled, rel)
        classes = "ak-button ak-button--secondary ak-button--sm ak-button--square"
        if enabled
          link_to(icon(icon_name, size: 16), @url.call(page), class: classes, rel: rel, aria: { label: label }, title: label)
        else
          tag.span(icon(icon_name, size: 16), class: classes, "aria-disabled": "true", aria: { label: label })
        end
      end
  end
end
