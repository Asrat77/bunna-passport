module Console::ReportsHelper
  # What was reported, as a link to its console page when it has one.
  def report_target(report)
    case (target = report.reportable)
    when User then link_to("#{target.display_name} (@#{target.handle})", console_user_path(target))
    when Shop then link_to(target.name, console_shop_path(target))
    when Contribution then link_to(contribution_title(target), console_contribution_path(target))
    when CheckIn then link_to("Review by @#{target.user.handle} at #{target.shop.name}", console_check_in_path(target))
    when nil then "Deleted #{report.reportable_type.demodulize.downcase}"
    else "#{report.reportable_type.demodulize} ##{report.reportable_id}"
    end
  end

  # What upholding does, so the confirm dialog can say it.
  def uphold_consequence(report)
    parts = []
    if (person = report.reported_user)
      parts << "#{person.display_name} drops to newcomer" + (person.trust_granted_at ? ", losing the level staff gave them" : "")
    end
    parts << "the review comes down (the visit still counts)" if report.reportable.is_a?(CheckIn)
    parts.any? ? "#{parts.join(", and ").upcase_first}." : "It's marked upheld."
  end
end
