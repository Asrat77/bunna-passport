# The title row at the top of a screen: an h1, an optional line under it, and
# actions on the right (they wrap under the title on phones).
module AdminKit
  class PageHeaderComponent < BaseComponent
    renders_one :actions

    def initialize(title:, subtitle: nil, eyebrow: nil)
      @title = title
      @subtitle = subtitle
      @eyebrow = eyebrow
    end

    def call
      tag.div(class: "ak-page-header") do
        safe_join([
          tag.div(class: "ak-page-header__text") do
            safe_join([
              (tag.p(@eyebrow, class: "ak-label") if @eyebrow),
              tag.h1(@title),
              (tag.p(@subtitle, class: "ak-page-header__sub") if @subtitle),
              content
            ].compact)
          end,
          (tag.div(actions, class: "ak-page-header__actions") if actions?)
        ].compact)
      end
    end
  end
end
