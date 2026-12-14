# A button that opens a confirm dialog before it submits. The dialog says what
# will happen and can ask for a reason (optional or required, free text and/or
# preset choices); the reason is sent as `reason_name`, so the controller can
# put it in the audit log. `confirm_word:` makes the moderator type a word
# (a café's name, "DELETE") before the button works, for steps that can't
# be undone.
#
#   <%= render AdminKit::ConfirmComponent.new(
#         label: "Reject", url: console_check_in_rejection_path(check_in), tone: :danger,
#         title: "Reject this check-in?", body: "The visit stops counting.", reason: :required) %>
module AdminKit
  class ConfirmComponent < BaseComponent
    def initialize(label:, url:, title:, body: nil, method: :post, tone: :primary, confirm_label: nil,
                   reason: false, reason_name: "reason", reason_label: "Reason (kept in the audit log)",
                   reason_choices: [], params: {}, trigger_variant: nil, icon: nil, size: :md, confirm_word: nil)
      @label = label
      @url = url
      @title = title
      @body = body
      @method = method
      @tone = tone
      @confirm_label = confirm_label || label
      @reason = reason
      @reason_name = reason_name
      @reason_label = reason_label
      @reason_choices = reason_choices
      @params = params
      @trigger_variant = trigger_variant || (tone == :danger ? :danger : :primary)
      @icon_name = icon
      @size = size
      @confirm_word = confirm_word
    end

    def call
      tag.div(class: "ak-confirm", data: { controller: "admin-kit--dialog" }) do
        safe_join([ trigger, dialog ])
      end
    end

    private
      def trigger
        tag.button(type: "button", class: "ak-button ak-button--#{@trigger_variant} ak-button--#{@size}", data: { action: "admin-kit--dialog#open" }) do
          safe_join([ (icon(@icon_name, size: 16) if @icon_name), @label ].compact)
        end
      end

      def dialog
        tag.dialog(class: "ak-dialog ak-confirm__dialog", aria: { label: @title },
                   data: { admin_kit__dialog_target: "dialog", action: "click->admin-kit--dialog#backdropClose" }) do
          helpers.form_with(url: @url, method: @method, class: "ak-confirm__form", data: { turbo: false }) do |form|
            safe_join([
              tag.h2(@title, class: "ak-confirm__title"),
              (tag.p(@body, class: "ak-confirm__body") if @body),
              *@params.map { |name, value| form.hidden_field(name, value: value, id: nil) },
              reason_fields(form),
              confirm_field,
              tag.div(class: "ak-confirm__actions") do
                safe_join([
                  tag.button("Cancel", type: "button", class: "ak-button ak-button--ghost", data: { action: "admin-kit--dialog#close" }),
                  form.button(@confirm_label, type: "submit", class: "ak-button ak-button--#{@tone == :danger ? :danger : :primary}",
                              disabled: @confirm_word.present?, data: { admin_kit__dialog_target: "submit" })
                ])
              end
            ].compact)
          end
        end
      end

      def confirm_field
        return unless @confirm_word

        tag.label(class: "ak-field") do
          safe_join([
            tag.span(class: "ak-field__label") { safe_join([ "Type ", tag.b(@confirm_word), " to confirm" ]) },
            tag.input(type: "text", name: "confirm_word", required: true, autocomplete: "off", spellcheck: false,
                      data: { admin_kit__dialog_target: "word", word: @confirm_word, action: "input->admin-kit--dialog#checkWord" })
          ])
        end
      end

      def reason_fields(form)
        return unless @reason

        safe_join([
          (tag.fieldset(class: "ak-choices") do
            safe_join([ tag.legend("Pick one", class: "ak-sr-only"),
              *@reason_choices.map { |choice| tag.label(class: "ak-choice") { safe_join([ form.radio_button(:preset, choice, id: nil), choice ]) } } ])
          end if @reason_choices.any?),
          tag.label(class: "ak-field") do
            safe_join([
              tag.span(@reason == :required ? @reason_label : "#{@reason_label}, optional"),
              form.text_area(@reason_name, rows: 2, id: nil, required: (@reason == :required && @reason_choices.empty?), maxlength: 500)
            ])
          end
        ].compact)
      end
  end
end
