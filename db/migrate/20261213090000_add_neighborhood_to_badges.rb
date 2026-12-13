class AddNeighborhoodToBadges < ActiveRecord::Migration[8.1]
  # An area challenge such as "any 5 Bole cafés" counts visits anywhere in one
  # neighbourhood instead of at a fixed list of cafés.
  def change
    add_reference :badges, :neighborhood, foreign_key: true, null: true
  end
end
