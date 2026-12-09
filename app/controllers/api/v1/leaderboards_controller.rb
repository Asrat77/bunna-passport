class Api::V1::LeaderboardsController < Api::V1::BaseController
  allow_unauthenticated_access

  def index
    period = params.fetch(:period, "week")
    metric = params.fetch(:metric, "cups")
    raise ActionController::BadRequest, "Unsupported leaderboard period" unless period.in?(LeaderboardEntry.periods)
    raise ActionController::BadRequest, "Unsupported leaderboard metric" unless metric.in?(LeaderboardEntry.metrics)

    scope = params.fetch(:scope, "city")
    scope_key = case scope
    when "city", "friends" then LeaderboardEntry::CITY_SCOPE
    when "neighborhood" then Neighborhood.find(params.require(:neighborhood_id)).leaderboard_scope_key
    else raise ActionController::BadRequest, "Unsupported leaderboard scope"
    end
    entries = LeaderboardEntry.where(
      scope_key: scope_key,
      period: period,
      metric: metric
    ).ranked.includes(:user)

    if scope == "friends"
      authenticate
      return if performed?

      entries = LeaderboardEntry.live_board(user_ids: Current.user.friend_ids_with_self, period: period, metric: metric)
      ActiveRecord::Associations::Preloader.new(records: entries, associations: :user).call
    else
      entries = entries.limit(100).to_a
    end
    cup_today_ids = User.ids_with_cup_today(entries.map(&:user_id))

    render_data(
      entries.map do |entry|
        {
          rank: entry.rank,
          value: entry.value,
          user: {
            id: entry.user_id,
            handle: entry.user.handle,
            display_name: entry.user.display_name,
            avatar_seed: entry.user.avatar_seed,
            avatar_traits: entry.user.avatar_traits,
            had_cup_today: entry.user.public_cup_status(cup_today_ids)
          }
        }
      end,
      meta: { refreshed_at: entries.map(&:refreshed_at).max&.iso8601 }
    )
  end
end
