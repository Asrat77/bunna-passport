# Day-by-day and café-by-café numbers for the console's Activity page:
# how many cups were counted, by how many people, and what the QR stands
# and new sign-ups added. Days run midnight to midnight, Addis time.
class ActivityReport
  ZONE = User::COFFEE_DAY_ZONE
  DAYS = 30
  WINDOWS = [ 7, 30 ].freeze
  CAFE_LIMIT = 50

  Day = Data.define(:date, :check_ins, :people, :flagged, :stamps, :new_people, :scans)
  Cafe = Data.define(:shop, :check_ins, :people, :stamps, :scans)

  attr_reader :window

  def initialize(window: WINDOWS.first, now: Time.current)
    @window = WINDOWS.include?(window.to_i) ? window.to_i : WINDOWS.first
    @today = now.in_time_zone(ZONE).to_date
  end

  # Newest day first, every day shown even when nothing happened.
  def days
    @days ||= begin
      range = range_for(DAYS)
      check_ins = CheckIn.where(occurred_at: range).pluck(:occurred_at, :user_id, :status)
      verified = check_ins.select { |*, status| status == "verified" }.group_by { |at, *| local_date(at) }
      flagged = check_ins.select { |*, status| status == "flagged" }.group_by { |at, *| local_date(at) }
      stamps = tally(verified_stamps.where(earned_at: range).pluck(:earned_at))
      new_people = tally(User.where(created_at: range).pluck(:created_at))
      scans = tally(Shop::Scan.between(range).pluck(:opened_at))

      (0...DAYS).map do |ago|
        date = @today - ago
        rows = verified.fetch(date, [])
        Day.new(date: date, check_ins: rows.size, people: rows.map(&:second).uniq.size,
          flagged: flagged.fetch(date, []).size, stamps: stamps[date], new_people: new_people[date], scans: scans[date])
      end
    end
  end

  def totals
    @totals ||= {
      check_ins: days.sum(&:check_ins),
      people: CheckIn.verified.where(occurred_at: range_for(DAYS)).distinct.count(:user_id),
      stamps: days.sum(&:stamps),
      new_people: days.sum(&:new_people),
      scans: days.sum(&:scans)
    }
  end

  # Different people with a verified cup in the `span` days that end `offset`
  # days ago (the window and the one before it, for comparing).
  def distinct_people(span: window, offset: 0)
    last = @today - offset
    range = (last - (span - 1)).in_time_zone(ZONE).beginning_of_day...(last + 1).in_time_zone(ZONE).beginning_of_day
    CheckIn.verified.where(occurred_at: range).distinct.count(:user_id)
  end

  # The busiest cafés in the window, by verified cups.
  def cafes
    @cafes ||= begin
      range = range_for(window)
      verified = CheckIn.verified.where(occurred_at: range)
      check_ins = verified.group(:shop_id).count
      people = verified.group(:shop_id).distinct.count(:user_id)
      stamps = verified_stamps.where(earned_at: range).group("stamps.shop_id").count
      scans = Shop::Scan.between(range).group(:shop_id).count
      ids = (check_ins.keys | scans.keys).sort_by { |id| [ -check_ins.fetch(id, 0), -scans.fetch(id, 0), id ] }.first(CAFE_LIMIT)
      shops = Shop.where(id: ids).includes(:neighborhood).index_by(&:id)

      ids.filter_map do |id|
        next unless shops[id]

        Cafe.new(shop: shops[id], check_ins: check_ins.fetch(id, 0), people: people.fetch(id, 0),
          stamps: stamps.fetch(id, 0), scans: scans.fetch(id, 0))
      end
    end
  end

  private
    # A stamp counts once the check-in that earned it is verified, as on the boards.
    def verified_stamps
      Stamp.joins(:first_check_in).merge(CheckIn.verified)
    end

    def range_for(days)
      start = (@today - (days - 1)).in_time_zone(ZONE).beginning_of_day
      start...(@today + 1).in_time_zone(ZONE).beginning_of_day
    end

    def local_date(time)
      time.in_time_zone(ZONE).to_date
    end

    def tally(times)
      times.map { |time| local_date(time) }.tally.tap { |counts| counts.default = 0 }
    end
end
