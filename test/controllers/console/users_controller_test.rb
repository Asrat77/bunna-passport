require "test_helper"

class Console::UsersControllerTest < ActionDispatch::IntegrationTest
  setup { sign_in_as users(:two) }

  test "searches, filters by trust level and counts each level" do
    get console_users_path(q: "first")
    assert_response :success
    assert_select ".ak-table td .ak-person__name", text: "First Drinker"
    assert_select ".ak-table td .ak-person__name", text: "Second Drinker", count: 0

    get console_users_path(trust_level: "moderator")
    assert_select ".ak-table td .ak-person__name > span:first-child", text: "Second Drinker"
    assert_select ".ak-chip[aria-current=page]", text: /Moderator\s*1/
  end

  test "says when no one matches" do
    get console_users_path(q: "nobody-like-this")
    assert_select ".ak-empty__title", text: /No one matches/
  end

  test "pages the list" do
    55.times { |i| create_user(display_name: "Paged #{i}") }

    get console_users_path(q: "Paged")
    assert_select ".ak-table__wide tbody tr", count: Console::UsersController::PER_PAGE
    assert_select ".ak-pager", text: /55 people/

    get console_users_path(q: "Paged", page: 2)
    assert_select ".ak-table__wide tbody tr", count: 5
  end

  test "exports the filtered list as CSV, without emails, and records it" do
    get console_users_path(trust_level: "newcomer", format: :csv)

    assert_equal "text/csv", response.media_type
    assert_includes response.body, "first_drinker"
    assert_not_includes response.body, "one@example.com"
    assert_equal "user.exported", AuditEvent.newest_first.first.action
  end

  test "shows a person's activity, account and history" do
    users(:one).grant_trust!(:regular, by: users(:two), reason: "Met at launch")

    get console_user_path(users(:one))
    assert_response :success
    assert_select ".ak-crumbs [aria-current=page]", text: "First Drinker"
    assert_select ".ak-facts dd", text: "one@example.com"
    assert_select ".audit-reason", text: "“Met at launch”"
  end

  test "changing a trust level needs a reason" do
    patch console_user_path(users(:one)), params: { user: { trust_level: "curator", reason: " " } }

    assert_redirected_to console_user_path(users(:one))
    assert users(:one).reload.newcomer?
    assert_empty AuditEvent.about(users(:one))

    patch console_user_path(users(:one)), params: { user: { trust_level: "curator", reason: "Founding curator" } }
    assert users(:one).reload.curator?
    assert_equal "Founding curator", AuditEvent.about(users(:one)).sole.reason
  end

  test "is for moderators only" do
    sign_in_as users(:one)
    get console_users_path

    assert_response :forbidden
  end
end
