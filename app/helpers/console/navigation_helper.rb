module Console::NavigationHelper
  # The console's sidebar, with live counts on the queues that need a person.
  def console_navigation
    @console_navigation ||= AdminKit::Navigation.new(root: console_dashboard_path, root_label: "Console")
      .group("Queues") do |nav|
        nav.item "Overview", console_dashboard_path, icon: :overview
        nav.item "Contributions", console_contributions_path, icon: :edit, badge: Contribution.pending.count
        nav.item "Reports", console_reports_path, icon: :flag, badge: Report.pending.count, badge_tone: :danger
        nav.item "Check-ins", console_check_ins_path, icon: :check_circle, badge: CheckIn.flagged.count, badge_tone: :pending
        nav.item "Owner claims", console_shop_accounts_path, icon: :key, badge: ShopAccount.pending.count
      end
      .group("Community") do |nav|
        nav.item "People", console_users_path, icon: :people
      end
      .group("Cafés") do |nav|
        nav.item "Cafés", console_shops_path, icon: :store
        nav.item "Data gaps", console_data_gaps_path, icon: :map
        nav.item "Stickers", console_stickers_path, icon: :qr
      end
      .group("Numbers") do |nav|
        nav.item "Activity", console_activity_path, icon: :activity
        nav.item "Café numbers", console_cafe_reports_path, icon: :chart
      end
      .group("System") do |nav|
        nav.item "Audit log", console_audit_events_path, icon: :audit
      end
      .extra(label: "UI kit", href: console_kit_path)
  end
end
