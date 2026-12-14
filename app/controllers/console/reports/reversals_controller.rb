class Console::Reports::ReversalsController < Console::BaseController
  def create
    return redirect_to console_report_path(report), alert: "Say why you're reversing it. The reason goes in the audit log." if decision_reason.blank?

    report.reverse!(by: Current.user, reason: decision_reason)
    redirect_to console_report_path(report), notice: "Report decision reversed and returned to the queue."
  rescue Report::NotAuthorized, Report::AlreadyPending => error
    redirect_to console_report_path(report), alert: error.message
  end

  private
    def report
      @report ||= Report.find(params[:report_id])
    end
end
