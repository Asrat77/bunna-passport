module Console::DashboardsHelper
  QUEUES = {
    reports: [ "Reports", :alert ],
    contributions: [ "Contributions", :warn ],
    check_ins: [ "Flagged check-ins", :warn ],
    claims: [ "Owner claims", :warn ]
  }.freeze

  # The overview's "needs attention" chips: each waiting queue with its count
  # and how long the oldest item has waited, then the calm catalog numbers.
  def overview_attention(counts, oldest, metrics)
    paths = {
      reports: console_reports_path(status: "pending"),
      contributions: console_contributions_path(status: "pending"),
      check_ins: console_check_ins_path(status: "flagged"),
      claims: console_shop_accounts_path
    }
    waiting = QUEUES.filter_map do |key, (label, tone)|
      next unless counts[key].positive?

      { label: label, text: "#{counts[key]} waiting", detail: ("oldest #{time_ago_in_words(oldest[key])}" if oldest[key]), href: paths[key], tone: tone }
    end
    calm = [
      { label: "Cafés", text: "#{number_with_delimiter(metrics[:live_shops])} live", href: console_shops_path(status: "live"), tone: :ok },
      ({ label: "Hours", text: "#{metrics[:stale_hours]} to confirm", href: console_shops_path(missing: "stale_hours"), tone: :neutral } if metrics[:stale_hours].positive?)
    ].compact
    waiting + calm
  end
end
