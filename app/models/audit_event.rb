# What a moderator or curator did, kept for good. See AdminKit::Audited.
class AuditEvent < ApplicationRecord
  include AdminKit::Audited
end
