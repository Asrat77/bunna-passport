require "open3"

# The image a user shares after a check-in: their passport stamp for the shop
# on cream passport paper, their profile picture "after coffee" under their
# first name, and the wordmark. It carries no time of day or coordinates (see
# the share card plan), and with the picture hidden, no name either.
#
# Two sizes from one layout: a 4:5 post for chats and feeds, and a 9:16 story
# for Telegram, Instagram and TikTok stories. Rendered by librsvg's
# rsvg-convert with the fonts in vendor/fonts/share_card. It runs as its own
# process because Active Storage blocks libvips' SVG loader in this one, which
# keeps uploaded SVGs away from librsvg; the cards are SVG we wrote ourselves.
class ShareCard
  class RenderError < StandardError; end

  # Bump when the layout or the fonts change, so stored cards are drawn
  # again on their next share. 2: redraw cards stored while the fonts were
  # WOFF, which drew every Amharic letter as a box in production.
  # 3: the picture's label names the person ("Fitsum, after coffee") in
  # their app language instead of "You, after coffee".
  VERSION = 3

  # Fingerprint of vendor/fonts/share_card. Cards are kept (ShareImage,
  # InviteCard's cache), so a font change only shows on old cards after a
  # VERSION bump; ShareCard::FontsTest fails until both are updated.
  FONTS_DIGEST = "57a2cb72913f2571".freeze

  FORMATS = {
    "post" => { width: 1080, height: 1350, header_y: 110, stamp_y: 540, stamp_size: 720, doodle: [ 710, 850 ], footer_y: 1250 },
    # Stories keep clear of the top 250px and bottom 340px, where Instagram,
    # TikTok and Telegram draw their own controls.
    "story" => { width: 1080, height: 1920, header_y: 300, stamp_y: 760, stamp_size: 760, doodle: [ 400, 1150 ], footer_y: 1575 }
  }.freeze

  PAPER = "#F6F0E6".freeze
  RAISED = "#FFFBF5".freeze
  BORDER = "#E2D5C3".freeze
  INK = "#341B11".freeze
  MUTED = "#6B5A4C".freeze

  LANGUAGES = %w[en am].freeze

  # Longer first names are cut, so the label fits on the picture's card.
  NAME_LIMIT = 14

  attr_reader :check_in, :format, :language

  def initialize(check_in, format: "post", doodle: true, language: "en")
    raise ArgumentError, "unknown share card format #{format.inspect}" unless FORMATS.key?(format.to_s)

    @check_in = check_in
    @format = format.to_s
    @doodle = doodle
    @language = LANGUAGES.include?(language.to_s) ? language.to_s : "en"
  end

  # This stamp's place in the user's passport: 12 means their twelfth shop.
  def stamp_number
    earned = user.stamps.find_by(shop: shop)&.earned_at || check_in.occurred_at
    user.stamps.where(earned_at: ..earned).count.clamp(1..)
  end

  # The label under the profile picture: "Fitsum, after coffee". Friends
  # seeing a story know who it is, which "You" never told them.
  def doodle_label
    language == "am" ? "#{first_name}፣ ከቡና በኋላ" : "#{first_name}, after coffee"
  end

  # Changes whenever the picture on the card would: a new face, name or
  # language. A stored card is drawn again when it does.
  def doodle_digest
    Digest::SHA256.hexdigest([ user.avatar_digest, doodle_label ].join(":"))[0, 16]
  end

  def width = layout[:width]
  def height = layout[:height]

  def to_svg
    <<~SVG
      <svg xmlns="http://www.w3.org/2000/svg" width="#{width}" height="#{height}" viewBox="0 0 #{width} #{height}">
        <rect width="#{width}" height="#{height}" fill="#{PAPER}"/>
        #{security_lines}
        <text x="80" y="#{layout[:header_y]}" font-family="Geist Mono, Noto Sans Ethiopic, monospace" font-size="30" letter-spacing="4" fill="#{MUTED}">#{escape(neighborhood_line)}</text>
        <text x="#{width - 80}" y="#{layout[:header_y]}" text-anchor="end" font-family="Geist Mono, monospace" font-size="30" letter-spacing="4" fill="#{MUTED}">STAMP №#{stamp_number}</text>
        #{stamp}
        #{doodle}
        #{footer}
      </svg>
    SVG
  end

  # Telegram wants a JPEG behind an inline photo result's photo_url. iPhone
  # Telegram drew our PNG cards in a Share Message preview as their top
  # strip and then black (Android drew them whole), so every card Telegram
  # fetches goes out as a JPEG. No chroma subsampling, so the dither's
  # single pixels and the small type stay crisp.
  def self.jpeg_from(png, background: [ 255, 255, 255 ])
    require "vips"
    image = Vips::Image.new_from_buffer(png, "")
    image = image.flatten(background: background) if image.has_alpha?
    image.jpegsave_buffer(Q: 90, subsample_mode: :off, strip: true)
  rescue Vips::Error => error
    raise RenderError, "JPEG conversion failed: #{error.message}"
  end

  def to_png
    png, error, status = Open3.capture3("rsvg-convert", "--format=png", stdin_data: to_svg, binmode: true)
    raise RenderError, "rsvg-convert failed: #{error.strip}" unless status.success?

    png
  rescue Errno::ENOENT
    raise RenderError, "rsvg-convert is not installed (apt package librsvg2-bin)"
  end

  private
    def layout
      FORMATS.fetch(@format)
    end

    def shop
      check_in.shop
    end

    def user
      check_in.user
    end

    def neighborhood_line
      "#{shop.neighborhood.name.upcase} · #{shop.neighborhood.name_am}"
    end

    def stamp
      size = layout[:stamp_size]
      scale = size.fdiv(ShareCard::InkStamp::VIEWBOX)
      rotation = ShareCard::InkStamp.rotation(shop.id)
      ink = ShareCard::InkStamp.new(
        name: shop.name,
        amharic: [ shop.second_name, shop.neighborhood.name_am ].compact_blank.join(" · "),
        date: ShareCard::InkStamp.date(check_in.occurred_at.in_time_zone(User::COFFEE_DAY_ZONE))
      )
      <<~SVG
        <g transform="translate(#{width / 2} #{layout[:stamp_y]}) rotate(#{rotation}) translate(#{-size / 2.0} #{-size / 2.0}) scale(#{scale.round(5)})">
          #{ink.to_svg}
        </g>
      SVG
    end

    # The first word of the display name ("Fitsum" from "Fitsum G/anania"),
    # or the @handle when there's no name to use.
    def first_name
      name = user.display_name.to_s.split.first.to_s
      name = "@#{user.handle}" if name.blank?
      name.length > NAME_LIMIT ? "#{name.first(NAME_LIMIT - 1)}…" : name
    end

    # Bold 26px fits about 20 characters across the picture's card; longer
    # labels get smaller type rather than running off its edges.
    def doodle_label_size
      [ 26, (26 * 20.0 / doodle_label.length).floor ].min.clamp(18..)
    end

    # The user's profile picture, awake, on a small tilted card: "Fitsum, after coffee".
    def doodle
      return "" unless @doodle

      x, y = layout[:doodle]
      face = ShareCard::Doodle.new(user.avatar_seed_or_default, "awake", user.avatar_traits)
      <<~SVG
        <g transform="translate(#{x} #{y}) rotate(-6 140 170)">
          <rect x="0" y="0" width="280" height="340" rx="28" fill="#{RAISED}" stroke="#{BORDER}" stroke-width="2"/>
          <g transform="translate(25 24) scale(2.3)">
            #{face.to_svg}
          </g>
          <text x="140" y="306" text-anchor="middle" font-family="Geist, Noto Sans Ethiopic, sans-serif" font-weight="700" font-size="#{doodle_label_size}" fill="#{INK}">#{escape(doodle_label)}</text>
        </g>
      SVG
    end

    def footer
      y = layout[:footer_y]
      link = bot_link && %(<text x="#{width / 2}" y="#{y + 46}" text-anchor="middle" font-family="Geist Mono, monospace" font-size="26" letter-spacing="2" fill="#{MUTED}">#{escape(bot_link)}</text>)
      <<~SVG
        <text x="#{width / 2}" y="#{y}" text-anchor="middle" font-family="Geist, Noto Serif Ethiopic, sans-serif" font-weight="700" font-size="38" letter-spacing="3" fill="#{INK}">BUNNA PASSPORT · ቡና ፓስፖርት</text>
        #{link}
      SVG
    end

    def bot_link
      username = ENV["TELEGRAM_BOT_USERNAME"].presence
      username && "t.me/#{username.delete_prefix('@')}"
    end

    # The faint wavy lines of the passport page.
    def security_lines
      waves = (0...(height / 90)).map do |row|
        y = 60 + row * 90
        %(<path d="M0 #{y} Q #{width / 4} #{y - 14} #{width / 2} #{y} T #{width} #{y}" fill="none" stroke="#{BORDER}" stroke-width="1.5" opacity="0.55"/>)
      end
      waves.join("\n")
    end

    def escape(text)
      ERB::Util.html_escape(text)
    end
end
