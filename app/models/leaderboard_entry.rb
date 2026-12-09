class LeaderboardEntry < ApplicationRecord
  CITY_SCOPE = "city:addis-ababa"

  belongs_to :user

  enum :period, {
    week: "week",
    month: "month",
    all_time: "all_time"
  }, validate: true

  enum :metric, {
    cups: "cups",
    shops: "shops"
  }, validate: true

  scope :ranked, -> { order(:rank) }

  def self.refresh_all!
    refresh!(periods: periods.keys)
  end

  def self.refresh!(periods:)
    periods.each do |period|
      raise ArgumentError, "Unsupported leaderboard period" unless period.to_s.in?(self.periods)

      refresh_board!(scope_key: CITY_SCOPE, period: period)
      Neighborhood.find_each do |neighborhood|
        refresh_board!(scope_key: neighborhood.leaderboard_scope_key, period: period, neighborhood: neighborhood)
      end
    end
  end

  # The boards one check-in can move: the city's and its neighbourhood's, for
  # every period, all-time included now the app shows it. Cheap enough to run
  # after every counted cup, so nobody waits for the next full refresh to see
  # themselves ranked.
  def self.refresh_around!(neighborhood, periods: self.periods.keys)
    periods.each do |period|
      refresh_board!(scope_key: CITY_SCOPE, period: period)
      refresh_board!(scope_key: neighborhood.leaderboard_scope_key, period: period, neighborhood: neighborhood)
    end
  end

  def self.refresh_board!(scope_key:, period:, neighborhood: nil)
    %w[ cups shops ].each do |metric|
      values = values_for(period: period, metric: metric, neighborhood: neighborhood)
      transaction do
        where(scope_key: scope_key, period: period, metric: metric).delete_all
        values.each_with_index do |(user_id, value), index|
          create!(
            user_id: user_id,
            scope_key: scope_key,
            period: period,
            metric: metric,
            period_started_at: period_start(period),
            value: value,
            rank: index + 1,
            refreshed_at: Time.current
          )
        end
      end
    end
  end

  def self.values_for(period:, metric:, neighborhood:, user_ids: nil)
    start = period_start(period)
    cups = metric.to_s == "cups"
    source = cups ? CheckIn.verified.joins(:shop) : Stamp.joins(:shop, :first_check_in).merge(CheckIn.verified)
    source = source.where(shops: { neighborhood_id: neighborhood.id }) if neighborhood
    source = source.where(cups ? { check_ins: { occurred_at: start.. } } : { stamps: { earned_at: start.. } }) if start
    source = source.where(cups ? { check_ins: { user_id: user_ids } } : { stamps: { user_id: user_ids } }) if user_ids
    source.group(cups ? "check_ins.user_id" : "stamps.user_id").count.sort_by { |user_id, value| [ -value, user_id ] }.first(100)
  end

  # A board for a handful of people, counted on the spot rather than cut
  # from the city's top 100, so a friend ranked 140th in Addis still shows.
  def self.live_board(user_ids:, period:, metric:)
    now = Time.current
    values_for(period: period, metric: metric, neighborhood: nil, user_ids: user_ids).map.with_index(1) do |(user_id, value), rank|
      new(user_id: user_id, scope_key: CITY_SCOPE, period: period, metric: metric, value: value, rank: rank, refreshed_at: now)
    end
  end

  def self.period_start(period)
    case period.to_s
    when "week" then Time.current.beginning_of_week
    when "month" then Time.current.beginning_of_month
    end
  end
end
