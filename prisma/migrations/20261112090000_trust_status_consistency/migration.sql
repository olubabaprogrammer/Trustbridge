-- A trust event must agree with the final state it claims to record.
CREATE TRIGGER "SellerTrustEvent_status_guard"
BEFORE INSERT ON "SellerTrustEvent"
BEGIN
  SELECT CASE
    WHEN NEW."kind" = 'completed' AND NOT EXISTS (
      SELECT 1 FROM "Order"
      WHERE "id" = NEW."orderId" AND "status" = 'completed'
    )
    THEN RAISE(ABORT, 'SellerTrustEvent completed requires a completed order')
  END;

  SELECT CASE
    WHEN NEW."kind" = 'cancelled' AND NOT EXISTS (
      SELECT 1 FROM "Order"
      WHERE "id" = NEW."orderId" AND "status" = 'cancelled'
    )
    THEN RAISE(ABORT, 'SellerTrustEvent cancelled requires a cancelled order')
  END;

  SELECT CASE
    WHEN NEW."kind" = 'dispute' AND NOT EXISTS (
      SELECT 1 FROM "Dispute"
      WHERE "id" = NEW."disputeId"
        AND "status" IN ('resolved_buyer', 'resolved_seller', 'resolved_split', 'withdrawn')
        AND "outcome" = NEW."outcome"
    )
    THEN RAISE(ABORT, 'SellerTrustEvent dispute requires a resolved dispute with matching outcome')
  END;
END;
