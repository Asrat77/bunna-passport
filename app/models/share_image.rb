# A rendered ShareCard kept in storage (R2 in production) so sharing the same
# card again costs nothing. Rendered on the first share, never ahead of it,
# and re-rendered when ShareCard::VERSION changes or, for a card with the
# profile picture on it, when the person has changed their picture since.
class ShareImage < ApplicationRecord
  belongs_to :check_in
  has_one_attached :png
  has_secure_token :token, length: 24

  validates :format, inclusion: { in: ShareCard::FORMATS.keys }

  def self.for!(check_in, format:, doodle: true, language: "en")
    image = find_or_initialize_by(check_in: check_in, format: format.to_s, doodle: doodle)
    image.render!(language:) if image.stale?(language:)
    image
  rescue ActiveRecord::RecordNotUnique
    # Two taps raced to render the same card; the other one won.
    find_by!(check_in: check_in, format: format.to_s, doodle: doodle)
  end

  def stale?(language: "en")
    new_record? || version != ShareCard::VERSION || !png.attached? || (doodle? && avatar_digest != card(language).doodle_digest)
  end

  def render!(language: "en")
    card = card(language)
    self.version = ShareCard::VERSION
    self.avatar_digest = card.doodle_digest if doodle?
    png.attach(io: StringIO.new(card.to_png), filename: "bunna-passport-#{format}.png", content_type: "image/png")
    save!
  end

  private
    def card(language)
      ShareCard.new(check_in, format: format, doodle: doodle, language: language)
    end
end
