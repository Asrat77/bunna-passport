# Every admin kit component on one page, with made-up data, to check the look
# by eye.
class Console::KitsController < Console::BaseController
  Row = Data.define(:id, :name, :handle, :status, :cups, :joined)

  def show
    @rows = [
      Row.new(1, "Abebe Kebede", "abebe", "verified", 42, 3.days.ago),
      Row.new(2, "Sara Tesfaye", "sara_t", "pending", 7, 9.hours.ago),
      Row.new(3, "Dawit Alemu", "dawit", "rejected", 0, 2.weeks.ago),
      Row.new(4, "Hanna Girma", "hanna", "flagged", 18, 5.days.ago)
    ]
    @sort = { key: params[:sort].presence || "cups", dir: params[:dir] == "asc" ? "asc" : "desc" }
    @rows = @rows.sort_by { |row| @sort[:key] == "name" ? row.name : row.cups }
    @rows.reverse! if @sort[:dir] == "desc"

    generator = Random.new(7)
    @days = 30.downto(1).map do |ago|
      verified = (8 + (30 - ago) * 0.9 + generator.rand(10)).round
      { label: ago.days.ago.strftime("%-d %b"), values: [ verified, generator.rand(4) ] }
    end
  end
end
