module Console::AuditHelper
  # Filter chips on the audit log: the prefix of the actions each one covers.
  GROUPS = {
    "all" => "All",
    "user" => "People",
    "contribution" => "Contributions",
    "report" => "Reports",
    "check_in" => "Check-ins",
    "shop" => "Cafés",
    "menu_item" => "Menus",
    "shop_account" => "Owners",
    "staff" => "Sign-ins"
  }.freeze

  ACTION_LABELS = {
    "user.trust_changed" => "Trust level changed",
    "user.exported" => "People list exported",
    "contribution.approved" => "Contribution approved",
    "contribution.rejected" => "Contribution rejected",
    "contribution.reversed" => "Contribution decision reversed",
    "report.upheld" => "Report upheld",
    "report.dismissed" => "Report dismissed",
    "report.reversed" => "Report decision reversed",
    "check_in.verified" => "Check-in verified",
    "check_in.rejected" => "Check-in rejected",
    "shop.created" => "Café created",
    "shop.updated" => "Café edited",
    "shop.bulk_edited" => "Café bulk-edited",
    "shop.merged" => "Café merged",
    "shop.photo_added" => "Café photo added",
    "shop.batch_imported" => "Cafés imported",
    "menu_item.created" => "Menu line added",
    "menu_item.updated" => "Menu line edited",
    "menu_item.removed" => "Menu line removed",
    "shop_account.approved" => "Owner claim approved",
    "shop_account.rejected" => "Owner claim rejected",
    "staff.signed_in" => "Signed in",
    "staff.signed_out" => "Signed out"
  }.freeze

  # "contribution.approved" → "Contribution approved"; an action added later still reads sensibly.
  def audit_action_label(action)
    ACTION_LABELS.fetch(action) { action.tr("._", "  ").capitalize }
  end

  # Where the event's target lives in the console, if it has a page.
  def audit_target_path(event)
    return unless event.target_id

    case event.target_type
    when "User" then console_user_path(event.target_id)
    when "Shop" then console_shop_path(event.target_id)
    when "Contribution" then console_contribution_path(event.target_id)
    when "Report" then console_report_path(event.target_id)
    when "CheckIn" then console_check_in_path(event.target_id)
    when "ShopAccount" then console_shop_accounts_path
    end
  end

  # One value as it reads in the change list: blanks show as a dash, hashes as key: value pairs.
  def audit_value(value)
    case value
    when nil, "" then "—"
    when Hash then value.map { |key, item| "#{key.to_s.humanize}: #{audit_value(item)}" }.join(", ")
    when Array then value.map { |item| audit_value(item) }.join(", ")
    else value.to_s
    end
  end
end
