require "test_helper"

# Someone away from a café can pick one for their first cup, and let the bot
# message them so the reminder reaches them.
class Api::V1::FirstCupTest < ActionDispatch::IntegrationTest
  test "picks a live café for the first cup, and can drop it again" do
    user = create_user

    patch api_v1_profile_path, params: { profile: { first_cup_shop_id: shops(:bole).id } }, headers: bearer_headers(user), as: :json
    assert_response :success
    assert_equal shops(:bole).id, response_json.dig("data", "first_cup", "shop_id")
    assert response_json.dig("data", "first_cup", "remind_at")

    patch api_v1_profile_path, params: { profile: { first_cup_shop_id: nil } }, headers: bearer_headers(user), as: :json
    assert_response :success
    assert_nil response_json.dig("data", "first_cup")
    assert_nil user.reload.first_cup_remind_at
  end

  test "won't plan a first cup at a café that isn't live" do
    user = create_user

    patch api_v1_profile_path, params: { profile: { first_cup_shop_id: shops(:hidden).id } }, headers: bearer_headers(user), as: :json

    assert_response :not_found
    assert_nil user.reload.first_cup_shop_id
  end

  test "the app reports that the person let the bot message them" do
    user = telegram_user
    assert_not user.bot_chat?

    patch api_v1_profile_path, params: { profile: { bot_chat: true } }, headers: bearer_headers(user), as: :json

    assert_response :success
    assert response_json.dig("data", "bot_chat")
    assert user.reload.bot_chat?
  end
end
