# The picture on a friend invite sent to a Telegram chat. It borrows the
# Mini App's check-in ceremony: the dithered clay ridge across the top, the
# sender's profile picture pressed onto it like a fresh stamp, then the
# invite screen's own headline ("A coffee / invitation.") over the
# passport endpaper's guilloche, and the dock's glossy clay pill pointing
# down at Telegram's Accept button. It's what makes the invite look like an
# invite from an app rather than a bare link.
#
# Drawn in the sender's theme (Dark Roast or Modern Ceremony) and language,
# which the Mini App sends along, with rsvg-convert and ShareCard's fonts.
class InviteCard
  # Bump when the layout or the fonts change, so cached cards are drawn
  # again (and Telegram fetches the new picture, see InvitesController).
  # 2: redraw cards cached while Amharic still drew as boxes.
  # 3: the ridge redesign, in two themes and two languages.
  # 4: served to Telegram as a JPEG (iPhones drew the PNG half black).
  VERSION = 4

  WIDTH = 1080
  HEIGHT = 1080

  # Handles up to this length also ride on a tag beside the portrait.
  HANDLE_TAG_MAX = 16

  THEMES = %w[dark light].freeze
  LANGUAGES = %w[en am].freeze

  # Dark is Mocha (docs/DESIGN.md §2.2.1); light is Modern Ceremony paper.
  PALETTES = {
    "dark" => {
      ground: "#0B0A09", ink: "#F7F3EF", muted: "#A8A09A", faint: "#8E8781",
      accent: "#D4917A", waves: "#D4917A", waves_opacity: 0.11,
      rosette: "#F3B542", rosette_opacity: 0.22, slot: "#3A3431", hairline: "#F7F3EF"
    },
    "light" => {
      ground: "#F6F0E6", ink: "#22140F", muted: "#665047", faint: "#8A7568",
      accent: "#872F1D", waves: "#872F1D", waves_opacity: 0.10,
      rosette: "#D99A24", rosette_opacity: 0.30, slot: "#C9B8A4", hairline: "#22140F"
    }
  }.freeze

  # The words, from the Mini App's reviewed strings (web/src/i18n/miniapp.ts:
  # invite.title / invite.titleB / invite.fromNew / friends.inviteButton).
  WORDS = {
    "en" => { title: "A coffee", title_b: "invitation.", from: "from %s", button: "Accept invite", slots: "YOUR FIRST STAMPS" },
    "am" => { title: "የቡና", title_b: "ግብዣ።", from: "%s ወደ ቡና ፓስፖርት ጋብዞዎታል", button: "ግብዣውን ይቀበሉ", slots: "የመጀመሪያ ማህተሞችዎ" }
  }.freeze

  # web/src/assets/dither-ridge-240.png, scaled 5x with nearest neighbour so
  # the pixels stay square without relying on image-rendering support.
  RIDGE_PATH = Rails.root.join("vendor/images/invite_card/ridge-5x.png")
  RIDGE_WIDTH = 1300
  RIDGE_HEIGHT = 800

  attr_reader :user, :theme, :language

  def initialize(user, theme: "dark", language: nil)
    @user = user
    @theme = THEMES.include?(theme.to_s) ? theme.to_s : "dark"
    language = (language.presence || user.language).to_s
    @language = LANGUAGES.include?(language) ? language : "en"
  end

  # Rendering takes a moment, so keep the PNG until the person changes their
  # picture or handle.
  def self.png_for(user, theme: "dark", language: nil)
    card = new(user, theme:, language:)
    Rails.cache.fetch(card.cache_key, expires_in: 30.days) { card.to_png }
  end

  # The same card as a JPEG, which is what Telegram fetches (see
  # ShareCard.jpeg_from).
  def self.jpeg_for(user, theme: "dark", language: nil)
    card = new(user, theme:, language:)
    Rails.cache.fetch([ *card.cache_key, "jpg" ], expires_in: 30.days) { card.to_jpeg }
  end

  def cache_key
    [ "invite_card", VERSION, user.id, user.handle, user.avatar_digest, theme, language ]
  end

  def to_jpeg
    ShareCard.jpeg_from(to_png, background: PALETTES.fetch(theme).fetch(:ground).delete("#").scan(/../).map(&:hex))
  end

  def self.ridge_data_uri
    @ridge_data_uri ||= "data:image/png;base64,#{Base64.strict_encode64(File.binread(RIDGE_PATH))}"
  end

  def to_svg
    <<~SVG
      <svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="#{WIDTH}" height="#{HEIGHT}" viewBox="0 0 #{WIDTH} #{HEIGHT}">
        #{defs}
        <rect width="#{WIDTH}" height="#{HEIGHT}" fill="#{c(:ground)}"/>
        #{guilloche}
        #{rosette}
        <image x="-150" y="-95" width="#{RIDGE_WIDTH}" height="#{RIDGE_HEIGHT}" clip-path="url(#sky)" xlink:href="#{self.class.ridge_data_uri}"/>
        #{masthead}
        #{portrait}
        #{headline}
        #{stamp_slots}
        #{accept_pill}
      </svg>
    SVG
  end

  def to_png
    png, error, status = Open3.capture3("rsvg-convert", "--format=png", stdin_data: to_svg, binmode: true)
    raise ShareCard::RenderError, "rsvg-convert failed: #{error.strip}" unless status.success?

    png
  rescue Errno::ENOENT
    raise ShareCard::RenderError, "rsvg-convert is not installed (apt package librsvg2-bin)"
  end

  private
    def c(name) = PALETTES.fetch(theme).fetch(name)
    def words = WORDS.fetch(language)
    def amharic? = language == "am"

    def handle
      "@#{user.handle}"
    end

    def defs
      <<~SVG
        <defs>
          <linearGradient id="pill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stop-color="#C0563C"/>
            <stop offset="0.55" stop-color="#9A3A24"/>
            <stop offset="1" stop-color="#7A2A18"/>
          </linearGradient>
          <linearGradient id="pill-gloss" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stop-color="#FFFFFF" stop-opacity="0.38"/>
            <stop offset="1" stop-color="#FFFFFF" stop-opacity="0"/>
          </linearGradient>
          <clipPath id="sky"><rect y="96" width="#{WIDTH}" height="494"/></clipPath>
          <radialGradient id="glow" cx="0.5" cy="0.5" r="0.5">
            <stop offset="0" stop-color="#F3B542" stop-opacity="#{theme == 'dark' ? 0.28 : 0.22}"/>
            <stop offset="1" stop-color="#F3B542" stop-opacity="0"/>
          </radialGradient>
        </defs>
      SVG
    end

    # The endpaper's linework: bands of fine waves, seeded so every card has
    # the same ones.
    def guilloche
      rnd = Random.new(20_261_214)
      d = +""
      [ 470, 690, 900 ].each do |base|
        amp = 14 + rnd.rand * 14
        freq = 0.0045 + rnd.rand * 0.0035
        drift = 0.9 + rnd.rand * 0.8
        11.times do |line|
          points = (-12..(WIDTH + 12)).step(12).map do |x|
            y = base + line * 8.5 + Math.sin(x * freq + line * drift * 0.3) * amp + Math.sin(x * freq * 2.7 + line * drift * 0.6) * amp * 0.3
            "#{x} #{y.round(1)}"
          end
          d << "M" << points.join("L")
        end
      end
      %(<path d="#{d}" fill="none" stroke="#{c(:waves)}" stroke-width="1.6" opacity="#{c(:waves_opacity)}"/>)
    end

    # One large hypotrochoid run off the bottom right corner, like the
    # endpaper's amber rosette.
    def rosette
      cx = WIDTH - 40
      cy = HEIGHT - 60
      r_big = 420
      r_small = r_big / 7.0
      offset = r_big * 0.45
      steps = 1600
      points = (0..steps).map do |i|
        a = i.fdiv(steps) * Math::PI * 2 * 7
        x = cx + (r_big - r_small) * Math.cos(a) + offset * Math.cos((r_big - r_small) / r_small * a)
        y = cy + (r_big - r_small) * Math.sin(a) - offset * Math.sin((r_big - r_small) / r_small * a)
        "#{x.round(1)} #{y.round(1)}"
      end
      %(<path d="M#{points.join('L')}" fill="none" stroke="#{c(:rosette)}" stroke-width="1.6" opacity="#{c(:rosette_opacity)}"/>)
    end

    # The sky above the ridge is always night or paper, so the masthead reads
    # in the theme's own ink.
    def masthead
      <<~SVG
        <text x="80" y="76" font-family="Geist Mono, monospace" font-size="26" letter-spacing="5" fill="#{c(:muted)}">BUNNA PASSPORT</text>
        <text x="#{WIDTH - 80}" y="76" text-anchor="end" font-family="Noto Serif Ethiopic, serif" font-weight="700" font-size="28" letter-spacing="2" fill="#{c(:muted)}">ቡና ፓስፖርት</text>
      SVG
    end

    # The sender, awake, pressed onto the ridge like a new stamp: an amber
    # glow, a dashed ink ring, and the face on its passport-paper disc.
    def portrait
      face = ShareCard::Doodle.new(user.avatar_seed_or_default, "awake", user.avatar_traits)
      cx = 300
      cy = 350
      <<~SVG
        <circle cx="#{cx}" cy="#{cy}" r="260" fill="url(#glow)"/>
        <circle cx="#{cx}" cy="#{cy}" r="186" fill="none" stroke="#{c(:ink)}" stroke-width="3" stroke-dasharray="14 10" opacity="0.55"/>
        <circle cx="#{cx}" cy="#{cy}" r="166" fill="#{c(:ground)}"/>
        <g transform="translate(#{cx - 160} #{cy - 160}) scale(3.2)">
          #{face.to_svg(id: 'inviter')}
        </g>
        #{handle_tag(cx, cy)}
      SVG
    end

    # The handle rides on a small tag beside the portrait. A long one would
    # run off the card, and the line under the headline names them anyway.
    def handle_tag(cx, cy)
      return "" if handle.length > HANDLE_TAG_MAX

      <<~SVG
        <g transform="translate(#{cx + 120} #{cy - 150}) rotate(12)">
          <rect x="-4" y="-30" width="#{handle_tag_width}" height="60" rx="30" fill="#{c(:ground)}" stroke="#{c(:accent)}" stroke-width="3"/>
          <text x="#{handle_tag_width / 2.0 - 4}" y="11" text-anchor="middle" font-family="Geist, Noto Sans Ethiopic, sans-serif" font-weight="700" font-size="#{handle_tag_size}" fill="#{c(:accent)}">#{escape(handle)}</text>
        </g>
      SVG
    end

    def handle_tag_size
      handle.length > 12 ? (32 * 12.0 / handle.length).floor : 32
    end

    def handle_tag_width
      (handle.length * handle_tag_size * 0.62 + 56).round
    end

    def headline
      title_font = amharic? ? "Noto Serif Ethiopic, serif" : "Geist, sans-serif"
      size = amharic? ? 118 : 128
      spacing = amharic? ? 0 : -4
      from = format(words[:from], escape(handle))
      from_font = amharic? ? "Noto Sans Ethiopic, Geist, sans-serif" : "Geist, sans-serif"
      <<~SVG
        <text x="80" y="690" font-family="#{title_font}" font-weight="700" font-size="#{size}" letter-spacing="#{spacing}" fill="#{c(:ink)}">#{words[:title]}</text>
        <text x="80" y="#{690 + (amharic? ? 140 : 128)}" font-family="#{title_font}" font-weight="700" font-size="#{size}" letter-spacing="#{spacing}" fill="#{c(:accent)}">#{words[:title_b]}</text>
        <text x="84" y="#{amharic? ? 905 : 890}" font-family="#{from_font}" font-size="#{from_size}" fill="#{c(:muted)}">#{from}</text>
      SVG
    end

    # Handles run to 30 letters, so a long one shrinks the line to fit.
    def from_size
      base = amharic? ? 32 : 38
      room = WIDTH - 170
      estimate = handle.length * base * 0.56 + (amharic? ? 17 * base * 0.85 : 5 * base * 0.5)
      estimate > room ? (base * room / estimate).floor : base
    end

    # A short row of empty seals, waiting for the friend's first visits.
    def stamp_slots
      y = 1000
      slots = 4.times.map do |i|
        cx = 112 + i * 76
        %(<circle cx="#{cx}" cy="#{y}" r="28" fill="none" stroke="#{i.zero? ? c(:accent) : c(:slot)}" stroke-width="3" stroke-dasharray="7 6"/>)
      end.join("\n")
      <<~SVG
        #{slots}
        <text x="80" y="954" font-family="Geist Mono, Noto Sans Ethiopic, monospace" font-size="20" letter-spacing="3" fill="#{c(:faint)}">#{words[:slots]}</text>
      SVG
    end

    # The dock's Check in pill, here pointing down at Telegram's button.
    def accept_pill
      font = amharic? ? "Noto Sans Ethiopic, Geist, sans-serif" : "Geist, sans-serif"
      label = words[:button]
      size = 34
      width = (amharic? ? label.length * size * 0.78 : label.length * size * 0.56).round + 150
      x = WIDTH - 80 - width
      y = 950
      <<~SVG
        <g>
          <rect x="#{x}" y="#{y}" width="#{width}" height="92" rx="46" fill="url(#pill)"/>
          <rect x="#{x + 6}" y="#{y + 5}" width="#{width - 12}" height="40" rx="20" fill="url(#pill-gloss)"/>
          <rect x="#{x}" y="#{y}" width="#{width}" height="92" rx="46" fill="none" stroke="#FFFFFF" stroke-opacity="0.18" stroke-width="2"/>
          <text x="#{x + 44}" y="#{y + 58}" font-family="#{font}" font-weight="700" font-size="#{size}" fill="#FFF8ED">#{label}</text>
          <path d="M#{x + width - 62} #{y + 30} v30 m-13 -13 l13 13 l13 -13" fill="none" stroke="#FFF8ED" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>
        </g>
      SVG
    end

    def escape(text)
      ERB::Util.html_escape(text)
    end
end
