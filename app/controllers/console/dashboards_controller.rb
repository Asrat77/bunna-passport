class Console::DashboardsController < Console::BaseController
  QUEUE_SIZE = 6

  def show
    @pending_contributions = Contribution.pending.includes(:user, :contributable).reverse_chronologically.limit(QUEUE_SIZE)
    @pending_reports = Report.pending.includes(:user).reverse_chronologically.limit(QUEUE_SIZE)
    @flagged_check_ins = CheckIn.flagged.includes(:user, :shop).reverse_chronologically.limit(QUEUE_SIZE)
    @pending_claims = ShopAccount.pending.includes(:shop, :user).order(:created_at).limit(QUEUE_SIZE)
    @recent_staff = AuditEvent.includes(:actor).where.not(action: %w[ staff.signed_in staff.signed_out ]).newest_first.limit(8)
    @counts = {
      contributions: Contribution.pending.count,
      reports: Report.pending.count,
      check_ins: CheckIn.flagged.count,
      claims: ShopAccount.pending.count
    }
    @metrics = {
      live_shops: Shop.live.count,
      stale_hours: Shop.live.left_joins(:hours)
        .where("shop_hours.id IS NULL OR shop_hours.confirmed_at < ?", Shop::Hours::FRESH_FOR.ago)
        .count,
      people: User.count,
      new_people: User.where(created_at: 7.days.ago..).count,
      verified_ratio: verified_ratio
    }
  end

  private
    def verified_ratio
      decided = CheckIn.where(status: %w[ verified flagged ]).count
      return 0 if decided.zero?

      (CheckIn.verified.count.fdiv(decided) * 100).round(1)
    end
end
