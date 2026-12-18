class Api::V1::ProfilesController < Api::V1::BaseController
  def show
    render_data(user_json(Current.user))
  end

  def update
    profile = params.expect(profile: [ :avatar_seed, :shares_cup_status, :shares_visits, :shares_highlights, :daily_nudges, :friend_updates, :language, :first_cup_shop_id, :bot_chat, avatar_traits: {} ])
    changes = profile.to_h.except("first_cup_shop_id", "bot_chat")

    User.transaction do
      Current.user.update!(changes)
      plan_first_cup(profile) if profile.key?(:first_cup_shop_id)
      # The app asked Telegram for permission to message this person and they
      # said yes. If that's wrong, the first message fails and stops the chat.
      Current.user.start_bot_chat! if ActiveModel::Type::Boolean.new.cast(profile[:bot_chat])
    end
    render_data(user_json(Current.user))
  end

  private
    def plan_first_cup(profile)
      id = profile[:first_cup_shop_id].presence
      Current.user.plan_first_cup!(id && Shop.live.find(id))
    end
end
