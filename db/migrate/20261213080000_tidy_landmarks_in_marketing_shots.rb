# Three cafés in the launch marketing showed imported landmarks that read
# badly on their pages ("Bldg", "Ednamall", a cut-off "(Gate, 1"). This only
# rewrites a landmark that still holds the imported text, so an edit made in
# the console since is left alone, and it touches updated_at so phones pick
# the change up on their next catalog sync.
class TidyLandmarksInMarketingShots < ActiveRecord::Migration[8.1]
  LANDMARKS = {
    122 => [ "Evergrand Real Estate Bldg, Around Tele Medhaniealem", "Evergrand Real Estate Building, near Bole Medhane Alem" ],
    127 => [ "Ednamall In front of kaleb hotel", "Edna Mall, in front of Kaleb Hotel" ],
    139 => [ "CMC in front of Addis Convention center (Gate, 1", "In front of Addis Convention Center, Gate 1" ]
  }.freeze

  def up
    LANDMARKS.each do |id, (imported, tidy)|
      execute sanitize_sql([ "UPDATE shops SET landmark = ?, updated_at = ? WHERE id = ? AND landmark = ?", tidy, Time.current, id, imported ])
    end
  end

  def down
    LANDMARKS.each do |id, (imported, tidy)|
      execute sanitize_sql([ "UPDATE shops SET landmark = ?, updated_at = ? WHERE id = ? AND landmark = ?", imported, Time.current, id, tidy ])
    end
  end

  private
    def sanitize_sql(args) = ActiveRecord::Base.sanitize_sql_array(args)
end
