# A form field: label, the control (the content), and a hint or an error
# under it. Any input, select or textarea inside gets the kit's look.
#
#   <%= render AdminKit::FieldComponent.new(label: "Name", hint: "As on the sign", error: shop.errors[:name].first) do %>
#     <%= form.text_field :name %>
#   <% end %>
module AdminKit
  class FieldComponent < BaseComponent
    def initialize(label:, hint: nil, error: nil, optional: false, wide: false, tag: :label)
      @label = label
      @hint = hint
      @error = error
      @optional = optional
      @wide = wide
      @tag = binding.local_variable_get(:tag)
    end

    def call
      content_tag(@tag, class: class_names("ak-field", "ak-field--invalid": @error, "ak-field--wide": @wide)) do
        safe_join([
          tag.span(class: "ak-field__label") { safe_join([ @label, (tag.small(" optional") if @optional) ].compact) },
          content,
          (tag.p(@error, class: "ak-field__error") if @error),
          (tag.p(@hint, class: "ak-field__hint") if @hint && !@error)
        ].compact)
      end
    end
  end
end
