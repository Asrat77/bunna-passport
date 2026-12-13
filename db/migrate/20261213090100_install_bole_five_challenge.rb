# The Bole challenge in the launch posts: a stamp at any 5 different Bole
# cafés from Sat Dec 19 to Sat Jan 2, Addis time. It stays hidden until it
# starts. Installed here so it ships with the deploy; bunna:challenge can
# change the dates or count later. Skipped where there is no Bole.
class InstallBoleFiveChallenge < ActiveRecord::Migration[8.1]
  SLUG = "bole-5"

  def up
    bole = select_value(sanitize_sql([ "SELECT id FROM neighborhoods WHERE name = ?", "Bole" ]))
    return if bole.nil? || select_value(sanitize_sql([ "SELECT 1 FROM badges WHERE slug = ?", SLUG ]))

    addis = ActiveSupport::TimeZone["Africa/Addis_Ababa"]
    starts_at = addis.parse("2026-12-19").utc
    ends_at = addis.parse("2027-01-03").utc # exclusive: the end of Jan 2
    now = Time.current.utc
    execute sanitize_sql([ <<~SQL, SLUG, bole, starts_at, ends_at, now, now ])
      INSERT INTO badges (slug, name, description, tier, artwork_key, criterion, threshold,
                          neighborhood_id, starts_at, ends_at, created_at, updated_at)
      VALUES (?, 'Bole 5', 'Collect a stamp at 5 different Bole cafés by Jan 2.', 'gold', 'bole-5-shops',
              'challenge_shops', 5, ?, ?, ?, ?, ?)
    SQL
  end

  def down
    return if select_value(sanitize_sql([ "SELECT 1 FROM awards JOIN badges ON badges.id = awards.badge_id WHERE badges.slug = ?", SLUG ]))

    execute sanitize_sql([ "DELETE FROM badges WHERE slug = ?", SLUG ])
  end

  private
    def sanitize_sql(args)
      ActiveRecord::Base.sanitize_sql_array(args)
    end
end
