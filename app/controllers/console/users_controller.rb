class Console::UsersController < Console::BaseController
  PER_PAGE = 50
  SORTS = {
    "newest" => { created_at: :desc },
    "oldest" => { created_at: :asc },
    "cups" => { verified_check_ins_count: :desc, created_at: :desc },
    "stamps" => { stamps_count: :desc, created_at: :desc }
  }.freeze

  before_action :set_user, only: %i[ show update ]

  # Everyone, searchable by name, @handle, email or Telegram id, filtered by
  # trust level and paged. CSV exports the whole filtered list.
  def index
    @query = params[:q].to_s.strip
    @level = params[:trust_level].presence_in(User.trust_levels.keys)
    @sort = params[:sort].presence_in(SORTS.keys) || "newest"

    users = @query.present? ? User.search(@query).reorder(nil) : User.all
    @level_counts = users.group(:trust_level).count
    users = users.where(trust_level: @level) if @level
    users = users.order(SORTS.fetch(@sort))

    respond_to do |format|
      format.html do
        @total = users.count
        @pages = [ (@total / PER_PAGE.to_f).ceil, 1 ].max
        @page = params[:page].to_i.clamp(1, @pages)
        @users = users.offset((@page - 1) * PER_PAGE).limit(PER_PAGE)
      end
      format.csv do
        AuditEvent.record!("user.exported", after: { count: users.count, q: @query.presence, trust_level: @level }.compact)
        send_data people_csv(users), type: "text/csv", filename: "bunna-people-#{Date.current}.csv"
      end
    end
  end

  def show
    @check_ins = @user.check_ins.includes(:shop).reverse_chronologically.limit(10)
    @contributions = @user.contributions.includes(:contributable).reverse_chronologically.limit(10)
    @reports_against = Report.where(reportable: @user).includes(:user).reverse_chronologically.limit(10)
    @reports_filed = @user.reports.reverse_chronologically.limit(5)
    @history = AuditEvent.about(@user).includes(:actor).newest_first.limit(20)
    @staff_actions = AuditEvent.by_actor(@user).count if @user.moderator? || @user.curator?
  end

  def update
    values = params.expect(user: %i[ trust_level reason ])
    level = values[:trust_level].presence_in(User.trust_levels.keys)
    reason = values[:reason].to_s.strip

    if level.nil?
      redirect_to console_user_path(@user), alert: "Pick a trust level."
    elsif reason.blank?
      redirect_to console_user_path(@user), alert: "Say why. The reason goes in the audit log."
    else
      @user.grant_trust!(level, by: Current.user, reason: reason)
      redirect_to console_user_path(@user), notice: "#{@user.display_name} is now #{level.humanize.downcase}. It stays at least this until a report against them is upheld."
    end
  end

  private
    def set_user
      @user = User.find(params[:id])
    end

    def people_csv(users)
      require "csv"
      CSV.generate do |csv|
        csv << %w[ id handle display_name trust_level verified_cups stamps joined signup_source telegram_linked ]
        users.reorder(:id).find_each do |user|
          csv << [ user.id, user.handle, user.display_name, user.trust_level, user.verified_check_ins_count,
                   user.stamps_count, user.created_at.to_date, user.signup_source, user.telegram_user_id.present? ]
        end
      end
    end
end
