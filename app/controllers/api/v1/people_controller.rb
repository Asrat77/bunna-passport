class Api::V1::PeopleController < Api::V1::BaseController
  ACTIVITY_LIMIT = 10

  # Someone's public page, opened by tapping their handle on a board, a
  # review or the friends feed. It shows what they already show elsewhere:
  # their picture, name, standing, tallies and badges. Never an email, a
  # Telegram id, a home area, a time of day or coordinates.
  #
  # Recent activity follows the feed's rules. Friends see the last month of
  # verified visits; anyone else sees only public reviews from before today's
  # coffee day, so a profile can't say where someone is right now. Someone who
  # turned off visit sharing shows none to anyone but themselves, and the
  # favorites card (shares_highlights) has its own switch.
  def show
    person = User.find(params[:id])
    relationship = relationship_to(person)
    cup_today_ids = User.ids_with_cup_today([ person.id ])

    render_data(
      friend_json(person, cup_today_ids).merge(
        trust_level: person.trust_level,
        joined_on: person.created_at.in_time_zone(User::COFFEE_DAY_ZONE).to_date.beginning_of_month.iso8601,
        relationship: relationship,
        badges: earned_badges(person),
        highlights: highlights_json(person, relationship),
        activity: activity_json(person, relationship)
      )
    )
  end

  private
    def relationship_to(person)
      return "self" if person == Current.user

      Current.user.friendships.exists?(friend_id: person.id) ? "friend" : "none"
    end

    # Earned badges only, without a challenge's café list: that list says
    # which cafés the viewer has visited, which means nothing here.
    def earned_badges(person)
      awarded = person.awards.index_by(&:badge_id)
      Badge.where(id: awarded.keys).in_display_order.map do |badge|
        badge_json(badge, earned_at: awarded[badge.id].earned_at).except(:challenge)
      end
    end

    # Favorites and habits, or nil once someone has turned them off. You
    # always see your own, with whether others do.
    def highlights_json(person, relationship)
      return nil if relationship != "self" && !person.shares_highlights?

      Stats::Personal.new(person).highlights.merge(shared: person.shares_highlights?)
    end

    def activity_json(person, relationship)
      if relationship != "self" && !person.shares_visits?
        return { kind: "hidden", items: [] }
      end

      kind = relationship == "none" ? "reviews" : "visits"
      check_ins = activity_scope(person, kind).limit(ACTIVITY_LIMIT).includes(shop: :neighborhood).to_a
      stamps = Stamp.where(first_check_in_id: check_ins.map(&:id)).pluck(:first_check_in_id).to_set

      { kind: kind, items: check_ins.map { |check_in| activity_item_json(check_in, stamps) } }
    end

    def activity_scope(person, kind)
      now = Time.current
      if kind == "reviews"
        person.check_ins.reviews.where(occurred_at: ...User.coffee_day_start(now)).reorder(occurred_at: :desc, id: :desc)
      else
        person.check_ins.verified.where(occurred_at: (now - CheckIn::FEED_WINDOW)..now).reverse_chronologically
      end
    end

    # A visit as the feed shows it: the coffee day, never the time. What a
    # moderator hid after a report stays hidden here too.
    def activity_item_json(check_in, stamps)
      said = check_in.review_hidden_at.nil?
      {
        id: check_in.id,
        shop: {
          id: check_in.shop_id,
          name: check_in.shop.name,
          name_am: check_in.shop.name_am,
          neighborhood: { id: check_in.shop.neighborhood_id, name: check_in.shop.neighborhood.name, name_am: check_in.shop.neighborhood.name_am }
        },
        coffee_day: User.coffee_day_start(check_in.occurred_at).to_date.iso8601,
        stamp_earned: stamps.include?(check_in.id),
        drink: check_in.drink,
        rating: said ? check_in.rating : nil,
        note: said ? check_in.note.presence : nil,
        tags: said ? Array(check_in.tags) : []
      }
    end
end
