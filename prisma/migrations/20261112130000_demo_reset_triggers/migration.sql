-- Demo rows may be reset. Real rows remain append-only.
DROP TRIGGER "LedgerEntry_no_delete";
CREATE TRIGGER "LedgerEntry_no_delete"
BEFORE DELETE ON "LedgerEntry"
WHEN EXISTS (
  SELECT 1 FROM "Order" WHERE "id" = OLD."orderId" AND "realm" = 'real'
)
BEGIN
  SELECT RAISE(ABORT, 'LedgerEntry is append-only: deletes are not allowed');
END;

DROP TRIGGER "AuditLogEntry_no_delete";
CREATE TRIGGER "AuditLogEntry_no_delete"
BEFORE DELETE ON "AuditLogEntry"
WHEN EXISTS (
  SELECT 1 FROM "Order" WHERE "id" = OLD."orderId" AND "realm" = 'real'
)
BEGIN
  SELECT RAISE(ABORT, 'AuditLogEntry is append-only: deletes are not allowed');
END;

DROP TRIGGER "Evidence_no_delete";
CREATE TRIGGER "Evidence_no_delete"
BEFORE DELETE ON "Evidence"
WHEN EXISTS (
  SELECT 1 FROM "Order" WHERE "id" = OLD."orderId" AND "realm" = 'real'
)
BEGIN
  SELECT RAISE(ABORT, 'Evidence is append-only: deletes are not allowed');
END;

DROP TRIGGER "DisputeEvidence_no_delete";
CREATE TRIGGER "DisputeEvidence_no_delete"
BEFORE DELETE ON "DisputeEvidence"
WHEN EXISTS (
  SELECT 1 FROM "Order" WHERE "id" = OLD."orderId" AND "realm" = 'real'
)
BEGIN
  SELECT RAISE(ABORT, 'DisputeEvidence is append-only: deletes are not allowed');
END;

DROP TRIGGER "SellerTrustEvent_no_delete";
CREATE TRIGGER "SellerTrustEvent_no_delete"
BEFORE DELETE ON "SellerTrustEvent"
WHEN EXISTS (
  SELECT 1 FROM "Order" WHERE "id" = OLD."orderId" AND "realm" = 'real'
)
BEGIN
  SELECT RAISE(ABORT, 'SellerTrustEvent is append-only: deletes are not allowed');
END;

DROP TRIGGER "ProcessedPaymentEvent_no_delete";
CREATE TRIGGER "ProcessedPaymentEvent_no_delete"
BEFORE DELETE ON "ProcessedPaymentEvent"
WHEN EXISTS (
  SELECT 1
  FROM "Payment"
  JOIN "Order" ON "Order"."id" = "Payment"."orderId"
  WHERE "Payment"."reference" = OLD."paymentReference"
    AND "Order"."realm" = 'real'
)
BEGIN
  SELECT RAISE(ABORT, 'ProcessedPaymentEvent is append-only: deletes are not allowed');
END;
