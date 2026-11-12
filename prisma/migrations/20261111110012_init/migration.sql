-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "fullName" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "role" TEXT NOT NULL,
    "businessId" TEXT,
    "createdAt" TEXT NOT NULL,
    CONSTRAINT "User_role_check" CHECK ("role" IN ('buyer', 'seller', 'reviewer'))
);

-- CreateTable
CREATE TABLE "Business" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "ownerId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "location" TEXT NOT NULL,
    CONSTRAINT "Business_category_check" CHECK ("category" IN ('fashion'))
);

-- CreateTable
CREATE TABLE "Order" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "reference" TEXT NOT NULL,
    "buyerId" TEXT NOT NULL,
    "sellerId" TEXT NOT NULL,
    "businessId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL,
    "totalAmountKobo" BIGINT NOT NULL,
    "currency" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TEXT NOT NULL,
    "updatedAt" TEXT NOT NULL,
    CONSTRAINT "Order_quantity_check" CHECK ("quantity" > 0),
    CONSTRAINT "Order_totalAmountKobo_check" CHECK ("totalAmountKobo" > 0),
    CONSTRAINT "Order_currency_check" CHECK ("currency" IN ('NGN')),
    CONSTRAINT "Order_status_check" CHECK ("status" IN ('draft', 'awaiting_acceptance', 'awaiting_funding', 'in_progress', 'awaiting_delivery', 'completed', 'disputed', 'cancelled')),
    CONSTRAINT "Order_version_check" CHECK ("version" >= 1)
);

-- CreateTable
CREATE TABLE "OrderAgreement" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "orderId" TEXT NOT NULL,
    "acceptanceCriteria" TEXT NOT NULL,
    "cancellationTerms" TEXT NOT NULL,
    "refundTerms" TEXT NOT NULL,
    "deliveryDeadline" TEXT NOT NULL,
    "createdBySellerAt" TEXT NOT NULL,
    "acceptedByBuyerAt" TEXT,
    CONSTRAINT "OrderAgreement_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Milestone" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "agreementId" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "position" INTEGER NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "amountKobo" BIGINT NOT NULL,
    "dueDate" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "submittedAt" TEXT,
    "approvedAt" TEXT,
    CONSTRAINT "Milestone_position_check" CHECK ("position" > 0),
    CONSTRAINT "Milestone_amountKobo_check" CHECK ("amountKobo" > 0),
    CONSTRAINT "Milestone_status_check" CHECK ("status" IN ('pending', 'in_progress', 'submitted', 'approved', 'disputed', 'closed_by_dispute')),
    CONSTRAINT "Milestone_agreementId_fkey" FOREIGN KEY ("agreementId") REFERENCES "OrderAgreement" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "AuditLogEntry" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "orderId" TEXT NOT NULL,
    "actorId" TEXT NOT NULL,
    "actorRole" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "event" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "milestoneId" TEXT,
    "fromStatus" TEXT,
    "toStatus" TEXT,
    "reason" TEXT,
    "createdAt" TEXT NOT NULL,
    CONSTRAINT "AuditLogEntry_actorRole_check" CHECK ("actorRole" IN ('buyer', 'seller', 'reviewer')),
    CONSTRAINT "AuditLogEntry_action_check" CHECK ("action" IN ('order.created', 'agreement.created', 'agreement.sent', 'agreement.accepted', 'agreement.declined', 'payment.funded', 'milestone.started', 'milestone.submitted', 'milestone.changes_requested', 'milestone.approved', 'delivery.marked', 'delivery.confirmed', 'funds.released', 'dispute.opened', 'dispute.resolved', 'dispute.taken', 'dispute.evidence_submitted', 'dispute.withdrawn', 'order.cancelled')),
    CONSTRAINT "AuditLogEntry_event_check" CHECK ("event" IN ('send_agreement', 'accept_agreement', 'decline_agreement', 'fund_order', 'start_milestone', 'submit_milestone', 'request_milestone_changes', 'approve_milestone', 'mark_delivered', 'confirm_delivery', 'open_dispute', 'take_dispute_case', 'resolve_dispute_release', 'resolve_dispute_refund', 'resolve_dispute_split', 'withdraw_dispute', 'cancel_order')),
    CONSTRAINT "AuditLogEntry_fromStatus_check" CHECK ("fromStatus" IS NULL OR "fromStatus" IN ('draft', 'awaiting_acceptance', 'awaiting_funding', 'in_progress', 'awaiting_delivery', 'completed', 'disputed', 'cancelled')),
    CONSTRAINT "AuditLogEntry_toStatus_check" CHECK ("toStatus" IS NULL OR "toStatus" IN ('draft', 'awaiting_acceptance', 'awaiting_funding', 'in_progress', 'awaiting_delivery', 'completed', 'disputed', 'cancelled')),
    CONSTRAINT "AuditLogEntry_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Payment" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "orderId" TEXT NOT NULL,
    "milestoneId" TEXT,
    "type" TEXT NOT NULL,
    "amountKobo" BIGINT NOT NULL,
    "currency" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "reference" TEXT NOT NULL,
    "eventId" TEXT,
    "idempotencyKey" TEXT,
    "simulated" BOOLEAN NOT NULL,
    "createdAt" TEXT NOT NULL,
    CONSTRAINT "Payment_type_check" CHECK ("type" IN ('funding', 'milestone_release', 'refund')),
    CONSTRAINT "Payment_amountKobo_check" CHECK ("amountKobo" > 0),
    CONSTRAINT "Payment_currency_check" CHECK ("currency" IN ('NGN')),
    CONSTRAINT "Payment_status_check" CHECK ("status" IN ('pending', 'succeeded', 'failed'))
);

-- CreateTable
CREATE TABLE "LedgerEntry" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "paymentReference" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "milestoneId" TEXT,
    "type" TEXT NOT NULL,
    "amountKobo" BIGINT NOT NULL,
    "idempotencyKey" TEXT NOT NULL,
    "createdAt" TEXT NOT NULL,
    CONSTRAINT "LedgerEntry_type_check" CHECK ("type" IN ('funded', 'released', 'refunded')),
    CONSTRAINT "LedgerEntry_amountKobo_check" CHECK ("amountKobo" > 0)
);

-- CreateTable
CREATE TABLE "Evidence" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "orderId" TEXT NOT NULL,
    "milestoneId" TEXT NOT NULL,
    "submittedBy" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "url" TEXT,
    "createdAt" TEXT NOT NULL,
    CONSTRAINT "Evidence_type_check" CHECK ("type" IN ('image', 'document', 'note'))
);

-- CreateTable
CREATE TABLE "Dispute" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "orderId" TEXT NOT NULL,
    "milestoneId" TEXT,
    "raisedBy" TEXT NOT NULL,
    "assignedReviewerId" TEXT,
    "reasonCategory" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "responseDeadlineAt" TEXT NOT NULL,
    "heldAtOpeningKobo" BIGINT NOT NULL,
    "outcome" TEXT,
    "version" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TEXT NOT NULL,
    "updatedAt" TEXT NOT NULL,
    "resolvedAt" TEXT,
    CONSTRAINT "Dispute_reasonCategory_check" CHECK ("reasonCategory" IN ('work_not_delivered', 'work_not_as_agreed', 'buyer_unresponsive', 'payment_problem', 'other')),
    CONSTRAINT "Dispute_status_check" CHECK ("status" IN ('open', 'under_review', 'resolved_buyer', 'resolved_seller', 'resolved_split', 'withdrawn')),
    CONSTRAINT "Dispute_heldAtOpeningKobo_check" CHECK ("heldAtOpeningKobo" >= 0),
    CONSTRAINT "Dispute_outcome_check" CHECK ("outcome" IS NULL OR "outcome" IN ('seller_upheld', 'buyer_upheld', 'split', 'withdrawn')),
    CONSTRAINT "Dispute_version_check" CHECK ("version" >= 1)
);

-- CreateTable
CREATE TABLE "DisputeEvidence" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "disputeId" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "milestoneId" TEXT,
    "submittedBy" TEXT NOT NULL,
    "submittedByRole" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "url" TEXT,
    "isClaim" BOOLEAN NOT NULL,
    "createdAt" TEXT NOT NULL,
    CONSTRAINT "DisputeEvidence_submittedByRole_check" CHECK ("submittedByRole" IN ('buyer', 'seller', 'reviewer')),
    CONSTRAINT "DisputeEvidence_disputeId_fkey" FOREIGN KEY ("disputeId") REFERENCES "Dispute" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "DisputeDecision" (
    "disputeId" TEXT NOT NULL PRIMARY KEY,
    "outcome" TEXT NOT NULL,
    "amountKobo" BIGINT NOT NULL,
    "releaseKobo" BIGINT,
    "refundKobo" BIGINT,
    "explanation" TEXT NOT NULL,
    "reviewerId" TEXT NOT NULL,
    "decidedAt" TEXT NOT NULL,
    "idempotencyKey" TEXT NOT NULL,
    CONSTRAINT "DisputeDecision_outcome_check" CHECK ("outcome" IN ('seller_upheld', 'buyer_upheld', 'split', 'withdrawn')),
    CONSTRAINT "DisputeDecision_amountKobo_check" CHECK ("amountKobo" >= 0),
    CONSTRAINT "DisputeDecision_releaseKobo_check" CHECK ("releaseKobo" IS NULL OR "releaseKobo" >= 0),
    CONSTRAINT "DisputeDecision_refundKobo_check" CHECK ("refundKobo" IS NULL OR "refundKobo" >= 0),
    CONSTRAINT "DisputeDecision_disputeId_fkey" FOREIGN KEY ("disputeId") REFERENCES "Dispute" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "DisputeDecisionAttempt" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "disputeId" TEXT NOT NULL,
    "outcome" TEXT NOT NULL,
    "amountKobo" BIGINT NOT NULL,
    "releaseKobo" BIGINT,
    "refundKobo" BIGINT,
    "explanation" TEXT NOT NULL,
    "reviewerId" TEXT NOT NULL,
    "startedAt" TEXT NOT NULL,
    "completedAt" TEXT,
    CONSTRAINT "DisputeDecisionAttempt_outcome_check" CHECK ("outcome" IN ('seller_upheld', 'buyer_upheld', 'split', 'withdrawn')),
    CONSTRAINT "DisputeDecisionAttempt_amountKobo_check" CHECK ("amountKobo" >= 0),
    CONSTRAINT "DisputeDecisionAttempt_releaseKobo_check" CHECK ("releaseKobo" IS NULL OR "releaseKobo" >= 0),
    CONSTRAINT "DisputeDecisionAttempt_refundKobo_check" CHECK ("refundKobo" IS NULL OR "refundKobo" >= 0),
    CONSTRAINT "DisputeDecisionAttempt_disputeId_fkey" FOREIGN KEY ("disputeId") REFERENCES "Dispute" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "DisputeDecisionLeg" (
    "attemptId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "reference" TEXT NOT NULL,
    "idempotencyKey" TEXT NOT NULL,
    "amountKobo" BIGINT NOT NULL,
    "done" BOOLEAN NOT NULL,
    CONSTRAINT "DisputeDecisionLeg_kind_check" CHECK ("kind" IN ('release', 'refund')),
    CONSTRAINT "DisputeDecisionLeg_amountKobo_check" CHECK ("amountKobo" > 0),

    PRIMARY KEY ("attemptId", "kind"),
    CONSTRAINT "DisputeDecisionLeg_attemptId_fkey" FOREIGN KEY ("attemptId") REFERENCES "DisputeDecisionAttempt" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "SellerTrustEvent" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "sourceKey" TEXT NOT NULL,
    "sellerId" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "occurredAt" TEXT NOT NULL,
    "recordedAt" TEXT NOT NULL,
    "note" TEXT NOT NULL,
    "timing" TEXT,
    "deadlineDate" TEXT,
    "deliveredDate" TEXT,
    "completedDate" TEXT,
    "orderValueKobo" BIGINT,
    "cancelledBy" TEXT,
    "fromStatus" TEXT,
    "disputeId" TEXT,
    "outcome" TEXT,
    CONSTRAINT "SellerTrustEvent_kind_check" CHECK ("kind" IN ('completed', 'cancelled', 'dispute')),
    CONSTRAINT "SellerTrustEvent_timing_check" CHECK ("timing" IS NULL OR "timing" IN ('on_time', 'late')),
    CONSTRAINT "SellerTrustEvent_cancelledBy_check" CHECK ("cancelledBy" IS NULL OR "cancelledBy" IN ('buyer', 'seller')),
    CONSTRAINT "SellerTrustEvent_fromStatus_check" CHECK ("fromStatus" IS NULL OR "fromStatus" IN ('draft', 'awaiting_acceptance', 'awaiting_funding', 'in_progress', 'awaiting_delivery', 'completed', 'disputed', 'cancelled')),
    CONSTRAINT "SellerTrustEvent_outcome_check" CHECK ("outcome" IS NULL OR "outcome" IN ('seller_upheld', 'buyer_upheld', 'split', 'withdrawn')),
    CONSTRAINT "SellerTrustEvent_orderValueKobo_check" CHECK ("orderValueKobo" IS NULL OR "orderValueKobo" >= 0)
);

-- CreateTable
CREATE TABLE "SellerVerification" (
    "businessId" TEXT NOT NULL PRIMARY KEY
);

-- CreateTable
CREATE TABLE "SellerVerificationCheck" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "businessId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "checkedAt" TEXT,
    "explanation" TEXT NOT NULL,
    CONSTRAINT "SellerVerificationCheck_name_check" CHECK ("name" IN ('identity', 'business_registration', 'phone')),
    CONSTRAINT "SellerVerificationCheck_status_check" CHECK ("status" IN ('demo_verified', 'unverified')),
    CONSTRAINT "SellerVerificationCheck_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "SellerVerification" ("businessId") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "ProcessedPaymentEvent" (
    "eventId" TEXT NOT NULL PRIMARY KEY,
    "paymentReference" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "amountKobo" BIGINT NOT NULL,
    "currency" TEXT NOT NULL,
    "timestamp" TEXT NOT NULL,
    "processedAt" TEXT NOT NULL,
    CONSTRAINT "ProcessedPaymentEvent_type_check" CHECK ("type" IN ('funding.succeeded', 'funding.failed', 'release.succeeded', 'refund.succeeded')),
    CONSTRAINT "ProcessedPaymentEvent_amountKobo_check" CHECK ("amountKobo" > 0),
    CONSTRAINT "ProcessedPaymentEvent_currency_check" CHECK ("currency" IN ('NGN'))
);

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE INDEX "User_businessId_idx" ON "User"("businessId");

-- CreateIndex
CREATE INDEX "Business_ownerId_idx" ON "Business"("ownerId");

-- CreateIndex
CREATE UNIQUE INDEX "Order_reference_key" ON "Order"("reference");

-- CreateIndex
CREATE INDEX "Order_buyerId_idx" ON "Order"("buyerId");

-- CreateIndex
CREATE INDEX "Order_sellerId_idx" ON "Order"("sellerId");

-- CreateIndex
CREATE INDEX "Order_businessId_idx" ON "Order"("businessId");

-- CreateIndex
CREATE UNIQUE INDEX "OrderAgreement_orderId_key" ON "OrderAgreement"("orderId");

-- CreateIndex
CREATE INDEX "OrderAgreement_orderId_idx" ON "OrderAgreement"("orderId");

-- CreateIndex
CREATE INDEX "Milestone_orderId_idx" ON "Milestone"("orderId");

-- CreateIndex
CREATE UNIQUE INDEX "Milestone_agreementId_position_key" ON "Milestone"("agreementId", "position");

-- CreateIndex
CREATE INDEX "AuditLogEntry_orderId_idx" ON "AuditLogEntry"("orderId");

-- CreateIndex
CREATE INDEX "AuditLogEntry_event_idx" ON "AuditLogEntry"("event");

-- CreateIndex
CREATE UNIQUE INDEX "Payment_reference_key" ON "Payment"("reference");

-- CreateIndex
CREATE INDEX "Payment_orderId_idx" ON "Payment"("orderId");

-- CreateIndex
CREATE INDEX "Payment_milestoneId_idx" ON "Payment"("milestoneId");

-- CreateIndex
CREATE UNIQUE INDEX "LedgerEntry_idempotencyKey_key" ON "LedgerEntry"("idempotencyKey");

-- CreateIndex
CREATE INDEX "LedgerEntry_orderId_idx" ON "LedgerEntry"("orderId");

-- CreateIndex
CREATE INDEX "LedgerEntry_paymentReference_idx" ON "LedgerEntry"("paymentReference");

-- CreateIndex
CREATE INDEX "Evidence_orderId_idx" ON "Evidence"("orderId");

-- CreateIndex
CREATE INDEX "Evidence_milestoneId_idx" ON "Evidence"("milestoneId");

-- CreateIndex
CREATE INDEX "Dispute_orderId_idx" ON "Dispute"("orderId");

-- CreateIndex
CREATE INDEX "DisputeEvidence_disputeId_idx" ON "DisputeEvidence"("disputeId");

-- CreateIndex
CREATE INDEX "DisputeEvidence_orderId_idx" ON "DisputeEvidence"("orderId");

-- CreateIndex
CREATE UNIQUE INDEX "DisputeDecision_idempotencyKey_key" ON "DisputeDecision"("idempotencyKey");

-- CreateIndex
CREATE INDEX "DisputeDecision_outcome_idx" ON "DisputeDecision"("outcome");

-- CreateIndex
CREATE UNIQUE INDEX "DisputeDecisionAttempt_disputeId_key" ON "DisputeDecisionAttempt"("disputeId");

-- CreateIndex
CREATE INDEX "DisputeDecisionAttempt_disputeId_idx" ON "DisputeDecisionAttempt"("disputeId");

-- CreateIndex
CREATE INDEX "DisputeDecisionLeg_idempotencyKey_idx" ON "DisputeDecisionLeg"("idempotencyKey");

-- CreateIndex
CREATE UNIQUE INDEX "SellerTrustEvent_sourceKey_key" ON "SellerTrustEvent"("sourceKey");

-- CreateIndex
CREATE INDEX "SellerTrustEvent_sellerId_idx" ON "SellerTrustEvent"("sellerId");

-- CreateIndex
CREATE INDEX "SellerTrustEvent_orderId_idx" ON "SellerTrustEvent"("orderId");

-- CreateIndex
CREATE INDEX "SellerTrustEvent_kind_idx" ON "SellerTrustEvent"("kind");

-- CreateIndex
CREATE UNIQUE INDEX "SellerVerificationCheck_businessId_name_key" ON "SellerVerificationCheck"("businessId", "name");

-- CreateIndex
CREATE INDEX "ProcessedPaymentEvent_paymentReference_idx" ON "ProcessedPaymentEvent"("paymentReference");

-- One open or under-review dispute per order.
CREATE UNIQUE INDEX "Dispute_one_open_per_order"
ON "Dispute"("orderId")
WHERE "status" IN ('open', 'under_review');

-- LedgerEntry is append-only.
CREATE TRIGGER "LedgerEntry_no_update"
BEFORE UPDATE ON "LedgerEntry"
BEGIN
  SELECT RAISE(ABORT, 'LedgerEntry is append-only: updates are not allowed');
END;

CREATE TRIGGER "LedgerEntry_no_delete"
BEFORE DELETE ON "LedgerEntry"
BEGIN
  SELECT RAISE(ABORT, 'LedgerEntry is append-only: deletes are not allowed');
END;

-- AuditLogEntry is append-only.
CREATE TRIGGER "AuditLogEntry_no_update"
BEFORE UPDATE ON "AuditLogEntry"
BEGIN
  SELECT RAISE(ABORT, 'AuditLogEntry is append-only: updates are not allowed');
END;

CREATE TRIGGER "AuditLogEntry_no_delete"
BEFORE DELETE ON "AuditLogEntry"
BEGIN
  SELECT RAISE(ABORT, 'AuditLogEntry is append-only: deletes are not allowed');
END;

-- Evidence is append-only.
CREATE TRIGGER "Evidence_no_update"
BEFORE UPDATE ON "Evidence"
BEGIN
  SELECT RAISE(ABORT, 'Evidence is append-only: updates are not allowed');
END;

CREATE TRIGGER "Evidence_no_delete"
BEFORE DELETE ON "Evidence"
BEGIN
  SELECT RAISE(ABORT, 'Evidence is append-only: deletes are not allowed');
END;

-- DisputeEvidence is append-only.
CREATE TRIGGER "DisputeEvidence_no_update"
BEFORE UPDATE ON "DisputeEvidence"
BEGIN
  SELECT RAISE(ABORT, 'DisputeEvidence is append-only: updates are not allowed');
END;

CREATE TRIGGER "DisputeEvidence_no_delete"
BEFORE DELETE ON "DisputeEvidence"
BEGIN
  SELECT RAISE(ABORT, 'DisputeEvidence is append-only: deletes are not allowed');
END;

-- ProcessedPaymentEvent is append-only.
CREATE TRIGGER "ProcessedPaymentEvent_no_update"
BEFORE UPDATE ON "ProcessedPaymentEvent"
BEGIN
  SELECT RAISE(ABORT, 'ProcessedPaymentEvent is append-only: updates are not allowed');
END;

CREATE TRIGGER "ProcessedPaymentEvent_no_delete"
BEFORE DELETE ON "ProcessedPaymentEvent"
BEGIN
  SELECT RAISE(ABORT, 'ProcessedPaymentEvent is append-only: deletes are not allowed');
END;

-- SellerTrustEvent is append-only.
CREATE TRIGGER "SellerTrustEvent_no_update"
BEFORE UPDATE ON "SellerTrustEvent"
BEGIN
  SELECT RAISE(ABORT, 'SellerTrustEvent is append-only: updates are not allowed');
END;

CREATE TRIGGER "SellerTrustEvent_no_delete"
BEFORE DELETE ON "SellerTrustEvent"
BEGIN
  SELECT RAISE(ABORT, 'SellerTrustEvent is append-only: deletes are not allowed');
END;
