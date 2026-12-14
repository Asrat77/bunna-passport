# A thin-bordered panel with an optional title row (mono uppercase label,
# an (i) tooltip, actions on the right). `flush` drops the body padding, for a table.
module AdminKit
  class CardComponent < BaseComponent
    renders_one :actions
    renders_one :footer

    def initialize(title: nil, flush: false, id: nil, info: nil)
      @title = title
      @info = info
      @flush = flush
      @id = id
    end

    def call
      tag.section(class: "ak-card", id: @id) do
        safe_join([
          ((@title || actions?) && tag.header(class: "ak-card__head") do
            safe_join([ (title_row if @title), (tag.div(actions, class: "ak-card__actions") if actions?) ].compact)
          end),
          tag.div(content, class: class_names("ak-card__body", "ak-card__body--flush": @flush)),
          (tag.footer(footer, class: "ak-card__foot") if footer?)
        ].compact_blank)
      end
    end

    private
      def title_row
        return tag.h2(@title, class: "ak-label") unless @info

        tag.div(class: "ak-card__title") { safe_join([ tag.h2(@title, class: "ak-label"), render(InfoTipComponent.new(@info, label: "About #{@title}")) ]) }
      end
  end
end
