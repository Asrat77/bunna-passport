# The Ctrl/Cmd+K search: people and cafés matching what was typed, rendered
# into the search dialog's Turbo frame.
class Console::SearchesController < Console::BaseController
  LIMIT = 8

  def show
    @query = params[:q].to_s.strip.first(100)
    people = User.search(@query).limit(LIMIT).map do |user|
      AdminKit::SearchResultsComponent::Hit.new(
        title: user.display_name,
        subtitle: [ "@#{user.handle}", user.trust_level.humanize, ("#{user.verified_check_ins_count} cups" if user.verified_check_ins_count.positive?) ].compact.join(" · "),
        href: console_user_path(user), icon: :people)
    end
    cafes = (@query.length >= 2 ? Shop.matching(@query).includes(:neighborhood).alphabetically.limit(LIMIT) : Shop.none).map do |shop|
      AdminKit::SearchResultsComponent::Hit.new(
        title: shop.name, subtitle: [ shop.neighborhood&.name, (shop.status.humanize unless shop.live?) ].compact.join(" · "),
        href: console_shop_path(shop), icon: :store)
    end

    render AdminKit::SearchResultsComponent.new(query: @query, groups: [
      AdminKit::SearchResultsComponent::Group.new(label: "People", hits: people),
      AdminKit::SearchResultsComponent::Group.new(label: "Cafés", hits: cafes)
    ]), layout: false
  end
end
