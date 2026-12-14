module Console::UsersHelper
  TRUST_TONES = { "newcomer" => :neutral, "regular" => :info, "curator" => :success, "moderator" => :pending }.freeze

  def trust_tone(user)
    TRUST_TONES.fetch(user.trust_level, :neutral)
  end
end
