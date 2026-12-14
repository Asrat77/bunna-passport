class Contribution < ApplicationRecord
  delegated_type :contributable, types: %w[
    Shop::Submission
    Shop::Edit
    Shop::PhotoSubmission
  ], dependent: :destroy

  belongs_to :user
  belongs_to :reviewed_by, class_name: "User", optional: true
  has_many :confirmations, class_name: "Contribution::Confirmation", dependent: :destroy

  enum :status, {
    pending: "pending",
    approved: "approved",
    rejected: "rejected",
    auto_approved: "auto_approved"
  }, default: :pending, validate: true

  validates :rejection_reason, presence: true, if: :rejected?

  scope :reverse_chronologically, -> { order(created_at: :desc) }
  scope :accepted, -> { where(status: %w[ approved auto_approved ]) }

  def self.record!(user:, contributable:)
    owner = user.owns_shop?(contributable.try(:shop))
    raise DailyLimitExceeded if !owner && user.contributions.where(created_at: Time.current.all_day).count >= user.submission_limit

    transaction do
      contribution = create!(user: user, contributable: contributable)
      contribution.approve!(reviewer: user, automatically: true) if contribution.auto_approvable?
      contribution
    end
  end

  def approve!(reviewer:, automatically: false)
    raise AlreadyReviewed unless pending?
    raise NotAuthorized unless automatically || reviewer&.can_review?

    transaction do
      contributable.apply!(contributor: user, reviewer: reviewer)
      update!(
        status: automatically ? :auto_approved : :approved,
        reviewed_by: reviewer,
        reviewed_at: Time.current,
        rejection_reason: nil
      )
      AuditEvent.record!("contribution.approved", target: self, actor: reviewer) unless automatically
    end

    EvaluateTrustJob.perform_later(user)
    AwardBadgesJob.perform_later(user)
    SendContributionDecisionJob.perform_later(self) unless automatically
    self
  end

  def reject!(reviewer:, reason:)
    raise AlreadyReviewed unless pending?
    raise NotAuthorized unless reviewer&.can_review?

    update!(
      status: :rejected,
      reviewed_by: reviewer,
      reviewed_at: Time.current,
      rejection_reason: reason
    )
    AuditEvent.record!("contribution.rejected", target: self, actor: reviewer, reason: reason)
    SendContributionDecisionJob.perform_later(self)
    self
  end

  def confirm!(by:)
    with_lock do
      raise NotAuthorized unless confirmable_by?(by)

      confirmations.create!(user: by)
      approve!(reviewer: by) if shop_submission? && confirmations.count >= 2
    end
    self
  end

  def reverse!(by:, reason: nil)
    raise NotAuthorized unless by&.moderator?
    raise AlreadyPending if pending?

    transaction do
      was = status
      contributable.revert! if accepted?
      confirmations.destroy_all
      update!(status: :pending, reviewed_by: nil, reviewed_at: nil, rejection_reason: nil)
      AuditEvent.record!("contribution.reversed", target: self, actor: by, before: { status: was }, after: { status: "pending" }, reason: reason)
    end
  end

  def accepted?
    approved? || auto_approved?
  end

  # The café this is about: the one being edited or photographed, or, for a
  # suggested new café, the one it created once approved.
  def shop
    case contributable
    when Shop::Submission then contributable.created_shop
    else contributable.shop
    end
  end

  # What to call the café in a message or a list, even before it exists.
  def shop_name
    shop_submission? ? contributable.name : contributable.shop.name
  end

  def confirmable_by?(candidate)
    pending? &&
      candidate&.can_review? &&
      candidate != user &&
      !confirmations.exists?(user: candidate)
  end

  def auto_approvable?
    return false if shop_submission? && contributable.duplicate_override?
    return true if user.curator? || user.moderator?
    return true if by_owner?

    user.regular? && shop_edit?
  end

  # The café's approved owner sending its photo, or changing only what an
  # owner may (ShopAccount::OWNER_EDITABLE).
  def by_owner?
    return false if shop_submission? || !user.owns_shop?(contributable.shop)

    shop_photo_submission? || (contributable.proposed_changes.to_h.keys.map(&:to_s) - ShopAccount::OWNER_EDITABLE).empty?
  end

  class DailyLimitExceeded < StandardError; end
  class AlreadyReviewed < StandardError; end
  class AlreadyPending < StandardError; end
  class NotAuthorized < StandardError; end
end
