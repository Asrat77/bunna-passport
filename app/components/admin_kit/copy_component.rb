# A short value (an id, coordinates) with a button that copies it.
module AdminKit
  class CopyComponent < BaseComponent
    def initialize(value, label: nil)
      @value = value.to_s
      @label = label || @value
    end

    def call
      tag.span(class: "ak-copy", data: { controller: "admin-kit--copy", admin_kit__copy_text_value: @value }) do
        safe_join([
          tag.span(@label),
          tag.button(icon(:copy, size: 13), type: "button", title: "Copy", aria: { label: "Copy #{@label}" }, data: { action: "admin-kit--copy#copy" })
        ])
      end
    end
  end
end
