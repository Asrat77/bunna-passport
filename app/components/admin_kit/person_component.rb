# A person (or anything with a name) in a cell: a small square avatar with
# their initials on a colour picked from their id, the name, and a mono
# second line (a handle). Links to `href` when given. `tag:` adds a small
# label after the name ("Mod", "Owner").
module AdminKit
  class PersonComponent < BaseComponent
    def initialize(name:, id: nil, sub: nil, href: nil, image_url: nil, tag: nil, size: :md)
      @name = name.presence || "Unknown"
      @id = id
      @sub = sub
      @href = href
      @image_url = image_url
      @tag = binding.local_variable_get(:tag)
      @size = size
    end

    def call
      body = safe_join([
        tag.span(avatar, class: "ak-person__avatar", style: "--ak-hue: #{hue}", "aria-hidden": "true"),
        tag.span(class: "ak-person__text") do
          safe_join([
            tag.span(class: "ak-person__name") { safe_join([ tag.span(@name), (tag.span(@tag, class: "ak-tag") if @tag) ].compact) },
            (tag.span(@sub, class: "ak-person__sub") if @sub.present? && @size == :md)
          ].compact)
        end
      ])
      classes = class_names("ak-person", "ak-person--sm": @size == :sm)
      @href ? link_to(body, @href, class: classes) : tag.span(body, class: classes)
    end

    private
      def avatar
        return image_tag(@image_url, alt: "", loading: "lazy") if @image_url

        @name.split(/[\s_@.-]+/).compact_blank.first(2).map { |part| part[0] }.join.upcase.presence || "?"
      end

      def hue
        Zlib.crc32((@id || @name).to_s) % 360
      end
  end
end
