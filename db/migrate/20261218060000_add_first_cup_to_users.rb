class AddFirstCupToUsers < ActiveRecord::Migration[8.1]
  # The café someone without a stamp picked for their first cup when they
  # opened the app away from a café, and when the bot reminds them: the next
  # day that café opens (PostHog, Dec 2026: most new people open the app at
  # home in the morning and never come back).
  def change
    add_reference :users, :first_cup_shop, foreign_key: { to_table: :shops }, null: true
    add_column :users, :first_cup_remind_at, :datetime
    add_column :users, :first_cup_reminded_at, :datetime
    add_index :users, :first_cup_remind_at, where: "first_cup_reminded_at IS NULL"
  end
end
