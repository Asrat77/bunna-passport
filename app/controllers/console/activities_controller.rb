# Check-ins, stamps, sign-ups and QR scans per day, and the busiest cafés.
class Console::ActivitiesController < Console::BaseController
  def show
    @report = ActivityReport.new(window: params[:window])
  end
end
