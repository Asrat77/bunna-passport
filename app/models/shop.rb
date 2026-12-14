class Shop < ApplicationRecord
  include Locatable

  AMENITIES = %w[
    wifi outdoor_seating jebena_service espresso_bar takeaway parking
  ].freeze

  belongs_to :neighborhood
  belongs_to :submitted_by, class_name: "User"
  belongs_to :merged_into, class_name: "Shop", optional: true

  has_many :merged_shops, class_name: "Shop", foreign_key: :merged_into_id, dependent: :restrict_with_exception
  has_one :hours, class_name: "Shop::Hours", dependent: :destroy
  has_many :photos, class_name: "Shop::Photo", dependent: :destroy
  has_many :check_ins, dependent: :restrict_with_exception
  has_many :stamps, dependent: :restrict_with_exception
  has_many :edits, class_name: "Shop::Edit", dependent: :restrict_with_exception
  has_many :scans, class_name: "Shop::Scan", dependent: :delete_all
  has_many :menu_items, class_name: "Shop::MenuItem", dependent: :delete_all
  has_many :accounts, class_name: "ShopAccount", dependent: :destroy

  enum :status, {
    pending: "pending",
    live: "live",
    hidden: "hidden",
    closed: "closed",
    merged: "merged"
  }, default: :pending, validate: true

  enum :price_band, {
    budget: "budget",
    standard: "standard",
    premium: "premium",
    splurge: "splurge"
  }, validate: { allow_nil: true }

  # Where each drink's price (birr) tips into the next band: up to the first
  # number is budget, up to the second standard, up to the third premium, and
  # anything above is a splurge. Addis prices in late 2026; tune as they move.
  PRICE_BAND_CEILINGS = {
    "buna" => [ 40, 80, 150 ],
    "macchiato" => [ 50, 100, 180 ],
    "spris" => [ 50, 100, 180 ],
    "espresso" => [ 50, 100, 180 ],
    "latte" => [ 80, 150, 250 ]
  }.freeze
  # How many different people must have reported a price before their
  # reports replace the catalog's guess.
  PRICE_BAND_MIN_REPORTERS = 3

  normalizes :name, :name_am, :landmark, with: ->(value) { value.strip }

  before_validation :set_search_keys
  before_validation :set_slug, on: :create

  validates :name, :name_am, :name_key, :name_am_key, :landmark, presence: true
  validates :slug, presence: true, uniqueness: true
  validate :amenities_are_supported
  validate :merge_target_is_valid

  scope :alphabetically, -> { order(:name) }
  scope :discoverable, -> { live.includes(:neighborhood, :hours, photos: { image_attachment: :blob }) }
  scope :matching, ->(query) {
    key = Shop::Name.normalize(query)
    where("name_key LIKE :key OR name_am_key LIKE :key", key: "%#{sanitize_sql_like(key)}%")
  }
  scope :changed_between, ->(from, to) { where(updated_at: from...to) }

  def self.duplicate_candidates(name:, name_am:, latitude:, longitude:, radius_meters: 200)
    nearby(latitude: latitude, longitude: longitude, radius_meters: radius_meters).select do |shop|
      Shop::Name.similarity(shop.name, name) >= 0.80 ||
        Shop::Name.similarity(shop.name_am, name_am) >= 0.80
    end
  end

  # The band people's reported prices point to, and how many people that is:
  # each person's latest priced visit here within PRICE_WINDOW counts once,
  # as the band its drink's price falls in, and the median band wins.
  # Nil when fewer than PRICE_BAND_MIN_REPORTERS people have said.
  ETHIOPIC = /[\u1200-\u139F\u2D80-\u2DDF\uAB00-\uAB2F]/

  # The second name worth printing beside the first: only when it adds the
  # other script. Many cafés were imported with the Latin name copied into
  # name_am, and the same name twice tells nobody anything. Mirrors
  # secondName in web/src/lib/shopNames.ts.
  def second_name
    other = name_am.to_s.strip
    return if other.empty? || other == name.to_s.strip
    other if other.match?(ETHIOPIC) != name.to_s.match?(ETHIOPIC)
  end

  def reported_price_band(now: Time.current)
    latest = check_ins.verified
      .where(review_hidden_at: nil, drink: PRICE_BAND_CEILINGS.keys)
      .where.not(price_birr: nil)
      .where(occurred_at: (now - CheckIn::PRICE_WINDOW)..now)
      .order(:occurred_at, :id)
      .pluck(:user_id, :drink, :price_birr)
      .index_by(&:first)
      .values
    return [ nil, latest.size ] if latest.size < PRICE_BAND_MIN_REPORTERS

    bands = latest.map { |_, drink, price| PRICE_BAND_CEILINGS.fetch(drink).count { |ceiling| price > ceiling } }.sort
    [ self.class.price_bands.keys[bands[bands.size / 2]], latest.size ]
  end

  # Reports win over the catalog once there are enough of them. When they
  # drop below that again, the last band stays but no longer claims reports.
  # Writes the columns directly, like recount_activity!: the nightly run goes
  # through every reported shop, and one old catalog row that fails today's
  # validations mustn't stop the rest. updated_at still moves for the ETag.
  def refresh_price_band_from_reports!(now: Time.current)
    band, reporters = reported_price_band(now: now)
    if band
      update_columns(price_band: band, price_band_reports_count: reporters, updated_at: Time.current) if band != price_band || reporters != price_band_reports_count
    elsif price_band_reports_count.positive?
      update_columns(price_band_reports_count: 0, updated_at: Time.current)
    end
  end

  def price_band_from_reports?
    price_band_reports_count.positive?
  end

  def merge_into!(winner, by:)
    raise NotAuthorized, "User cannot merge shops" unless mergeable_by?(by)
    raise ArgumentError, "Cannot merge a shop into itself" if winner == self
    raise ArgumentError, "Merge target must be live" unless winner.live?

    transaction do
      affected_user_ids = stamps.distinct.pluck(:user_id)

      stamps.find_each do |stamp|
        if existing = winner.stamps.find_by(user: stamp.user)
          if stamp.earned_at < existing.earned_at
            existing.update!(first_check_in: stamp.first_check_in, earned_at: stamp.earned_at)
          end
          stamp.destroy!
        else
          stamp.update!(shop: winner)
        end
      end

      check_ins.update_all(shop_id: winner.id, updated_at: Time.current)
      photos.update_all(shop_id: winner.id, updated_at: Time.current)
      update!(status: :merged, merged_into: winner)
      winner.recount_activity!
      recount_activity!
      # The visits moved without callbacks, so their prices haven't been
      # counted for the winner yet, and no longer count here.
      winner.refresh_price_band_from_reports!
      refresh_price_band_from_reports!
      User.where(id: affected_user_ids).find_each do |user|
        user.update_columns(stamps_count: user.stamps.count, updated_at: Time.current)
      end
      AuditEvent.record!("shop.merged", target: self, actor: by,
        before: { status: status_before_last_save },
        after: { status: "merged", merged_into_id: winner.id, merged_into: winner.name, stamps_moved: affected_user_ids.size })
    end
  end

  def mergeable_by?(user)
    !merged? && user&.can_merge_shops?
  end

  def canonical
    merged? ? merged_into.canonical : self
  end

  def recount_activity!
    update_columns(
      check_ins_count: check_ins.verified.count,
      stamps_count: stamps.count,
      review_tags: check_ins.tag_counts,
      updated_at: Time.current
    )
  end

  # Kept on the shop so the whole catalog can carry it in one request. Only
  # writes, and so only bumps updated_at for the catalog's ETag, on a change.
  def refresh_review_tags!
    counts = check_ins.tag_counts
    update_columns(review_tags: counts, updated_at: Time.current) unless counts == review_tags
  end

  def api_attributes
    amenities.slice(*AMENITIES)
  end

  class NotAuthorized < StandardError; end

  private
    def set_search_keys
      self.name_key = Shop::Name.normalize(name)
      self.name_am_key = Shop::Name.normalize(name_am)
    end

    def set_slug
      return if slug.present?

      base = name.to_s.parameterize.presence || "shop"
      self.slug = base
      self.slug = "#{base}-#{SecureRandom.hex(3)}" if Shop.exists?(slug: slug)
    end

    def amenities_are_supported
      unsupported = amenities.to_h.keys - AMENITIES
      errors.add(:amenities, "contains unsupported values: #{unsupported.join(", ")}") if unsupported.any?
    end

    def merge_target_is_valid
      errors.add(:merged_into, "is required for a merged shop") if merged? && merged_into.blank?
      errors.add(:merged_into, "must be absent unless merged") if !merged? && merged_into.present?
    end
end
