require "test_helper"

class Api::V1::PeopleTest < ActionDispatch::IntegrationTest
  setup do
    @viewer = create_user
    @person = create_user(display_name: "Abebe", avatar_seed: "abebe")
  end

  test "a profile shows public details and earned badges, never private ones" do
    Award.create!(user: @person, badge: badges(:first_cup), earned_at: 1.day.ago)

    get api_v1_person_path(@person), headers: bearer_headers(@viewer), as: :json
    assert_response :success
    data = response_json["data"]
    assert_equal @person.handle, data["handle"]
    assert_equal "Abebe", data["display_name"]
    assert_equal "newcomer", data["trust_level"]
    assert_equal "none", data["relationship"]
    assert_equal [ "first-check-in" ], data["badges"].pluck("slug")
    assert_match(/\A\d{4}-\d{2}-01\z/, data["joined_on"])
    %w[ email_address telegram_user_id home_neighborhood_id shares_visits language signup_source ].each do |key|
      assert_not data.key?(key), "#{key} leaked"
    end
  end

  test "strangers see only reviews from before today, friends see the month's visits" do
    old = visit(@person, at: 3.days.ago, rating: 4, note: "Good macchiato")
    plain = visit(@person, at: 2.days.ago)
    today = visit(@person, at: 1.minute.ago, rating: 5)

    get api_v1_person_path(@person), headers: bearer_headers(@viewer), as: :json
    activity = response_json.dig("data", "activity")
    assert_equal "reviews", activity["kind"]
    assert_equal [ old.id ], activity["items"].pluck("id")
    assert_equal "Good macchiato", activity["items"].sole["note"]
    assert_not activity["items"].sole.key?("occurred_at")

    Friendship.connect!(@viewer, @person)
    get api_v1_person_path(@person), headers: bearer_headers(@viewer), as: :json
    assert_equal "friend", response_json.dig("data", "relationship")
    activity = response_json.dig("data", "activity")
    assert_equal "visits", activity["kind"]
    assert_equal [ today.id, plain.id, old.id ], activity["items"].pluck("id")
  end

  test "turning off visit sharing hides activity from everyone but yourself" do
    visit(@person, at: 3.days.ago, rating: 4)
    Friendship.connect!(@viewer, @person)
    @person.update!(shares_visits: false, shares_cup_status: false)

    get api_v1_person_path(@person), headers: bearer_headers(@viewer), as: :json
    assert_equal({ "kind" => "hidden", "items" => [] }, response_json.dig("data", "activity"))
    assert_nil response_json.dig("data", "had_cup_today")

    get api_v1_person_path(@person), headers: bearer_headers(@person), as: :json
    assert_equal "self", response_json.dig("data", "relationship")
    assert_equal 1, response_json.dig("data", "activity", "items").size
  end

  test "coffee favorites show until the person turns them off" do
    CheckIn.record!(user: @person, shop: shops(:bole), idempotency_key: SecureRandom.uuid, drink: "Macchiato",
      latitude: shops(:bole).latitude, longitude: shops(:bole).longitude, accuracy_meters: 10)

    get api_v1_person_path(@person), headers: bearer_headers(@viewer), as: :json
    highlights = response_json.dig("data", "highlights")
    assert_equal shops(:bole).id, highlights.dig("favorite_cafe", "shop", "id")
    assert_equal "Macchiato", highlights.dig("favorite_drink", "name")
    assert_equal shops(:bole).neighborhood_id, highlights.dig("top_area", "id")
    assert_equal 1, highlights["current_weeks"]
    assert_equal true, highlights["shared"]

    patch api_v1_profile_path, params: { profile: { shares_highlights: false } }, headers: bearer_headers(@person), as: :json
    assert_equal false, response_json.dig("data", "shares_highlights")

    get api_v1_person_path(@person), headers: bearer_headers(@viewer), as: :json
    assert_nil response_json.dig("data", "highlights")

    get api_v1_person_path(@person), headers: bearer_headers(@person), as: :json
    assert_equal false, response_json.dig("data", "highlights", "shared")
  end

  test "a hidden review says nothing on the profile" do
    check_in = visit(@person, at: 3.days.ago, rating: 1, note: "rude")
    check_in.update_columns(review_hidden_at: Time.current)

    get api_v1_person_path(@person), headers: bearer_headers(@viewer), as: :json
    assert_empty response_json.dig("data", "activity", "items")

    Friendship.connect!(@viewer, @person)
    get api_v1_person_path(@person), headers: bearer_headers(@viewer), as: :json
    item = response_json.dig("data", "activity", "items").sole
    assert_nil item["note"]
    assert_nil item["rating"]
  end

  test "needs a sign-in and a real person" do
    get api_v1_person_path(@person), as: :json
    assert_response :unauthorized

    get api_v1_person_path(id: 0), headers: bearer_headers(@viewer), as: :json
    assert_response :not_found
  end

  private
    def visit(user, at:, rating: nil, note: nil)
      CheckIn.create!(user: user, shop: shops(:bole), idempotency_key: SecureRandom.uuid, occurred_at: at,
        latitude: shops(:bole).latitude, longitude: shops(:bole).longitude, accuracy_meters: 10, distance_meters: 0,
        status: :verified, rating: rating, note: note)
    end
end
