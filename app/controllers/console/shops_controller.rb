class Console::ShopsController < Console::BaseController
  PER_PAGE = 100
  FILTER_KEYS = %i[ q neighborhood_id status missing page ].freeze
  MISSING = {
    "price" => "No price",
    "hours" => "No hours",
    "hours_or_price" => "No hours or no price",
    "stale_hours" => "Hours to confirm",
    "photo" => "No photo"
  }.freeze

  AUDITED_FIELDS = %w[ name name_am neighborhood_id landmark latitude longitude status price_band amenities ].freeze

  before_action :set_shop, only: %i[ show edit update ]

  # The catalog is over a thousand cafés, so the list searches, filters and
  # pages, and its rows can be ticked for a bulk edit.
  def index
    @neighborhoods = Neighborhood.order(:name)
    @filters = params.permit(*FILTER_KEYS).to_h.symbolize_keys.compact_blank
    shops = filtered_shops
    @status_counts = filtered_shops(status: false).group(:status).count
    @total = shops.count
    @pages = [ (@total / PER_PAGE.to_f).ceil, 1 ].max
    @page = @filters[:page].to_i.clamp(1, @pages)
    @shops = shops.includes(:neighborhood, :hours).alphabetically.offset((@page - 1) * PER_PAGE).limit(PER_PAGE)

    respond_to do |format|
      format.html
      format.csv do
        rows = shops.includes(:neighborhood, :hours).alphabetically
        send_data Shop::GapList.new(rows).to_csv, type: "text/csv", filename: "bunna-cafes-#{@filters[:missing].presence || "all"}-#{Date.current}.csv"
      end
    end
  end

  def show
  end

  def new
    @shop = Shop.new(status: :live, amenities: {})
  end

  def create
    attributes = shop_params
    @shop = Shop.new(attributes.merge(submitted_by: Current.user))
    schedule = parsed_hours
    Shop.transaction do
      @shop.save!
      save_hours!(schedule)
      AuditEvent.record!("shop.created", target: @shop, after: @shop.attributes.slice(*AUDITED_FIELDS).compact_blank)
    end
    redirect_to console_shop_path(@shop), notice: "Shop created."
  rescue ActiveRecord::RecordInvalid, JSON::ParserError => error
    @shop.errors.add(:hours, error.message) if error.is_a?(JSON::ParserError)
    render :new, status: :unprocessable_entity
  end

  def edit
  end

  def update
    attributes = shop_params
    schedule = parsed_hours
    Shop.transaction do
      @shop.update!(attributes)
      before, after = AuditEvent.diff(@shop.saved_changes)
      if schedule
        before[:hours] = @shop.hours&.schedule
        save_hours!(schedule)
        after[:hours] = schedule
      end
      AuditEvent.record!("shop.updated", target: @shop, before: before, after: after) if after.any?
    end
    redirect_to console_shop_path(@shop), notice: "Shop updated."
  rescue ActiveRecord::RecordInvalid, JSON::ParserError => error
    @shop.errors.add(:hours, error.message) if error.is_a?(JSON::ParserError)
    render :edit, status: :unprocessable_entity
  end

  private
    def filtered_shops(status: true)
      shops = Shop.all
      shops = shops.matching(@filters[:q]) if @filters[:q].present?
      shops = shops.where(neighborhood_id: @filters[:neighborhood_id]) if @filters[:neighborhood_id].present?
      shops = shops.where(status: @filters[:status]) if status && @filters[:status].in?(Shop.statuses.keys)
      case @filters[:missing]
      when "price" then shops = shops.where(price_band: nil)
      when "hours" then shops = shops.where.missing(:hours)
      when "hours_or_price" then shops = shops.left_joins(:hours).where("shop_hours.id IS NULL OR shops.price_band IS NULL")
      when "stale_hours" then shops = shops.left_joins(:hours).where("shop_hours.id IS NULL OR shop_hours.confirmed_at < ?", Shop::Hours::FRESH_FOR.ago)
      when "photo" then shops = shops.where.missing(:photos)
      end
      shops
    end

    def set_shop
      @shop = Shop.find(params[:id])
    end

    def shop_params
      values = params.expect(shop: [
        :name, :name_am, :neighborhood_id, :landmark, :latitude, :longitude,
        :status, :price_band, :hours_json, { amenities: {} }
      ])
      amenities = values.delete(:amenities).to_h.slice(*Shop::AMENITIES)
        .transform_values { |value| ActiveModel::Type::Boolean.new.cast(value) }
      @hours_json = values.delete(:hours_json)
      values.merge(amenities: amenities)
    end

    def parsed_hours
      JSON.parse(@hours_json) if @hours_json.present?
    end

    def save_hours!(schedule)
      return unless schedule

      hours = @shop.hours || @shop.build_hours
      hours.update!(schedule: schedule, confirmed_by: Current.user, confirmed_at: Time.current)
    end
end
