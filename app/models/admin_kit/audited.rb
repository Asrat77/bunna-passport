# The audit trail's model behaviour, kept free of Bunna's own tables so the
# admin kit can carry it to other apps. A model includes it and gets:
#
#   AuditEvent.record!("user.trust_changed", target: user, actor: moderator,
#                      before: { trust_level: "regular" }, after: { trust_level: "curator" },
#                      reason: "Founding curator")
#
# Rows can't be changed or deleted once written. The request id, IP and source
# (console, app, telegram...) come from the current request when there is one.
module AdminKit
  module Audited
    extend ActiveSupport::Concern

    class Immutable < StandardError; end

    included do
      belongs_to :actor, class_name: AdminKit.config.actor_class, optional: true
      belongs_to :target, polymorphic: true, optional: true

      validates :action, presence: true

      scope :newest_first, -> { order(created_at: :desc, id: :desc) }
      scope :about, ->(record) { where(target_type: record.class.polymorphic_name, target_id: record.id) }
      scope :by_actor, ->(actor) { where(actor: actor) }

      before_update { raise Immutable, "audit events can't be changed" }
      before_destroy { raise Immutable, "audit events can't be deleted" }
    end

    class_methods do
      def record!(action, target: nil, actor: AdminKit.config.current_actor.call, before: nil, after: nil, reason: nil)
        context = AdminKit.config.current_context.call
        create!(
          action: action.to_s,
          actor: actor,
          target: target,
          target_label: target && AdminKit.config.label_for.call(target),
          before: before.presence,
          after: after.presence,
          reason: reason.to_s.strip.presence,
          source: context[:source],
          request_id: context[:request_id],
          ip_address: context[:ip_address]
        )
      end

      # Before/after hashes for just the attributes a save changed, from
      # `saved_changes` (or `previous_changes`). Timestamps are left out.
      def diff(changes, except: %w[ created_at updated_at ])
        # nil → "" or nil → {} is a form round-trip, not a change.
        # So is a hash of flags gaining keys set to false.
        changes = changes.except(*except).reject { |_key, (was, now)| comparable(was) == comparable(now) }
        [ changes.transform_values(&:first), changes.transform_values(&:last) ]
      end

      private
        def comparable(value)
          value.is_a?(Hash) ? value.stringify_keys.select { |_key, item| item.present? }.presence : value.presence
        end
    end

    # The changed keys, each with its old and new value.
    def changed_values
      keys = (before.to_h.keys | after.to_h.keys)
      keys.map { |key| [ key, before.to_h[key], after.to_h[key] ] }
    end
  end
end
