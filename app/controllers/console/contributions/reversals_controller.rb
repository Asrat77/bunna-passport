class Console::Contributions::ReversalsController < Console::BaseController
  def create
    return redirect_to console_contribution_path(contribution), alert: "Say why you're reversing it. The reason goes in the audit log." if decision_reason.blank?

    contribution.reverse!(by: Current.user, reason: decision_reason)
    redirect_to console_contribution_path(contribution), notice: "Decision reversed and returned to the queue."
  rescue Contribution::AlreadyPending, Contribution::NotAuthorized => error
    redirect_to console_contribution_path(contribution), alert: error.message
  end

  private
    def contribution
      @contribution ||= Contribution.find(params[:contribution_id])
    end
end
