# What the search endpoint renders: groups of hits, each a link with a title,
# a muted line and an icon, inside the dialog's Turbo frame.
module AdminKit
  class SearchResultsComponent < BaseComponent
    Hit = Data.define(:title, :subtitle, :href, :icon)
    Group = Data.define(:label, :hits)

    def initialize(query:, groups:)
      @query = query
      @groups = groups.reject { |group| group.hits.empty? }
    end

    def call
      helpers.turbo_frame_tag(SearchDialogComponent::FRAME) do
        if @query.blank?
          tag.p("Type a name, @handle, email, Telegram id or café.", class: "ak-search__hint")
        elsif @groups.empty?
          tag.p("Nothing matches “#{@query}”.", class: "ak-search__hint")
        else
          safe_join(@groups.map { |group| render_group(group) })
        end
      end
    end

    private
      def render_group(group)
        tag.section(class: "ak-search__group") do
          safe_join([
            tag.h3(group.label, class: "ak-label"),
            tag.ul(safe_join(group.hits.map { |hit| render_hit(hit) }))
          ])
        end
      end

      def render_hit(hit)
        tag.li do
          link_to(hit.href, class: "ak-search__hit", data: { turbo_frame: "_top", admin_kit__search_target: "hit" }) do
            safe_join([
              icon(hit.icon),
              tag.span(safe_join([ tag.strong(hit.title), (tag.small(hit.subtitle) if hit.subtitle.present?) ].compact)),
              icon(:chevron_right, size: 14, class: "ak-search__go")
            ])
          end
        end
      end
  end
end
