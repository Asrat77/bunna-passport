class Console::DashboardsController < Console::BaseController
  QUEUE_SIZE = 5
  BUSIEST = 6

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
    @oldest = {
      contributions: Contribution.pending.minimum(:created_at),
      reports: Report.pending.minimum(:created_at),
      check_ins: CheckIn.flagged.minimum(:created_at),
      claims: ShopAccount.pending.minimum(:created_at)
    }
    @metrics = {
      live_shops: Shop.live.count,
      stale_hours: Shop.live.left_joins(:hours)
        .where("shop_hours.id IS NULL OR shop_hours.confirmed_at < ?", Shop::Hours::FRESH_FOR.ago)
        .count
    }
    @activity = ActivityReport.new(window: 7)
    @weeks = weekly_numbers(@activity.days)
  end

  private
    # This week (the last 7 Addis days) against the 7 before, and 14 days of bars.
    def weekly_numbers(days)
      this_week, last_week = days.first(7), days[7, 7]
      sum = ->(set, key) { set.sum(&key) }
      {
        cups: { now: sum.(this_week, :check_ins), before: sum.(last_week, :check_ins), bars: days.first(14).reverse.map(&:check_ins) },
        people: { now: distinct_people(0), before: distinct_people(7), bars: days.first(14).reverse.map(&:people) },
        new_people: { now: sum.(this_week, :new_people), before: sum.(last_week, :new_people), bars: days.first(14).reverse.map(&:new_people) },
        stamps: { now: sum.(this_week, :stamps), before: sum.(last_week, :stamps), bars: days.first(14).reverse.map(&:stamps) }
      }
    end

    def distinct_people(days_ago)
      zone = ActivityReport::ZONE
      today = Time.current.in_time_zone(zone).to_date - days_ago
      range = (today - 6).in_time_zone(zone).beginning_of_day...(today + 1).in_time_zone(zone).beginning_of_day
      CheckIn.verified.where(occurred_at: range).distinct.count(:user_id)
    end
end
