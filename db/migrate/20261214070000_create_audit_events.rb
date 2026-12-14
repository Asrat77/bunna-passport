class CreateAuditEvents < ActiveRecord::Migration[8.1]
  # An append-only record of what staff (moderators, curators) did: who, what,
  # to which record, the values before and after, and why. The target's label
  # is copied in so the line still reads well after a merge or delete.
  def change
    create_table :audit_events do |t|
      t.references :actor, foreign_key: { to_table: :users }
      t.string :action, null: false
      t.string :target_type
      t.bigint :target_id
      t.string :target_label
      t.json :before
      t.json :after
      t.text :reason
      t.string :source
      t.string :request_id
      t.string :ip_address
      t.datetime :created_at, null: false
    end
    add_index :audit_events, :created_at
    add_index :audit_events, :action
    add_index :audit_events, %i[ target_type target_id ]
  end
end
