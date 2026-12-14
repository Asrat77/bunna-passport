class AddTrustGrantedAtToUsers < ActiveRecord::Migration[8.1]
  # Set when a moderator picks someone's trust level in the console (a founding
  # curator, say). The automatic check then only ever raises it.
  def change
    add_column :users, :trust_granted_at, :datetime
  end
end
