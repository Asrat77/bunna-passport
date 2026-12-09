# Launch checklist for a neighbourhood's catalog: cafés with no photo, a
# landmark nobody could walk to, or a likely duplicate, with the fix for each
# on the same row.
class Console::DataGapsController < Console::BaseController
  FILTERS = %w[ all photo landmark duplicate ].freeze

  def show
    @neighborhoods = Neighborhood.order(:name)
    @neighborhood = Neighborhood.find_by(id: params[:neighborhood_id]) || Neighborhood.find_by(name: "Bole") || @neighborhoods.first
    @filter = params[:filter].presence_in(FILTERS) || "all"
    @gaps = Shop::Gaps.new(@neighborhood)
    @rows = @gaps.gaps.select { |row| matches_filter?(row) }
    @hours_and_prices = hours_and_prices
  end

  private
    # Live cafés with no hours or no price, per area across Addis, most gaps first.
    def hours_and_prices
      live = Shop.live.group(:neighborhood_id).count
      no_hours = Shop.live.where.missing(:hours).group(:neighborhood_id).count
      no_price = Shop.live.where(price_band: nil).group(:neighborhood_id).count
      Neighborhood.where(id: live.keys).map do |area|
        { area: area, live: live[area.id], no_hours: no_hours.fetch(area.id, 0), no_price: no_price.fetch(area.id, 0) }
      end.sort_by { |row| [ -(row[:no_hours] + row[:no_price]), row[:area].name ] }
    end

    def matches_filter?(row)
      case @filter
      when "photo" then row.missing_photo
      when "landmark" then row.weak_landmark
      when "duplicate" then row.duplicates.any?
      else true
      end
    end
end
