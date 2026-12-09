require "csv"

# The shop list as a spreadsheet, for working through cafés with no hours or
# price away from the console: one row per café with what it lacks and where
# to find it.
class Shop::GapList
  HEADERS = [ "Name", "Amharic name", "Area", "Landmark", "Status", "Missing", "Price band", "Hours confirmed", "Map", "Console" ].freeze

  def initialize(shops)
    @shops = shops
  end

  def to_csv
    CSV.generate do |csv|
      csv << HEADERS
      @shops.each { |shop| csv << row(shop) }
    end
  end

  private
    def row(shop)
      [
        shop.name,
        shop.name_am,
        shop.neighborhood&.name,
        shop.landmark,
        shop.status,
        missing(shop).join(", "),
        shop.price_band,
        shop.hours&.confirmed_at&.to_date&.iso8601,
        "https://www.google.com/maps/search/?api=1&query=#{shop.latitude},#{shop.longitude}",
        Rails.application.routes.url_helpers.console_shop_path(shop)
      ].map { |value| safe(value) }
    end

    def missing(shop)
      gaps = []
      gaps << "hours" unless shop.hours
      gaps << "hours to confirm" if shop.hours&.freshness == "stale"
      gaps << "price" unless shop.price_band
      gaps
    end

    # A cell that starts like a formula opens as one in a spreadsheet; names
    # come from contributors, so neutralise it.
    def safe(value)
      text = value.to_s
      text.start_with?("=", "+", "-", "@") ? "'#{text}" : text
    end
end
