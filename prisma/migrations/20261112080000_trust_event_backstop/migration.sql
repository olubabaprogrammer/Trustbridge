PRAGMA foreign_keys=OFF;

-- Rebuild SellerTrustEvent so order and dispute links are enforced by SQLite.
CREATE TABLE "new_SellerTrustEvent" (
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
    CONSTRAINT "SellerTrustEvent_orderValueKobo_check" CHECK ("orderValueKobo" IS NULL OR "orderValueKobo" >= 0),
    CONSTRAINT "SellerTrustEvent_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "SellerTrustEvent_disputeId_fkey" FOREIGN KEY ("disputeId") REFERENCES "Dispute" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

INSERT INTO "new_SellerTrustEvent" (
    "id", "sourceKey", "sellerId", "orderId", "kind", "occurredAt",
    "recordedAt", "note", "timing", "deadlineDate", "deliveredDate",
    "completedDate", "orderValueKobo", "cancelledBy", "fromStatus",
    "disputeId", "outcome"
)
SELECT
    "id", "sourceKey", "sellerId", "orderId", "kind", "occurredAt",
    "recordedAt", "note", "timing", "deadlineDate", "deliveredDate",
    "completedDate", "orderValueKobo", "cancelledBy", "fromStatus",
    "disputeId", "outcome"
FROM "SellerTrustEvent";

DROP TABLE "SellerTrustEvent";
ALTER TABLE "new_SellerTrustEvent" RENAME TO "SellerTrustEvent";

CREATE UNIQUE INDEX "SellerTrustEvent_sourceKey_key" ON "SellerTrustEvent"("sourceKey");
CREATE INDEX "SellerTrustEvent_sellerId_idx" ON "SellerTrustEvent"("sellerId");
CREATE INDEX "SellerTrustEvent_orderId_idx" ON "SellerTrustEvent"("orderId");
CREATE INDEX "SellerTrustEvent_kind_idx" ON "SellerTrustEvent"("kind");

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

-- The seller and dispute links on an event must agree with its order.
CREATE TRIGGER "SellerTrustEvent_order_guard"
BEFORE INSERT ON "SellerTrustEvent"
BEGIN
  SELECT CASE
    WHEN NOT EXISTS (
      SELECT 1 FROM "Order"
      WHERE "id" = NEW."orderId" AND "sellerId" = NEW."sellerId"
    )
    THEN RAISE(ABORT, 'SellerTrustEvent seller does not match order')
  END;

  SELECT CASE
    WHEN NEW."kind" = 'dispute' AND NOT EXISTS (
      SELECT 1 FROM "Dispute"
      WHERE "id" = NEW."disputeId" AND "orderId" = NEW."orderId"
    )
    THEN RAISE(ABORT, 'SellerTrustEvent dispute does not match order')
  END;

  SELECT CASE
    WHEN NEW."kind" <> 'dispute' AND NEW."disputeId" IS NOT NULL
    THEN RAISE(ABORT, 'SellerTrustEvent disputeId requires a dispute event')
  END;
END;

PRAGMA foreign_keys=ON;
