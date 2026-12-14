class Console::CheckInsController < Console::BaseController
  STATUSES = CheckIn.statuses.keys.freeze

  def index
    @status = params[:status].presence_in(STATUSES) || "flagged"
    @counts = CheckIn.group(:status).count
    check_ins = CheckIn.includes(:user, :shop).where(status: @status)
    # The flagged queue reads oldest first, since those have waited longest.
    check_ins = @status == "flagged" ? check_ins.order(:occurred_at, :id) : check_ins.reverse_chronologically
    @check_ins = paginate(check_ins)
  end

  def show
    @check_in = CheckIn.includes(:user, :shop).find(params[:id])
    @history = AuditEvent.about(@check_in).includes(:actor).newest_first
    @recent = @check_in.user.check_ins.includes(:shop).where.not(id: @check_in.id).reverse_chronologically.limit(5)
    @next_flagged = CheckIn.flagged.where.not(id: @check_in.id).order(:occurred_at, :id).first
  end
end
