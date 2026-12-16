class AddSharesHighlightsToUsers < ActiveRecord::Migration[8.1]
  # Whether someone's profile page shows their coffee favorites (favorite
  # café and drink, usual area, coffee weeks) to other people. On by
  # default, like the other sharing switches.
  def change
    add_column :users, :shares_highlights, :boolean, default: true, null: false
  end
end
