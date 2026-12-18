module Api::V1::Rendering
  extend ActiveSupport::Concern

  private
    def render_error(status, code, message, details = nil)
      body = { code: code, message: message }
      body[:details] = details if details.present?
      render json: body, status: status
    end

    def render_data(data, status: :ok, meta: nil, location: nil)
      body = { data: data }
      body[:meta] = meta if meta
      render json: body, status: status, location: location
    end

    def user_json(user)
      {
        id: user.id,
        handle: user.handle,
        display_name: user.display_name,
        trust_level: user.trust_level,
        verified_check_ins_count: user.verified_check_ins_count,
        stamps_count: user.stamps_count,
        home_neighborhood_id: user.home_neighborhood_id,
        avatar_seed: user.avatar_seed,
        avatar_traits: user.avatar_traits,
        had_cup_today: user.had_cup_today?,
        shares_cup_status: user.shares_cup_status,
        shares_visits: user.shares_visits,
        shares_highlights: user.shares_highlights,
        daily_nudges: user.daily_nudges,
        friend_updates: user.friend_updates,
        language: user.language,
        joined_at: user.created_at.iso8601,
        signup_source: user.signup_source,
        bot_chat: user.bot_chat?,
        first_cup: user.first_cup_shop_id && {
          shop_id: user.first_cup_shop_id,
          remind_at: user.first_cup_remind_at&.iso8601
        }
      }
    end

    # Someone else as a friend sees them: the profile picture and handle, never an
    # email or a Telegram id.
    def friend_json(user, cup_today_ids)
      {
        id: user.id,
        handle: user.handle,
        display_name: user.display_name,
        avatar_seed: user.avatar_seed,
        avatar_traits: user.avatar_traits,
        had_cup_today: user.public_cup_status(cup_today_ids),
        stamps_count: user.stamps_count,
        verified_check_ins_count: user.verified_check_ins_count
      }
    end

    # How friends reacted to a visit: a count per kind, and the viewer's own.
    # Counts only, so a friend can't see who else knows the person.
    def reactions_json(counts, mine)
      {
        counts: CheckInReaction::KINDS.filter_map { |kind| { kind: kind, count: counts[kind] } if counts[kind].to_i.positive? },
        mine: mine
      }
    end

    # Where a friend lands from an invite: the bot's Mini App with the token
    # as its start parameter, or the Mini App on this site when there's no bot
    # yet. A signup through it counts as "invite" in the weekly report, or as
    # `source` when given (a shared card's button says "card").
    def invite_url(user, source: nil)
      LaunchLink.url(base_url: request.base_url, invite: user.invite_token!, source: source)
    end

    def shop_json(shop, detailed: false)
      data = {
        id: shop.id,
        name: shop.name,
        name_am: shop.name_am,
        slug: shop.slug,
        neighborhood: {
          id: shop.neighborhood_id,
          name: shop.neighborhood.name,
          name_am: shop.neighborhood.name_am
        },
        landmark: shop.landmark,
        latitude: shop.latitude.to_f,
        longitude: shop.longitude.to_f,
        status: shop.status,
        price_band: shop.price_band,
        # How many people's reported prices set price_band; 0 means the
        # catalog or a moderator did.
        price_band_reports: shop.price_band_reports_count,
        attributes: shop.api_attributes,
        # In the catalog too, so a list can say "Open" without a request per shop.
        hours: hours_json(shop.hours),
        # How many reviews picked each quick tag, for "quiet" or "good for work" filters.
        review_tags: shop.review_tags,
        updated_at: shop.updated_at.iso8601(6)
      }
      return data unless detailed

      data.merge(
        check_ins_count: shop.check_ins_count,
        stamps_count: shop.stamps_count,
        photos: shop.photos.map { |photo| photo_json(photo) },
        # What's on the menu right now; lines a moderator switched off stay out.
        menu: shop.menu_items.select(&:available?).sort_by { |item| menu_sort_key(item) }.map { |item| menu_item_json(item) },
        merged_into_id: shop.merged_into_id,
        stamp: viewer_stamp_json(shop)
      )
    end

    def menu_item_json(item)
      { id: item.id, name: item.name, name_am: item.name_am, price_birr: item.price_birr, category: item.category }
    end

    def menu_sort_key(item)
      [ Shop::MenuItem::CATEGORIES.index(item.category), item.position, item.name, item.id ]
    end

    # The signed-in viewer's own standing at this shop, or nil for a stranger.
    def viewer_stamp_json(shop)
      stamp = Current.user&.stamps&.find_by(shop_id: shop.id)
      return nil unless stamp

      {
        level: stamp.level,
        earned_at: stamp.earned_at.iso8601,
        check_ins_count: stamp.check_ins_count,
        visits_to_next_level: stamp.visits_to_next_level
      }
    end

    def hours_json(hours)
      return { schedule: {}, freshness: "unknown", confirmed_at: nil } unless hours

      {
        schedule: hours.schedule,
        freshness: hours.freshness,
        confirmed_at: hours.confirmed_at.iso8601
      }
    end

    def photo_json(photo)
      {
        id: photo.id,
        caption: photo.caption,
        urls: {
          thumb: url_for(photo.image.variant(:thumb)),
          medium: url_for(photo.image.variant(:medium)),
          full: url_for(photo.image.variant(:full))
        }
      }
    end

    def contribution_json(contribution)
      {
        id: contribution.id,
        type: contribution.contributable_type,
        status: contribution.status,
        confirmation_count: contribution.confirmations.size,
        reviewed_at: contribution.reviewed_at&.iso8601,
        rejection_reason: contribution.rejection_reason,
        created_at: contribution.created_at.iso8601
      }
    end

    # The ceremony's extras ride only on the create response: the level this
    # visit reached and the badges it earned. A replay reports the same.
    def check_in_json(check_in, ceremony: false)
      data = {
        id: check_in.id,
        shop: {
          id: check_in.shop_id,
          name: check_in.shop.name,
          name_am: check_in.shop.name_am
        },
        status: check_in.public_status,
        rejection_code: check_in.rejected? ? check_in.flag_reason : nil,
        stamp_earned: check_in.earned_stamp?,
        stamp_level: check_in.user.stamps.find_by(shop_id: check_in.shop_id)&.level,
        distance_meters: check_in.distance_meters,
        drink: check_in.drink,
        rating: check_in.rating,
        note: check_in.note,
        tags: check_in.tags,
        price_birr: check_in.price_birr,
        occurred_at: check_in.occurred_at.iso8601
      }
      return data unless ceremony

      data.merge(
        level_reached: check_in.level_reached,
        badges_earned: check_in.awards.includes(:badge).order(:id).map { |award| badge_json(award.badge, earned_at: award.earned_at) }
      )
    end

    def badge_json(badge, earned_at:, progress: nil)
      data = {
        id: badge.id,
        slug: badge.slug,
        name: badge.name,
        description: badge.description,
        artwork_key: badge.artwork_key,
        tier: badge.tier,
        threshold: badge.threshold,
        earned_at: earned_at&.iso8601
      }
      data[:challenge] = challenge_json(badge) if badge.challenge?
      progress.nil? ? data : data.merge(progress: progress)
    end

    # A list challenge sends every café on its list; an area challenge sends
    # only the cafés the viewer has stamped so far, since any café in the
    # neighbourhood counts.
    def challenge_json(badge)
      visited = Current.user ? badge.challenge_shop_ids_visited_by(Current.user).to_set : Set.new
      shops = badge.area_challenge? ? Shop.where(id: visited.to_a) : badge.challenge_shops
      data = {
        starts_at: badge.starts_at.iso8601,
        ends_at: badge.ends_at.iso8601,
        shops: shops.sort_by(&:name).map do |shop|
          { id: shop.id, name: shop.name, name_am: shop.name_am, visited: visited.include?(shop.id) }
        end
      }
      return data unless badge.area_challenge?

      area = badge.neighborhood
      data.merge(neighborhood: { id: area.id, name: area.name, name_am: area.name_am })
    end
end
