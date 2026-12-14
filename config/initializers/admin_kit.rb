Rails.application.config.to_prepare do
  AdminKit.configure do |config|
    config.actor_class = "User"
    config.current_actor = -> { Current.user }
    config.current_context = -> { { source: Current.source, request_id: Current.request_id, ip_address: Current.ip_address } }
    config.label_for = lambda do |record|
      case record
      when User then "#{record.display_name} (@#{record.handle})"
      when Contribution then "#{record.contributable_type.demodulize.titleize} for #{record.shop_name}"
      when CheckIn then "Check-in ##{record.id} at #{record.shop&.name}"
      when ShopAccount then "#{record.user&.display_name} for #{record.shop&.name}"
      when Report then "Report ##{record.id} on #{record.reportable_type.demodulize.downcase}"
      else record.try(:name) || "#{record.class.model_name.human} ##{record.id}"
      end
    end
  end
end
