# Bunna's admin kit: the console's reusable pieces (audit trail, view
# components, styles), written so they could move into a gem. App-specific
# wiring goes through AdminKit.configure (see config/initializers/admin_kit.rb).
module AdminKit
  Config = Struct.new(:actor_class, :current_actor, :current_context, :label_for, keyword_init: true)

  def self.config
    @config ||= Config.new(
      actor_class: "User",
      current_actor: -> { nil },
      current_context: -> { {} },
      label_for: ->(record) { record.try(:name) || record.try(:display_name) || "#{record.class.model_name.human} ##{record.id}" }
    )
  end

  def self.configure
    yield config
  end
end
