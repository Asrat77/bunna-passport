# A café someone without a stamp means to have their first cup at, picked
# while they're somewhere else, and the morning the bot reminds them.
#
# PostHog (Dec 2026): most new people opened the app at home or work in the
# morning, found nothing to do away from a café, and never came back.
module User::FirstCup
  extend ActiveSupport::Concern

  # Nobody wants a reminder before this, even for a café that opens at 5.
  EARLIEST_REMINDER = "07:00"
  # When we don't know the café's hours.
  DEFAULT_REMINDER = "08:00"

  included do
    belongs_to :first_cup_shop, class_name: "Shop", optional: true

    # Reminders that are due: a plan, no stamp yet, not reminded, and a bot
    # chat to send it to.
    scope :first_cup_due, ->(now = Time.current) {
      where.not(first_cup_shop_id: nil).where.not(telegram_user_id: nil).where.not(telegram_chat_started_at: nil)
        .where(stamps_count: 0, first_cup_reminded_at: nil).where(first_cup_remind_at: ..now)
    }
  end

  class_methods do
    # The next day the café opens, at opening time (not before 07:00), in
    # Addis time. Never the same day: the plan is for someone who isn't
    # going right now. Unknown hours count as open from 08:00.
    def first_cup_reminder_time(shop, now: Time.current)
      zone = ActiveSupport::TimeZone[User::COFFEE_DAY_ZONE]
      today = now.in_time_zone(zone).to_date
      schedule = shop.hours&.schedule.presence

      day = (1..7).map { |offset| today + offset }.find { |date| schedule.nil? || first_cup_opening_time(schedule, date) }
      day ||= today + 1
      opens = (schedule && first_cup_opening_time(schedule, day)) || DEFAULT_REMINDER
      hour, minute = [ opens, EARLIEST_REMINDER ].max.split(":").map(&:to_i)
      zone.local(day.year, day.month, day.day, hour, minute)
    end

    # When the café first opens on `date` ("06:30"), or nil if it's closed.
    def first_cup_opening_time(schedule, date)
      intervals = Array(schedule[Shop::Hours::DAYS[date.cwday - 1]])
      intervals.filter_map { |interval| interval.to_h.stringify_keys["opens"].presence }.min
    end
  end

  # Picks (or, with nil, drops) the first-cup café and schedules the reminder.
  def plan_first_cup!(shop, now: Time.current)
    if shop
      update!(first_cup_shop: shop, first_cup_remind_at: self.class.first_cup_reminder_time(shop, now: now), first_cup_reminded_at: nil)
    else
      update!(first_cup_shop: nil, first_cup_remind_at: nil, first_cup_reminded_at: nil)
    end
  end

  # The opening time the reminder speaks of, "07:30", or nil when unknown.
  def first_cup_opens_at
    schedule = first_cup_shop&.hours&.schedule.presence
    return unless schedule && first_cup_remind_at

    self.class.first_cup_opening_time(schedule, first_cup_remind_at.in_time_zone(User::COFFEE_DAY_ZONE).to_date)
  end
end
