# A link styled as a button (`href:`), or a one-button form (`href:` with
# `method:`). Variants: primary, secondary, ghost, danger.
module AdminKit
  class ButtonComponent < BaseComponent
    def initialize(href:, label: nil, variant: :secondary, size: :md, icon: nil, method: nil, params: {}, data: {}, **html)
      @href = href
      @label = label
      @variant = variant
      @size = size
      @icon_name = icon
      @method = method
      @params = params
      @data = data
      @html = html
    end

    def call
      classes = class_names("ak-button", "ak-button--#{@variant}", "ak-button--#{@size}", @html.delete(:class))
      body = safe_join([ (icon(@icon_name, size: 16) if @icon_name), (@label || content) ].compact)
      if @method
        button_to(body, @href, method: @method, params: @params, class: classes, form_class: "ak-inline-form", data: @data, **@html)
      else
        link_to(body, @href, class: classes, data: @data, **@html)
      end
    end
  end
end
