# A button that opens a side panel (a bottom sheet on phones) holding the
# content: a form or more detail without leaving the list. `footer` slot for
# the panel's actions.
module AdminKit
  class DrawerComponent < BaseComponent
    renders_one :footer

    def initialize(label:, title:, variant: :secondary, icon: nil, size: :md)
      @label = label
      @title = title
      @variant = variant
      @icon_name = icon
      @size = size
    end

    def call
      tag.div(class: "ak-confirm", data: { controller: "admin-kit--dialog" }) do
        safe_join([
          tag.button(type: "button", class: "ak-button ak-button--#{@variant} ak-button--#{@size}", data: { action: "admin-kit--dialog#open" }) do
            safe_join([ (icon(@icon_name, size: 16) if @icon_name), @label ].compact)
          end,
          tag.dialog(class: "ak-sheet", aria: { label: @title },
                     data: { admin_kit__dialog_target: "dialog", action: "click->admin-kit--dialog#backdropClose" }) do
            safe_join([
              tag.header(class: "ak-sheet__head") do
                safe_join([ tag.h2(@title), tag.button(icon(:close, size: 18), type: "button", class: "ak-icon-button", aria: { label: "Close" }, data: { action: "admin-kit--dialog#close" }) ])
              end,
              tag.div(content, class: "ak-sheet__body"),
              (tag.footer(footer, class: "ak-sheet__foot") if footer?)
            ].compact)
          end
        ])
      end
    end
  end
end
