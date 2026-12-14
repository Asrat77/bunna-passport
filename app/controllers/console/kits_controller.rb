# Every admin kit component on one page, to check the look by eye.
class Console::KitsController < Console::BaseController
  Row = Data.define(:id, :name, :handle, :status, :cups)

  def show
    @rows = [
      Row.new(1, "Abebe Kebede", "abebe", "verified", 42),
      Row.new(2, "Sara Tesfaye", "sara_t", "pending", 7),
      Row.new(3, "Dawit Alemu", "dawit", "rejected", 0)
    ]
  end
end
