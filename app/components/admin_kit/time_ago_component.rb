# A short relative time ("4m", "3h", "2d", then a date) with the full time on
# hover, so table columns stay narrow.
module AdminKit
  class TimeAgoComponent < BaseComponent
    def initialize(time, suffix: false)
      @time = time
      @suffix = suffix
    end

    def render?
      @time.present?
    end

    def call
      tag.time(label, datetime: @time.iso8601, title: helpers.l(@time, format: :long), class: "ak-time")
    end

    private
      def label
        seconds = (Time.current - @time).to_i
        short = case seconds
        when ...60 then "now"
        when ...3600 then "#{seconds / 60}m"
        when ...86_400 then "#{seconds / 3600}h"
        when ...(86_400 * 30) then "#{seconds / 86_400}d"
        else return helpers.l(@time.to_date, format: :short)
        end
        @suffix && short != "now" ? "#{short} ago" : short
      end
  end
end
