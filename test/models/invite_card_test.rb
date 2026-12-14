require "test_helper"

class InviteCardTest < ActiveSupport::TestCase
  test "names the sender and escapes their handle" do
    svg = InviteCard.new(User.new(handle: "a<b", avatar_seed: "x")).to_svg

    assert_includes svg, "@a&lt;b"
    assert_includes svg, "invitation."
    assert Nokogiri::XML(svg) { |config| config.strict }.errors.empty?
  end

  test "speaks the sender's language unless the app asks for another" do
    user = User.new(handle: "abebe", avatar_seed: "x", language: "am")

    assert_equal "am", InviteCard.new(user).language
    assert_includes InviteCard.new(user).to_svg, "ግብዣውን ይቀበሉ"
    assert_equal "en", InviteCard.new(user, language: "en").language
    assert_equal "en", InviteCard.new(User.new(handle: "x"), language: "fr").language
  end

  test "draws Dark Roast unless the sender's phone is light" do
    user = User.new(handle: "abebe", avatar_seed: "x")

    assert_includes InviteCard.new(user).to_svg, InviteCard::PALETTES["dark"][:ground]
    assert_includes InviteCard.new(user, theme: "light").to_svg, InviteCard::PALETTES["light"][:ground]
    assert_equal "dark", InviteCard.new(user, theme: "<script>").theme
  end

  test "a long handle drops its tag and shrinks its line to fit" do
    svg = InviteCard.new(User.new(handle: "a" * 30, avatar_seed: "x"), language: "am").to_svg

    assert_equal 1, svg.scan("@#{'a' * 30}").size
    assert_match(/font-size="(2\d|1\d)"[^>]*>@a{30} ወደ/, svg)
  end

  test "each theme and language is cached on its own" do
    user = User.new(handle: "abebe", avatar_seed: "x")
    keys = %w[dark light].product(%w[en am]).map { |theme, language| InviteCard.new(user, theme:, language:).cache_key }

    assert_equal 4, keys.uniq.size
  end
end
