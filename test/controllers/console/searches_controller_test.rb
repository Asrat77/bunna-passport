require "test_helper"

class Console::SearchesControllerTest < ActionDispatch::IntegrationTest
  setup { sign_in_as users(:two) }

  test "finds people by handle, name or email and cafés by name" do
    get console_search_path(q: "@first_drinker")
    assert_select "turbo-frame#ak-search-results .ak-search__hit", text: /First Drinker/

    get console_search_path(q: "one@example")
    assert_select ".ak-search__hit", text: /First Drinker/

    get console_search_path(q: shops(:bole).name.first(5))
    assert_select ".ak-search__hit[href=?]", console_shop_path(shops(:bole))
  end

  test "finds a person by Telegram id" do
    users(:one).update!(telegram_user_id: 5550001)

    get console_search_path(q: "5550001")
    assert_select ".ak-search__hit[href=?]", console_user_path(users(:one))
  end

  test "says when nothing matches" do
    get console_search_path(q: "zzzz-nobody")
    assert_select ".ak-search__hint", text: /Nothing matches/
  end

  test "is for moderators only" do
    sign_in_as users(:one)
    get console_search_path(q: "first")

    assert_response :forbidden
  end
end
