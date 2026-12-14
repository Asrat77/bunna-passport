# The audit log: every console decision and edit, newest first, filterable by
# kind of action, by who did it, and by what it touched.
class Console::AuditEventsController < Console::BaseController
  PER_PAGE = 50

  def index
    @group = params[:group].presence_in(Console::AuditHelper::GROUPS.keys) || "all"
    events = AuditEvent.includes(:actor).newest_first
    events = events.where("action LIKE ?", "#{AuditEvent.sanitize_sql_like(@group)}.%") unless @group == "all"
    events = events.where(actor_id: params[:actor_id]) if params[:actor_id].present?
    events = events.where(target_type: params[:target_type], target_id: params[:target_id]) if params[:target_type].present? && params[:target_id].present?

    @total = events.count
    @pages = [ (@total / PER_PAGE.to_f).ceil, 1 ].max
    @page = params[:page].to_i.clamp(1, @pages)
    @events = events.offset((@page - 1) * PER_PAGE).limit(PER_PAGE)
    @actor = User.find_by(id: params[:actor_id]) if params[:actor_id].present?
  end
end
