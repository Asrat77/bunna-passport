class Console::ReportsController < Console::BaseController
  FILTERS = %w[ pending upheld dismissed all ].freeze

  def index
    @filter = params[:status].presence_in(FILTERS) || "pending"
    @counts = Report.group(:status).count
    reports = Report.includes(:user, :reportable, :reviewed_by)
    reports = reports.where(status: @filter) unless @filter == "all"
    reports = @filter == "pending" ? reports.order(:created_at, :id) : reports.reverse_chronologically
    @reports = paginate(reports)
  end

  def show
    @report = Report.includes(:user, :reportable, :reviewed_by).find(params[:id])
    @history = AuditEvent.about(@report).includes(:actor).newest_first
    @earlier = Report.where(reportable: @report.reportable).where.not(id: @report.id).includes(:user).reverse_chronologically.limit(5)
    @next_pending = Report.pending.where.not(id: @report.id).order(:created_at, :id).first
  end
end
