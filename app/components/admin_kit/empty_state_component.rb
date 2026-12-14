# A quiet empty or error state: a line icon in a ring, a title, one sentence
# (the content) and an optional action.
module AdminKit
  class EmptyStateComponent < BaseComponent
    renders_one :action

    def initialize(title:, icon: :inbox, tone: :neutral)
      @title = title
      @icon = icon
      @tone = tone
    end

    def call
      tag.div(class: "ak-empty ak-empty--#{@tone}", role: (@tone == :error ? "alert" : nil)) do
        safe_join([
          tag.span(icon(@icon, size: 22), class: "ak-empty__icon"),
          tag.p(@title, class: "ak-empty__title"),
          (tag.p(content, class: "ak-empty__body") if content.present?),
          (tag.div(action, class: "ak-empty__action") if action?)
        ].compact)
      end
    end
  end
end
