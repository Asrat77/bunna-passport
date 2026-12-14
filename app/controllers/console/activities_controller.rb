# Check-ins, stamps, sign-ups and QR scans per day, and the busiest cafés.
class Console::ActivitiesController < Console::BaseController
  def show
    @report = ActivityReport.new(window: params[:window])
    @window_days = @report.days.first(@report.window)
    # The window against the one before it, when 30 days of data can hold both.
    @previous_days = @report.window * 2 <= ActivityReport::DAYS ? @report.days[@report.window, @report.window] : nil
  end
end
