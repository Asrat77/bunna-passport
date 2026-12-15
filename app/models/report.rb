class Report < ApplicationRecord
  belongs_to :user
  belongs_to :reportable, polymorphic: true
  belongs_to :reviewed_by, class_name: "User", optional: true

  enum :reason, {
    closed: "closed",
    duplicate: "duplicate",
    wrong_location: "wrong_location",
    inaccurate_details: "inaccurate_details",
    inappropriate: "inappropriate",
    spam: "spam",
    other: "other"
  }, validate: true

  enum :status, {
    pending: "pending",
    upheld: "upheld",
    dismissed: "dismissed"
  }, default: :pending, validate: true

  validates :note, length: { maximum: 1_000 }

  scope :reverse_chronologically, -> { order(created_at: :desc) }

  def uphold!(by:, reason: nil)
    raise NotAuthorized unless by&.moderator?
    raise AlreadyReviewed unless pending?

    reported = reported_user
    level_was = reported&.trust_level
    transaction do
      update!(status: :upheld, reviewed_by: by, reviewed_at: Time.current)
      reported&.update!(trust_level: :newcomer, trust_granted_at: nil)
      AuditEvent.record!("report.upheld", target: self, actor: by, reason: reason,
        before: reported && { reported_user_id: reported.id, trust_level: level_was },
        after: reported && { reported_user_id: reported.id, trust_level: "newcomer" })
      # A reported review comes down; the visit and its stamp still count.
      reportable.update!(review_hidden_at: Time.current) if reportable.is_a?(CheckIn)
    end
    reported&.notify_trust_change(level_was, cause: :report)
  end

  def dismiss!(by:, reason: nil)
    raise NotAuthorized unless by&.moderator?
    raise AlreadyReviewed unless pending?

    transaction do
      update!(status: :dismissed, reviewed_by: by, reviewed_at: Time.current)
      AuditEvent.record!("report.dismissed", target: self, actor: by, reason: reason)
    end
  end

  def reverse!(by:, reason: nil)
    raise NotAuthorized unless by&.moderator?
    raise AlreadyPending if pending?

    transaction do
      was_upheld = upheld?
      was = status
      update!(status: :pending, reviewed_by: nil, reviewed_at: nil)
      restore_review if was_upheld
      AuditEvent.record!("report.reversed", target: self, actor: by, before: { status: was }, after: { status: "pending" }, reason: reason)
    end
  end

  def reported_user
    case reportable
    when User then reportable
    when Shop then reportable.submitted_by
    when Contribution then reportable.user
    when CheckIn then reportable.user
    when Shop::Photo then reportable.contributor
    end
  end

  class NotAuthorized < StandardError; end
  class AlreadyReviewed < StandardError; end
  class AlreadyPending < StandardError; end

  private
    # Back up only if no other upheld report still holds it down.
    def restore_review
      return unless reportable.is_a?(CheckIn)
      return if Report.upheld.where(reportable: reportable).where.not(id: id).exists?

      reportable.update!(review_hidden_at: nil)
    end
end
