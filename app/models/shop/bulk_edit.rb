# One change applied to many cafés at once from the console's shop list:
# a price band, a status, the same weekly hours, or amenities switched on or
# off. Blank fields leave that part of each café as it is.
class Shop::BulkEdit
  include ActiveModel::Model

  KEEP = "".freeze
  CLEAR = "none".freeze
  STATUSES = %w[ live hidden closed ].freeze

  attr_accessor :shop_ids, :price_band, :status, :opens, :closes, :days, :amenities, :editor
  # Cafés whose price comes from enough people's reports: the nightly price
  # refresh would put the band back, so a bulk price leaves them alone.
  attr_reader :price_kept


  validates :shop_ids, presence: { message: "are missing: tick at least one café" }
  validates :price_band, inclusion: { in: [ KEEP, CLEAR, *Shop.price_bands.keys ] }
  validates :status, inclusion: { in: [ KEEP, *STATUSES ] }
  validate :hours_are_complete
  validate :changes_something

  def initialize(attributes = {})
    super
    @shop_ids = Array(shop_ids).compact_blank.map(&:to_i).uniq
    @price_band = price_band.to_s
    @status = status.to_s
    @opens = opens.to_s
    @closes = closes.to_s
    @days = Array(days).compact_blank & Shop::Hours::DAYS
    @amenities = (amenities || {}).to_h.slice(*Shop::AMENITIES).transform_values(&:to_s).select { |_, value| value.in?(%w[ on off ]) }
  end

  def shops
    Shop.where(id: shop_ids)
  end

  # Applies every change in one transaction, so a bad row leaves all of them
  # as they were. Returns how many cafés changed.
  def apply!
    return false unless valid?

    @price_kept = []
    Shop.transaction do
      shops.lock.each do |shop|
        if price_band != KEEP && shop.price_band_from_reports?
          @price_kept << shop
        elsif price_band != KEEP
          shop.price_band = (price_band == CLEAR ? nil : price_band)
        end
        shop.status = status unless status == KEEP
        shop.amenities = shop.amenities.to_h.merge(amenities.transform_values { |value| value == "on" }) if amenities.any?
        shop.save!
        replace_hours!(shop) if hours?
        before, after = AuditEvent.diff(shop.saved_changes)
        after[:hours] = { opens: opens, closes: closes, days: days } if hours?
        AuditEvent.record!("shop.bulk_edited", target: shop, actor: editor, before: before, after: after) if after.any?
      end
    end
    only_price = status == KEEP && amenities.none? && !hours?
    only_price ? shop_ids.size - @price_kept.size : shop_ids.size
  rescue ActiveRecord::RecordInvalid => error
    errors.add(:base, "#{error.record.try(:name) || "A café"}: #{error.record.errors.full_messages.to_sentence}")
    false
  end

  def hours?
    opens.present? || closes.present?
  end

  private
    def replace_hours!(shop)
      hours = shop.hours || shop.build_hours
      schedule = (days.presence || Shop::Hours::DAYS).index_with { [ { "opens" => opens, "closes" => closes } ] }
      # Hours set for many cafés at once are a starting guess, not a check of
      # each café, so they read as stale: the app says so and the café stays
      # on the lists of hours to confirm.
      hours.update!(schedule: schedule, confirmed_by: editor, confirmed_at: (Shop::Hours::FRESH_FOR + 1.day).ago)
    end

    def hours_are_complete
      return unless hours?

      errors.add(:base, "Hours need both an opening and a closing time") unless opens.present? && closes.present?
    end

    def changes_something
      return if price_band != KEEP || status != KEEP || hours? || amenities.any?

      errors.add(:base, "Choose at least one change")
    end
end
